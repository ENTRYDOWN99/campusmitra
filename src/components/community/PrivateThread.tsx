import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Send,
  UserCheck,
  Lock,
  XCircle,
  Shield,
  CheckCircle2,
} from 'lucide-react';
import type { IdeaThread, ThreadMessage, User } from '../../types';
import {
  communityChatService,
  IDEA_MAX_LENGTH,
} from '../../services/communityChatService';
import { useToast } from '../../context/ToastContext';
import { ConfirmModal } from '../common/ConfirmModal';
import { markThreadSeen } from '../../hooks/useCommunityThreads';

interface PrivateThreadProps {
  thread: IdeaThread;
  currentUser: User;
  viewerRole: 'poster' | 'admin';
  ideaText?: string;
  onBack?: () => void;
}

export const PrivateThread: React.FC<PrivateThreadProps> = ({
  thread,
  currentUser,
  viewerRole,
  ideaText,
  onBack,
}) => {
  const { addToast } = useToast();
  const [messages, setMessages] = useState<ThreadMessage[]>([]);
  const [liveThread, setLiveThread] = useState<IdeaThread>(thread);
  const draftKey = `campusmitra_thread_draft_${thread.id}`;
  const [draft, setDraft] = useState<string>(() => {
    try {
      return sessionStorage.getItem(draftKey) || '';
    } catch {
      return '';
    }
  });
  const [sending, setSending] = useState(false);
  const [confirmRevealOpen, setConfirmRevealOpen] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey, draft);
    } catch {
      // ignore
    }
  }, [draft, draftKey]);

  useEffect(() => {
    const unsubThread = communityChatService.subscribeMyThreads(
      thread.communityId,
      thread.aliasId,
      (threads) => {
        const found = threads.find((t) => t.id === thread.id);
        if (found) setLiveThread(found);
      }
    );

    const unsubMsgs = communityChatService.subscribeThreadMessages(
      thread.id,
      (msgs) => {
        setMessages(msgs);
        if (viewerRole === 'poster') {
          markThreadSeen(currentUser.id, thread.id);
        }
      },
      (err) => {
        addToast('error', 'Thread Error', err?.message || 'Unable to load messages.');
      }
    );

    return () => {
      unsubThread();
      unsubMsgs();
    };
  }, [thread.id, thread.communityId, thread.aliasId, viewerRole, currentUser.id, addToast]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const hasRevealed = messages.some((m) => m.type === 'reveal');
  const isClosed = liveThread.status === 'closed';

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isClosed) return;

    setSending(true);
    try {
      await communityChatService.sendThreadMessage(
        thread.id,
        viewerRole,
        'text',
        draft
      );
      setDraft('');
      try {
        sessionStorage.removeItem(draftKey);
      } catch {
        // ignore
      }
    } catch (err: any) {
      addToast('error', 'Failed to send message', err?.message || 'Permission denied');
    } finally {
      setSending(false);
    }
  };

  const handleRevealIdentity = async () => {
    setConfirmRevealOpen(false);
    setSending(true);
    try {
      const identityLine = `I chose to reveal my name: ${currentUser.fullName}${
        currentUser.studentRollNo ? ` (Roll No: ${currentUser.studentRollNo})` : ''
      } • ${currentUser.email}`;
      await communityChatService.sendThreadMessage(
        thread.id,
        'poster',
        'reveal',
        identityLine
      );
      addToast('success', 'Identity Shared', 'Your name was shared only inside this private thread.');
    } catch (err: any) {
      addToast('error', 'Reveal Failed', err?.message || 'Could not reveal name.');
    } finally {
      setSending(false);
    }
  };

  const handleCloseThread = async () => {
    setConfirmCloseOpen(false);
    try {
      await communityChatService.closeThread(thread.id);
      setLiveThread((prev) => ({ ...prev, status: 'closed' }));
      addToast('info', 'Thread Closed', 'This private discussion has been closed.');
    } catch (err: any) {
      addToast('error', 'Close Failed', err?.message || 'Could not close thread.');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
      {/* Header */}
      <div className="adaptive-card border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
              aria-label="Back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-slate-900">
                Private Thread with {liveThread.displayAlias || 'Anonymous Alias'}
              </span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                  isClosed
                    ? 'bg-slate-100 text-slate-600 border-slate-300'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}
              >
                {isClosed ? 'Closed' : 'Open'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
              <Lock className="w-3 h-3 text-slate-400 shrink-0" />
              <span>
                {viewerRole === 'poster'
                  ? 'Your name stays hidden from the admin unless you choose to reveal it.'
                  : 'Only you and this anonymous alias can read this thread.'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {viewerRole === 'poster' && !isClosed && !hasRevealed && (
            <button
              type="button"
              onClick={() => setConfirmRevealOpen(true)}
              disabled={sending}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              <span>Reveal my name</span>
            </button>
          )}
          {!isClosed && (
            <button
              type="button"
              onClick={() => setConfirmCloseOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              <XCircle className="w-4 h-4" />
              <span>Close thread</span>
            </button>
          )}
        </div>
      </div>

      {/* Idea Context Banner */}
      {ideaText && (
        <div className="px-4 py-3 bg-blue-50/70 border-b border-blue-100 text-xs text-slate-700">
          <span className="font-bold text-blue-900">Idea: </span>
          <span>{ideaText}</span>
        </div>
      )}

      {/* Messages List */}
      <div className="adaptive-card space-y-3 adaptive-thread-scroll overflow-y-auto bg-slate-50/50">
        {messages.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            No messages yet. Start the conversation below.
          </div>
        ) : (
          messages.map((msg) => {
            const isMine = msg.sender === viewerRole;
            const isReveal = msg.type === 'reveal';

            if (isReveal) {
              return (
                <div
                  key={msg.id}
                  className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs space-y-1"
                >
                  <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Identity Voluntarily Revealed</span>
                  </div>
                  <p className="text-sm font-semibold">{msg.text}</p>
                  <p className="text-[11px] text-emerald-700">
                    {new Date(msg.createdAt).toLocaleString()}
                  </p>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-xs ${
                    isMine
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  <div
                    className={`text-[11px] font-semibold mb-1 flex items-center gap-1 ${
                      isMine ? 'text-blue-100' : 'text-slate-500'
                    }`}
                  >
                    {msg.sender === 'admin' ? (
                      <>
                        <Shield className="w-3 h-3" />
                        <span>Community Admin</span>
                      </>
                    ) : (
                      <span>{liveThread.displayAlias || 'Student Alias'}</span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                </div>
                <span className="text-[10px] text-slate-400 mt-1 px-1">
                  {new Date(msg.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer */}
      {isClosed ? (
        <div className="p-4 border-t border-slate-200 bg-slate-100 text-center text-xs font-medium text-slate-600">
          This private thread has been closed.
        </div>
      ) : (
        <form onSubmit={handleSend} className="p-2.5 sm:p-3 border-t border-slate-200 bg-white">
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              maxLength={IDEA_MAX_LENGTH}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                viewerRole === 'poster'
                  ? 'Reply anonymously (do not share personal details unless you choose to)...'
                  : 'Write a private message to this alias...'
              }
              className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="min-h-[44px] min-w-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      )}

      {/* Reveal Confirmation Dialog */}
      <ConfirmModal
        isOpen={confirmRevealOpen}
        title="Reveal Your Name?"
        message="This cannot be undone. Your full name, email, and roll number will be shared inside this private thread with the community admin only. Your public posts on the community board will stay anonymous."
        confirmLabel="Yes, Reveal My Name"
        isDestructive={false}
        onConfirm={handleRevealIdentity}
        onCancel={() => setConfirmRevealOpen(false)}
      />

      {/* Close Thread Confirmation Dialog */}
      <ConfirmModal
        isOpen={confirmCloseOpen}
        title="Close Private Thread?"
        message="Once closed, neither you nor the other party can send new messages in this thread."
        confirmLabel="Close Thread"
        isDestructive={true}
        onConfirm={handleCloseThread}
        onCancel={() => setConfirmCloseOpen(false)}
      />
    </div>
  );
};
