import React, { useEffect, useState } from 'react';
import {
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Flag,
  MessageCircle,
  Sparkles,
  ChevronDown,
  AlertTriangle,
  Users,
  X,
} from 'lucide-react';
import type {
  Community,
  CommunityIdea,
  CommunityIdeaStatus,
  IdeaThread,
  SystemSettings,
  UserCommunityAlias,
} from '../../types';
import {
  communityChatService,
  DAILY_IDEA_LIMIT,
  IDEA_MAX_LENGTH,
  IDEAS_PAGE_SIZE,
} from '../../services/communityChatService';
import { dbService } from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PrivateThread } from './PrivateThread';
import { MyThreadsBadge } from './MyThreadsBadge';
import { useMyThreadsUnreadCount } from '../../hooks/useCommunityThreads';
import { DEFAULT_SYSTEM_SETTINGS } from '../../firebase/seed';

const STATUS_META: Record<
  CommunityIdeaStatus,
  { label: string; badgeClass: string }
> = {
  new: {
    label: 'New',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  interested: {
    label: 'Interested',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  needs_changes: {
    label: 'Needs changes',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  not_now: {
    label: 'Not now',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  converted: {
    label: 'Converted to event',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  hidden: {
    label: 'Hidden',
    badgeClass: 'bg-slate-200 text-slate-600 border-slate-300',
  },
};

export const CommunityChat: React.FC = () => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();

  const [featureEnabled, setFeatureEnabled] = useState<boolean>(true);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [selectedCommunityId, setSelectedCommunityId] = useState<string>('');
  const [myAlias, setMyAlias] = useState<UserCommunityAlias | null>(null);

  const [ideas, setIdeas] = useState<CommunityIdea[]>([]);
  const [pageLimit, setPageLimit] = useState<number>(IDEAS_PAGE_SIZE);
  const [statusFilter, setStatusFilter] = useState<'all' | CommunityIdeaStatus>('all');
  const [viewMode, setViewMode] = useState<'FEED' | 'MY_THREADS'>('FEED');
  const [myThreads, setMyThreads] = useState<IdeaThread[]>([]);
  const [activeThread, setActiveThread] = useState<IdeaThread | null>(null);

  // Composer state (preserved in sessionStorage across rotation)
  const [draft, setDraft] = useState<string>(() => {
    try {
      return sessionStorage.getItem('campusmitra_community_draft') || '';
    } catch {
      return '';
    }
  });
  const [posting, setPosting] = useState(false);

  // Report modal state (no window.prompt/alert/confirm)
  const [reportTarget, setReportTarget] = useState<CommunityIdea | null>(null);
  const [reportReason, setReportReason] = useState('Contains identifying details or spam');
  const [reporting, setReporting] = useState(false);

  const unreadCount = useMyThreadsUnreadCount(currentUser?.id);

  useEffect(() => {
    try {
      sessionStorage.setItem('campusmitra_community_draft', draft);
    } catch {
      // ignore
    }
  }, [draft]);

  // Listen to system_settings feature flag
  useEffect(() => {
    const unsub = dbService.onDocSnapshot(
      'system_settings',
      DEFAULT_SYSTEM_SETTINGS.id,
      (doc: any) => {
        const s = doc as SystemSettings | null;
        if (s && s.communityChat === false) {
          setFeatureEnabled(false);
        } else {
          setFeatureEnabled(true);
        }
      }
    );
    return () => unsub();
  }, []);

  // Listen to active communities
  useEffect(() => {
    const unsub = communityChatService.subscribeCommunities((list) => {
      setCommunities(list);
      setSelectedCommunityId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list[0]?.id || '';
      });
    }, false);
    return () => unsub();
  }, []);

  // Load/create private alias and subscribe to poster's private threads for selected community
  useEffect(() => {
    if (!currentUser?.id || !selectedCommunityId) return;
    let active = true;
    let unsubThreads: (() => void) | undefined;

    communityChatService
      .getOrCreateAlias(currentUser.id, selectedCommunityId)
      .then((alias) => {
        if (!active) return;
        setMyAlias(alias);
        unsubThreads = communityChatService.subscribeMyThreads(
          selectedCommunityId,
          alias.aliasId,
          (threads) => setMyThreads(threads)
        );
      })
      .catch((err) => {
        console.warn('Alias initialization error:', err);
      });

    return () => {
      active = false;
      unsubThreads?.();
    };
  }, [currentUser?.id, selectedCommunityId]);

  // Subscribe to paginated ideas only while this screen & community are active
  useEffect(() => {
    if (!selectedCommunityId || !featureEnabled) return;
    const unsub = communityChatService.subscribeIdeas(
      selectedCommunityId,
      { pageLimit, includeHidden: false },
      (docs) => setIdeas(docs),
      (err) => {
        addToast('error', 'Failed to load ideas', err?.message || 'Permission error');
      }
    );
    return () => unsub();
  }, [selectedCommunityId, pageLimit, featureEnabled, addToast]);

  const handlePostIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedCommunityId) return;
    if (!draft.trim()) {
      addToast('warning', 'Empty Idea', 'Please write your event idea before posting.');
      return;
    }

    setPosting(true);
    try {
      const created = await communityChatService.postIdea(
        currentUser.id,
        selectedCommunityId,
        draft
      );
      setDraft('');
      try {
        sessionStorage.removeItem('campusmitra_community_draft');
      } catch {
        // ignore
      }
      addToast('success', 'Idea Posted Anonymously', `Posted under ${created.displayAlias}.`);
    } catch (err: any) {
      addToast('error', 'Could not post idea', err?.message || 'Posting failed.');
    } finally {
      setPosting(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !reportTarget) return;

    setReporting(true);
    try {
      const { autoHidden } = await communityChatService.reportIdea(
        currentUser.id,
        reportTarget,
        reportReason
      );
      addToast(
        'info',
        'Report Submitted',
        autoHidden
          ? 'This idea reached the report threshold and was hidden pending admin review.'
          : 'Thank you. Community admins will review this post.'
      );
      setReportTarget(null);
    } catch (err: any) {
      addToast('error', 'Report Error', err?.message || 'Could not submit report.');
    } finally {
      setReporting(false);
    }
  };

  if (!featureEnabled) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
        <Users className="w-8 h-8 text-slate-400 mx-auto" />
        <h2 className="text-base font-bold text-slate-800">
          Community Chat is Currently Disabled
        </h2>
        <p className="text-xs text-slate-500">
          A Super Admin can re-enable Anonymous Community Chat in System Settings.
        </p>
      </div>
    );
  }

  const activeCommunity = communities.find((c) => c.id === selectedCommunityId);
  const filteredIdeas = ideas.filter((i) =>
    statusFilter === 'all' ? i.status !== 'hidden' : i.status === statusFilter
  );

  // If viewing a specific private thread
  if (activeThread && currentUser) {
    const relatedIdea = ideas.find((i) => i.id === activeThread.ideaId);
    return (
      <PrivateThread
        thread={activeThread}
        currentUser={currentUser}
        viewerRole="poster"
        ideaText={relatedIdea?.text}
        onBack={() => setActiveThread(null)}
      />
    );
  }

  return (
    <div className="app-stack animate-fade-in">
      {/* Header & Honest Privacy Notice */}
      <div className="bg-white rounded-2xl border border-slate-200 adaptive-card shadow-xs space-y-3 sm:space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600 shrink-0" />
              <span>Anonymous Community Chat</span>
            </h2>
            <p className="text-xs text-slate-600 mt-1 flex items-start gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                Your name is hidden from other students and community admins.
                {myAlias && (
                  <span className="ml-1 font-semibold text-slate-800">
                    Your alias here: <span className="font-mono text-blue-700">{myAlias.displayAlias}</span>
                  </span>
                )}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <MyThreadsBadge
              count={unreadCount}
              onClick={() => setViewMode('MY_THREADS')}
            />
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setViewMode('FEED')}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  viewMode === 'FEED'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Public Feed
              </button>
              <button
                type="button"
                onClick={() => setViewMode('MY_THREADS')}
                className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                  viewMode === 'MY_THREADS'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>My Threads ({myThreads.length})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Community Switcher Pills */}
        {communities.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto max-w-full no-scrollbar sm:flex-wrap pt-2 border-t border-slate-100">
            {communities.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedCommunityId(c.id);
                  setPageLimit(IDEAS_PAGE_SIZE);
                  setActiveThread(null);
                }}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  selectedCommunityId === c.id
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        {activeCommunity && (
          <p className="text-xs text-slate-500">{activeCommunity.description}</p>
        )}
      </div>

      {/* Mode 1: Private Threads Inbox for Poster */}
      {viewMode === 'MY_THREADS' && (
        <div className="space-y-3">
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-xs text-blue-900">
            <strong>Private Discussions:</strong> When a community admin likes one of your ideas, they can start a private thread with your alias. You decide whether to reply, ignore, or reveal your name.
          </div>

          {myThreads.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No private threads yet for your alias in this community.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {myThreads.map((t) => {
                const relatedIdea = ideas.find((i) => i.id === t.ideaId);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveThread(t)}
                    className="w-full text-left bg-white hover:bg-slate-50 rounded-2xl border border-slate-200 p-4 shadow-xs transition-colors flex items-center justify-between gap-3 min-h-[60px]"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900">
                          Thread ({t.displayAlias || myAlias?.displayAlias})
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                            t.status === 'open'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {t.status === 'open' ? 'Open' : 'Closed'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 truncate">
                        {relatedIdea?.text || 'Private discussion opened by community admin'}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-blue-600 shrink-0">
                      Open Chat &rarr;
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Mode 2: Public Feed + Composer */}
      {viewMode === 'FEED' && (
        <div className="space-y-5">
          {/* Idea Composer */}
          <form
            onSubmit={handlePostIdea}
            className="bg-white rounded-2xl border border-slate-200 adaptive-card shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="community-idea-input"
                className="text-sm font-bold text-slate-900 flex items-center gap-2"
              >
                <MessageSquarePlus className="w-4 h-4 text-blue-600" />
                <span>Pitch an Event Idea</span>
              </label>
              <span className="text-xs text-slate-500 font-medium">
                {draft.length} / {IDEA_MAX_LENGTH}
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Don&apos;t include names or details that identify you. Up to {DAILY_IDEA_LIMIT} ideas per day.
              </span>
            </div>

            <textarea
              id="community-idea-input"
              rows={3}
              maxLength={IDEA_MAX_LENGTH}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Share a college event idea, workshop topic, or fest activity..."
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
            />

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Date only is shown on posts (no exact timestamp).
              </span>
              <button
                type="submit"
                disabled={posting || !draft.trim() || !selectedCommunityId}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{posting ? 'Posting...' : 'Post Anonymously'}</span>
              </button>
            </div>
          </form>

          {/* Status Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar sm:flex-wrap">
            {(
              [
                { id: 'all', label: 'All Ideas' },
                { id: 'new', label: 'New' },
                { id: 'interested', label: 'Interested' },
                { id: 'needs_changes', label: 'Needs changes' },
                { id: 'converted', label: 'Events' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === f.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Ideas List */}
          {filteredIdeas.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No ideas posted here yet. Be the first to share one!
            </div>
          ) : (
            <div className="space-y-3">
              {filteredIdeas.map((idea) => {
                const meta = STATUS_META[idea.status] || STATUS_META.new;
                const isMine = myAlias?.aliasId === idea.aliasId;
                const matchingThread = myThreads.find((t) => t.ideaId === idea.id);

                return (
                  <article
                    key={idea.id}
                    className="bg-white rounded-2xl border border-slate-200 adaptive-card shadow-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-200">
                          {idea.displayAlias}
                        </span>
                        {isMine && (
                          <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                            You
                          </span>
                        )}
                        <span className="text-xs text-slate-400">{idea.createdDay}</span>
                      </div>

                      <span
                        className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>

                    {/* Plain text only - React escapes all content */}
                    <p className="text-sm text-slate-800 whitespace-pre-wrap break-words leading-relaxed">
                      {idea.text}
                    </p>

                    {idea.adminNote && (
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                        <span className="font-bold text-slate-900">Admin note: </span>
                        <span>{idea.adminNote}</span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                      {matchingThread ? (
                        <button
                          type="button"
                          onClick={() => setActiveThread(matchingThread)}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Open Admin Thread</span>
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Anonymous post
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setReportTarget(idea);
                          setReportReason('Contains identifying details or spam');
                        }}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50 text-xs font-medium transition-colors"
                      >
                        <Flag className="w-4 h-4" />
                        <span>Report</span>
                      </button>
                    </div>
                  </article>
                );
              })}

              {ideas.length >= pageLimit && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setPageLimit((prev) => prev + IDEAS_PAGE_SIZE)}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-xs"
                  >
                    <ChevronDown className="w-4 h-4" />
                    <span>Load More Ideas</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Report Modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center adaptive-modal-overlay bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full adaptive-modal-panel shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Flag className="w-4 h-4 text-rose-600" />
                <span>Report Community Idea</span>
              </h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-400 hover:text-slate-600 rounded-lg"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleReportSubmit} className="space-y-4">
              <p className="text-xs text-slate-600">
                Your user ID is hashed one-way to prevent duplicate reports and is never visible on the report record.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason
                </label>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                >
                  <option value="Contains identifying details or spam">
                    Contains identifying details or spam
                  </option>
                  <option value="Harassment or abusive language">
                    Harassment or abusive language
                  </option>
                  <option value="Off-topic or duplicate post">
                    Off-topic or duplicate post
                  </option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reporting}
                  className="min-h-[44px] px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold disabled:opacity-50"
                >
                  {reporting ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
