import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  EyeOff,
  Ban,
  Sparkles,
  Edit3,
  ShieldAlert,
  ChevronDown,
  Lock,
  Unlock,
} from 'lucide-react';
import type {
  BlockedAlias,
  Community,
  CommunityIdea,
  CommunityIdeaStatus,
  IdeaThread,
} from '../../types';
import {
  communityChatService,
  IDEAS_PAGE_SIZE,
} from '../../services/communityChatService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ConfirmModal } from '../common/ConfirmModal';
import { PrivateThread } from './PrivateThread';

export const AdminIdeaReview: React.FC = () => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();

  const [communities, setCommunities] = useState<Community[]>([]);
  const [selectedCommunityId, setSelectedCommunityId] = useState<string>('');
  const [ideas, setIdeas] = useState<CommunityIdea[]>([]);
  const [threads, setThreads] = useState<IdeaThread[]>([]);
  const [blockedAliases, setBlockedAliases] = useState<BlockedAlias[]>([]);
  const [pageLimit, setPageLimit] = useState<number>(IDEAS_PAGE_SIZE);
  const [statusFilter, setStatusFilter] = useState<'all' | CommunityIdeaStatus>('all');

  // Inline note & text editing drafts
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [editingIdeaId, setEditingIdeaId] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState('');

  // Active private thread view
  const [activeThread, setActiveThread] = useState<IdeaThread | null>(null);

  // Block alias confirmation
  const [blockTarget, setBlockTarget] = useState<CommunityIdea | null>(null);
  const [blockReason, setBlockReason] = useState('Repeated policy violation or spam');

  useEffect(() => {
    const unsub = communityChatService.subscribeCommunities((list) => {
      const managed = list.filter(
        (c) =>
          currentUser?.role === 'SUPER_ADMIN' ||
          (currentUser?.id && c.adminIds.includes(currentUser.id))
      );
      setCommunities(managed);
      setSelectedCommunityId((prev) => {
        if (prev && managed.some((c) => c.id === prev)) return prev;
        return managed[0]?.id || '';
      });
    }, true);
    return () => unsub();
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    if (!selectedCommunityId) return;
    const unsubIdeas = communityChatService.subscribeIdeas(
      selectedCommunityId,
      { pageLimit, includeHidden: true },
      (docs) => setIdeas(docs),
      (err) => addToast('error', 'Failed to load ideas', err?.message || 'Permission denied')
    );

    const unsubThreads = communityChatService.subscribeCommunityThreads(
      selectedCommunityId,
      (docs) => setThreads(docs)
    );

    const unsubBlocked = communityChatService.subscribeBlockedAliases(
      selectedCommunityId,
      (docs) => setBlockedAliases(docs)
    );

    return () => {
      unsubIdeas();
      unsubThreads();
      unsubBlocked();
    };
  }, [selectedCommunityId, pageLimit, addToast]);

  const handleStatusUpdate = async (
    idea: CommunityIdea,
    status: CommunityIdeaStatus
  ) => {
    const note = noteDrafts[idea.id] !== undefined ? noteDrafts[idea.id] : idea.adminNote;
    try {
      await communityChatService.updateIdeaReview(idea.id, status, note);
      addToast('success', 'Idea Updated', `Marked as "${status.replace('_', ' ')}".`);
    } catch (err: any) {
      addToast('error', 'Update Failed', err?.message || 'Permission denied.');
    }
  };

  const handleSaveRedactedText = async (ideaId: string) => {
    try {
      await communityChatService.redactIdeaText(ideaId, textDraft);
      setEditingIdeaId(null);
      addToast('success', 'Post Text Updated', 'Edited idea text saved.');
    } catch (err: any) {
      addToast('error', 'Edit Failed', err?.message || 'Could not edit text.');
    }
  };

  const handleTalkPrivately = async (idea: CommunityIdea) => {
    if (!currentUser) return;
    try {
      const thread = await communityChatService.openOrGetThread(currentUser, idea);
      setActiveThread(thread);
    } catch (err: any) {
      addToast('error', 'Could not open thread', err?.message || 'Permission denied.');
    }
  };

  const handleConfirmBlock = async () => {
    if (!blockTarget) return;
    try {
      await communityChatService.blockAlias(
        blockTarget.communityId,
        blockTarget.aliasId,
        blockReason
      );
      await communityChatService.updateIdeaReview(blockTarget.id, 'hidden', blockTarget.adminNote);
      addToast('info', 'Alias Blocked', `${blockTarget.displayAlias} can no longer post.`);
    } catch (err: any) {
      addToast('error', 'Block Failed', err?.message || 'Could not block alias.');
    } finally {
      setBlockTarget(null);
    }
  };

  const handleUnblock = async (b: BlockedAlias) => {
    try {
      await communityChatService.unblockAlias(b.communityId, b.aliasId);
      addToast('success', 'Alias Unblocked', 'Posting restriction lifted.');
    } catch (err: any) {
      addToast('error', 'Unblock Failed', err?.message || 'Could not unblock alias.');
    }
  };

  if (activeThread && currentUser) {
    const relatedIdea = ideas.find((i) => i.id === activeThread.ideaId);
    return (
      <PrivateThread
        thread={activeThread}
        currentUser={currentUser}
        viewerRole="admin"
        ideaText={relatedIdea?.text}
        onBack={() => setActiveThread(null)}
      />
    );
  }

  if (communities.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-base font-bold text-slate-800">
          No Assigned Communities
        </h3>
        <p className="text-xs text-slate-500">
          Ask a Super Admin to assign your account to a community&apos;s admin list to review ideas.
        </p>
      </div>
    );
  }

  const filteredIdeas = ideas.filter((i) =>
    statusFilter === 'all' ? true : i.status === statusFilter
  );

  return (
    <div className="app-stack animate-fade-in">
      {/* Header & Community Selector */}
      <div className="bg-white rounded-2xl border border-slate-200 adaptive-card shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-rose-600" />
              <span>Community Idea Review</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Review anonymous pitches, open private threads with aliases, hide identifying content, or block abusive aliases without ever seeing student identities.
            </p>
          </div>
          <div className="text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl">
            Open Threads: {threads.filter((t) => t.status === 'open').length}
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto max-w-full no-scrollbar sm:flex-wrap pt-2 border-t border-slate-100">
          {communities.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedCommunityId(c.id);
                setPageLimit(IDEAS_PAGE_SIZE);
              }}
              className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                selectedCommunityId === c.id
                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Status Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar sm:flex-wrap">
        {(
          [
            { id: 'all', label: `All (${ideas.length})` },
            { id: 'new', label: 'New' },
            { id: 'interested', label: 'Interested' },
            { id: 'needs_changes', label: 'Needs changes' },
            { id: 'not_now', label: 'Not now' },
            { id: 'converted', label: 'Converted' },
            { id: 'hidden', label: 'Hidden / Flagged' },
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

      {/* Moderation Queue */}
      {filteredIdeas.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No ideas match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredIdeas.map((idea) => {
            const existingThread = threads.find((t) => t.ideaId === idea.id);
            const isBlocked = blockedAliases.some((b) => b.aliasId === idea.aliasId);
            const currentNote =
              noteDrafts[idea.id] !== undefined ? noteDrafts[idea.id] : idea.adminNote || '';

            return (
              <div
                key={idea.id}
                className="bg-white rounded-2xl border border-slate-200 adaptive-card shadow-xs space-y-3 sm:space-y-4"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                      {idea.displayAlias}
                    </span>
                    <span className="text-xs text-slate-400">{idea.createdDay}</span>
                    {idea.reportCount > 0 && (
                      <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                        {idea.reportCount} {idea.reportCount === 1 ? 'Report' : 'Reports'}
                      </span>
                    )}
                    {isBlocked && (
                      <span className="text-xs font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded-full">
                        Alias Blocked
                      </span>
                    )}
                  </div>

                  <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                    {idea.status.replace('_', ' ')}
                  </span>
                </div>

                {/* Idea Text or Inline Redact Editor */}
                {editingIdeaId === idea.id ? (
                  <div className="space-y-2">
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={textDraft}
                      onChange={(e) => setTextDraft(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSaveRedactedText(idea.id)}
                        className="min-h-[44px] px-3.5 py-2 bg-rose-600 text-white rounded-xl text-xs font-semibold"
                      >
                        Save Edited Text
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingIdeaId(null)}
                        className="min-h-[44px] px-3.5 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-800 whitespace-pre-wrap break-words leading-relaxed">
                    {idea.text}
                  </p>
                )}

                {/* Admin Note Field */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Public Admin Note (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={300}
                    value={currentNote}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [idea.id]: e.target.value }))
                    }
                    placeholder="Add feedback visible on the public feed..."
                    className="w-full min-h-[44px] px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none"
                  />
                </div>

                {/* Moderation Action Buttons (44px+ touch targets, no hover-only controls) */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(idea, 'interested')}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold"
                  >
                    Interested
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(idea, 'needs_changes')}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold"
                  >
                    Needs changes
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(idea, 'not_now')}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-semibold"
                  >
                    Not now
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusUpdate(idea, 'converted')}
                    className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-200 text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Convert to event</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTalkPrivately(idea)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{existingThread ? 'Open Private Thread' : 'Talk privately'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingIdeaId(idea.id);
                      setTextDraft(idea.text);
                    }}
                    className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit text</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleStatusUpdate(idea, idea.status === 'hidden' ? 'new' : 'hidden')
                    }
                    className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>{idea.status === 'hidden' ? 'Unhide' : 'Hide'}</span>
                  </button>

                  {!isBlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setBlockTarget(idea);
                        setBlockReason('Repeated policy violation or spam');
                      }}
                      className="min-h-[44px] inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Block alias</span>
                    </button>
                  )}
                </div>
              </div>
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
                <span>Load More</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Blocked Aliases Panel */}
      {blockedAliases.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Lock className="w-4 h-4 text-rose-600" />
            <span>Blocked Aliases ({blockedAliases.length})</span>
          </h3>
          <div className="space-y-2">
            {blockedAliases.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-slate-800">{b.aliasId.slice(0, 12)}…</span>
                  <span className="text-slate-500 ml-2">{b.reason}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnblock(b)}
                  className="min-h-[44px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Unblock</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Block Alias Confirmation */}
      <ConfirmModal
        isOpen={Boolean(blockTarget)}
        title={`Block ${blockTarget?.displayAlias || 'Alias'}?`}
        message={`This alias will be blocked from posting new ideas in this community. Their existing post will also be hidden. (${blockReason})`}
        confirmLabel="Block Alias"
        isDestructive={true}
        onConfirm={handleConfirmBlock}
        onCancel={() => setBlockTarget(null)}
      />
    </div>
  );
};
