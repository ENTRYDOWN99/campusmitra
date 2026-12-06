import { useEffect, useState } from 'react';
import type { Community, IdeaThread, ThreadMessage } from '../types';
import { communityChatService } from '../services/communityChatService';
import { dbService } from '../services/dbService';

const SEEN_KEY_PREFIX = 'campusmitra_thread_seen_';

export function getThreadLastSeen(uid: string, threadId: string): string | null {
  try {
    return localStorage.getItem(`${SEEN_KEY_PREFIX}${uid}_${threadId}`);
  } catch {
    return null;
  }
}

export function markThreadSeen(uid: string, threadId: string): void {
  try {
    localStorage.setItem(`${SEEN_KEY_PREFIX}${uid}_${threadId}`, new Date().toISOString());
    window.dispatchEvent(new CustomEvent('campusmitra_thread_seen_updated'));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Hook that computes unread private-thread count for a poster across active communities.
 * Subscribes only while mounted and cleans up every listener on unmount.
 */
export function useMyThreadsUnreadCount(uid?: string): number {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!uid) {
      return;
    }

    let isMounted = true;
    const threadUnsubs: Array<() => void> = [];
    const msgUnsubs = new Map<string, () => void>();
    const threadsByComm = new Map<string, IdeaThread[]>();
    const messagesByThread = new Map<string, ThreadMessage[]>();

    const recompute = () => {
      if (!isMounted) return;
      let count = 0;
      const allThreads = Array.from(threadsByComm.values()).flat();
      for (const thread of allThreads) {
        if (thread.status !== 'open') continue;
        const lastSeen = getThreadLastSeen(uid, thread.id);
        const msgs = messagesByThread.get(thread.id) || [];
        const adminMsgs = msgs.filter((m) => m.sender === 'admin');
        if (adminMsgs.length > 0) {
          const latestAdminMsg = adminMsgs[adminMsgs.length - 1];
          if (!lastSeen || new Date(latestAdminMsg.createdAt).getTime() > new Date(lastSeen).getTime()) {
            count++;
          }
        } else if (!lastSeen) {
          count++;
        }
      }
      setUnreadCount(count);
    };

    const handleSeenEvent = () => recompute();
    window.addEventListener('campusmitra_thread_seen_updated', handleSeenEvent);

    const unsubComms = communityChatService.subscribeCommunities((communities: Community[]) => {
      while (threadUnsubs.length > 0) {
        threadUnsubs.pop()?.();
      }
      threadsByComm.clear();

      communities.forEach(async (comm) => {
        const alias = await communityChatService.getExistingAlias(uid, comm.id);
        if (!alias || !isMounted) return;

        const unsubT = communityChatService.subscribeMyThreads(
          comm.id,
          alias.aliasId,
          (threads) => {
            threadsByComm.set(comm.id, threads);

            for (const t of threads) {
              if (!msgUnsubs.has(t.id)) {
                const unsubM = communityChatService.subscribeThreadMessages(t.id, (msgs) => {
                  messagesByThread.set(t.id, msgs);
                  recompute();
                });
                msgUnsubs.set(t.id, unsubM);
              }
            }
            recompute();
          }
        );
        threadUnsubs.push(unsubT);
      });
    });

    const unsubLocalIdeas = dbService.onFilteredSnapshot(
      'idea_threads',
      {},
      () => {
        recompute();
      }
    );

    return () => {
      isMounted = false;
      window.removeEventListener('campusmitra_thread_seen_updated', handleSeenEvent);
      unsubComms();
      unsubLocalIdeas();
      while (threadUnsubs.length > 0) {
        threadUnsubs.pop()?.();
      }
      msgUnsubs.forEach((u) => u());
      msgUnsubs.clear();
    };
  }, [uid]);

  return uid ? unreadCount : 0;
}
