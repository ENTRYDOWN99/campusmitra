import type {
  BlockedAlias,
  Community,
  CommunityIdea,
  CommunityIdeaStatus,
  IdeaReport,
  IdeaThread,
  ThreadMessage,
  ThreadMessageSender,
  ThreadMessageType,
  User,
  UserCommunityAlias,
} from '../types';
import { dbService, type QueryFilter } from './dbService';

export const IDEA_MAX_LENGTH = 500;
export const DAILY_IDEA_LIMIT = 5;
export const REPORT_AUTO_HIDE_THRESHOLD = 3;
export const IDEAS_PAGE_SIZE = 20;

const aliasCache = new Map<string, UserCommunityAlias>();

/**
 * Generates cryptographically strong random bytes as lowercase hex.
 */
export function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generates a 128-bit random aliasId (never derived from uid).
 */
export function generateAliasId(): string {
  return randomHex(16);
}

/**
 * Generates a short human-readable alias with 8 cryptographic hex chars.
 */
export function generateDisplayAlias(): string {
  return `Student-${randomHex(4).toUpperCase()}`;
}

/**
 * Pure-TS SHA-256 fallback (FIPS 180-4) for non-secure HTTP contexts
 * such as testing on http://<LAN-IP>:5173 where window.crypto.subtle is unavailable.
 */
function sha256Fallback(ascii: string): string {
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;

  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;

  const isComposite: Record<number, boolean> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = true;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let padded = ascii + '\x80';
  while ((padded.length % 64) - 56) padded += '\x00';
  for (let i = 0; i < padded.length; i++) {
    const j = padded.charCodeAt(i);
    if (j >> 8) throw new Error('Expected single-byte UTF-8 encoded input');
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  const rightRotate = (value: number, amount: number) =>
    (value >>> amount) | (value << (32 - amount));

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash.unshift((temp1 + temp2) | 0);
      hash.pop();
      hash[4] = (hash[4] + temp1) | 0;
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

/**
 * One-way SHA-256 hex digest (used for duplicate report prevention without storing uid).
 */
export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuf = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hashBuf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  const binaryStr = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return sha256Fallback(binaryStr);
}

/**
 * Trims, removes ASCII control characters, and enforces length limits.
 * Output is rendered strictly as plain text in React JSX.
 */
export function sanitizePlainText(input: string, maxLen = IDEA_MAX_LENGTH): string {
  let out = '';
  const normalized = input.replace(/\r\n/g, '\n');
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if (code === 10 || (code >= 32 && code !== 127)) {
      out += normalized[i];
    }
  }
  return out.trim().slice(0, maxLen);
}

export function getTodayDayString(): string {
  return new Date().toISOString().slice(0, 10);
}

export const communityChatService = {
  /**
   * Returns cached or persisted private alias for (uid, communityId).
   * Stored strictly at users/{uid}/aliases/{communityId}.
   */
  async getOrCreateAlias(uid: string, communityId: string): Promise<UserCommunityAlias> {
    const cacheKey = `${uid}:${communityId}`;
    const cached = aliasCache.get(cacheKey);
    if (cached) return cached;

    const aliasCol = `users/${uid}/aliases`;
    const existing = (await dbService.getDocument(aliasCol, communityId)) as UserCommunityAlias | null;
    if (existing && existing.aliasId && existing.displayAlias) {
      aliasCache.set(cacheKey, existing);
      return existing;
    }

    // Generate unique displayAlias with collision check against community_ideas
    let displayAlias = generateDisplayAlias();
    for (let attempt = 0; attempt < 5; attempt++) {
      const collisions = await dbService.queryDocuments('community_ideas', {
        filters: [
          { field: 'communityId', op: '==', value: communityId },
          { field: 'displayAlias', op: '==', value: displayAlias },
        ],
        limitCount: 1,
      });
      if (collisions.length === 0) break;
      displayAlias = generateDisplayAlias();
    }

    const newAlias: UserCommunityAlias = {
      id: communityId,
      aliasId: generateAliasId(),
      displayAlias,
      createdAt: new Date().toISOString(),
    };

    await dbService.setDocument(
      aliasCol,
      communityId,
      { aliasId: newAlias.aliasId, displayAlias: newAlias.displayAlias },
      { omitTimestamps: true, strictFirestore: true }
    );

    aliasCache.set(cacheKey, newAlias);
    return newAlias;
  },

  /**
   * Reads existing alias without creating one (used for badge checks).
   */
  async getExistingAlias(uid: string, communityId: string): Promise<UserCommunityAlias | null> {
    const cacheKey = `${uid}:${communityId}`;
    const cached = aliasCache.get(cacheKey);
    if (cached) return cached;

    const aliasCol = `users/${uid}/aliases`;
    const existing = (await dbService.getDocument(aliasCol, communityId)) as UserCommunityAlias | null;
    if (existing && existing.aliasId) {
      aliasCache.set(cacheKey, existing);
      return existing;
    }
    return null;
  },

  /**
   * Subscribe to active (or all) communities.
   */
  subscribeCommunities(
    callback: (communities: Community[]) => void,
    includeInactive = false
  ): () => void {
    const filters: QueryFilter[] = includeInactive
      ? []
      : [{ field: 'isActive', op: '==', value: true }];
    return dbService.onFilteredSnapshot(
      'communities',
      { filters },
      (docs) => {
        const list = (docs as Community[]).sort((a, b) => a.name.localeCompare(b.name));
        callback(list);
      }
    );
  },

  /**
   * Super Admin creates or updates a community.
   * Audit log never records alias or idea content.
   */
  async saveCommunity(
    actor: User,
    community: Omit<Community, 'createdAt' | 'updatedAt'>
  ): Promise<void> {
    await dbService.setDocument('communities', community.id, community, {
      strictFirestore: true,
    });
    await dbService.logAudit(actor, 'SAVE_COMMUNITY', 'communities', community.id, {
      name: community.name,
      isActive: community.isActive,
      adminCount: community.adminIds.length,
    });
  },

  /**
   * Posts a new anonymous idea under the user's private alias for this community.
   * No uid, email, roll number, or exact timestamp is stored on community_ideas.
   */
  async postIdea(uid: string, communityId: string, rawText: string): Promise<CommunityIdea> {
    const text = sanitizePlainText(rawText, IDEA_MAX_LENGTH);
    if (!text) {
      throw new Error('Please write an idea before posting.');
    }

    const alias = await this.getOrCreateAlias(uid, communityId);

    // Check blocked status
    const blockId = `${communityId}_${alias.aliasId}`;
    const blocked = (await dbService.getDocument('blocked_aliases', blockId)) as BlockedAlias | null;
    if (blocked) {
      throw new Error('Your anonymous alias has been blocked from posting in this community.');
    }

    // Check daily rate limit (client + per-alias counter doc)
    const createdDay = getTodayDayString();
    const rateId = `${communityId}_${alias.aliasId}_${createdDay}`;
    const existingRate = await dbService.getDocument('alias_rate_limits', rateId);
    const currentCount = existingRate?.count || 0;
    if (currentCount >= DAILY_IDEA_LIMIT) {
      throw new Error(
        `Daily limit reached: you can post up to ${DAILY_IDEA_LIMIT} ideas per day in this community.`
      );
    }

    const ideaId = randomHex(16);
    const idea: CommunityIdea = {
      id: ideaId,
      communityId,
      aliasId: alias.aliasId,
      displayAlias: alias.displayAlias,
      text,
      status: 'new',
      createdDay,
      reportCount: 0,
    };

    const ratePayload = {
      communityId,
      aliasId: alias.aliasId,
      createdDay,
      count: currentCount + 1,
    };

    await dbService.writeBatchOperations([
      {
        type: 'set',
        colName: 'community_ideas',
        id: ideaId,
        data: idea,
        omitTimestamps: true,
      },
      {
        type: existingRate ? 'update' : 'set',
        colName: 'alias_rate_limits',
        id: rateId,
        data: ratePayload,
        omitTimestamps: true,
      },
    ]);

    return idea;
  },

  /**
   * Subscribes to paginated ideas for a community.
   * Non-admins exclude 'hidden' status via query constraint to match Firestore rules.
   */
  subscribeIdeas(
    communityId: string,
    options: { pageLimit?: number; includeHidden?: boolean },
    callback: (ideas: CommunityIdea[]) => void,
    onError?: (err: any) => void
  ): () => void {
    const filters: QueryFilter[] = [{ field: 'communityId', op: '==', value: communityId }];
    if (!options.includeHidden) {
      filters.push({
        field: 'status',
        op: 'in',
        value: ['new', 'interested', 'needs_changes', 'not_now', 'converted'],
      });
    }

    return dbService.onFilteredSnapshot(
      'community_ideas',
      {
        filters,
        orderByField: 'createdDay',
        orderDir: 'desc',
        limitCount: options.pageLimit || IDEAS_PAGE_SIZE,
      },
      (docs) => callback(docs as CommunityIdea[]),
      onError
    );
  },

  /**
   * Community admin updates idea status and optional note.
   */
  async updateIdeaReview(
    ideaId: string,
    status: CommunityIdeaStatus,
    adminNote?: string
  ): Promise<void> {
    const updateData: Record<string, any> = { status };
    if (adminNote !== undefined) {
      updateData.adminNote = sanitizePlainText(adminNote, 300);
    }
    await dbService.updateDocument('community_ideas', ideaId, updateData, {
      omitTimestamps: true,
      strictFirestore: true,
    });
  },

  /**
   * Community admin edits identifying details out of an idea (Limits #1).
   */
  async redactIdeaText(ideaId: string, updatedText: string): Promise<void> {
    const clean = sanitizePlainText(updatedText, IDEA_MAX_LENGTH);
    if (!clean) throw new Error('Idea text cannot be empty.');
    await dbService.updateDocument(
      'community_ideas',
      ideaId,
      { text: clean },
      { omitTimestamps: true, strictFirestore: true }
    );
  },

  /**
   * Reports an idea once per user using a one-way SHA-256 doc ID (no uid stored).
   * Auto-hides the idea when reportCount reaches REPORT_AUTO_HIDE_THRESHOLD (3).
   */
  async reportIdea(uid: string, idea: CommunityIdea, reason: string): Promise<{ autoHidden: boolean }> {
    const cleanReason = sanitizePlainText(reason, 200) || 'Inappropriate or identifying content';
    const reportId = await sha256Hex(`${idea.id}_${uid}`);

    const existing = (await dbService.getDocument('idea_reports', reportId)) as IdeaReport | null;
    if (existing) {
      throw new Error('You have already reported this post.');
    }

    const reportDoc: IdeaReport = {
      id: reportId,
      ideaId: idea.id,
      reason: cleanReason,
      createdDay: getTodayDayString(),
    };

    const nextCount = (idea.reportCount || 0) + 1;
    const autoHidden = nextCount >= REPORT_AUTO_HIDE_THRESHOLD;
    const ideaUpdate: Partial<CommunityIdea> = {
      reportCount: nextCount,
      ...(autoHidden ? { status: 'hidden' } : {}),
    };

    await dbService.writeBatchOperations([
      {
        type: 'set',
        colName: 'idea_reports',
        id: reportId,
        data: reportDoc,
        omitTimestamps: true,
      },
      {
        type: 'update',
        colName: 'community_ideas',
        id: idea.id,
        data: ideaUpdate,
        omitTimestamps: true,
      },
    ]);

    return { autoHidden };
  },

  /**
   * Community admin blocks an alias without ever knowing the user's identity.
   */
  async blockAlias(communityId: string, aliasId: string, reason: string): Promise<void> {
    const blockId = `${communityId}_${aliasId}`;
    const docData: BlockedAlias = {
      id: blockId,
      communityId,
      aliasId,
      reason: sanitizePlainText(reason, 200) || 'Policy violation',
      createdAt: new Date().toISOString(),
    };
    await dbService.setDocument('blocked_aliases', blockId, docData, {
      omitTimestamps: true,
      strictFirestore: true,
    });
  },

  async unblockAlias(communityId: string, aliasId: string): Promise<void> {
    const blockId = `${communityId}_${aliasId}`;
    await dbService.deleteDocument('blocked_aliases', blockId, { strictFirestore: true });
  },

  subscribeBlockedAliases(
    communityId: string,
    callback: (blocked: BlockedAlias[]) => void
  ): () => void {
    return dbService.onFilteredSnapshot(
      'blocked_aliases',
      { filters: [{ field: 'communityId', op: '==', value: communityId }] },
      (docs) => callback(docs as BlockedAlias[])
    );
  },

  /**
   * Community admin opens (or retrieves existing) private thread addressed strictly to aliasId.
   */
  async openOrGetThread(adminUser: User, idea: CommunityIdea): Promise<IdeaThread> {
    const existing = await dbService.queryDocuments('idea_threads', {
      filters: [
        { field: 'communityId', op: '==', value: idea.communityId },
        { field: 'ideaId', op: '==', value: idea.id },
      ],
      limitCount: 1,
    });
    if (existing.length > 0) {
      return existing[0] as IdeaThread;
    }

    const threadId = randomHex(16);
    const thread: IdeaThread = {
      id: threadId,
      communityId: idea.communityId,
      ideaId: idea.id,
      aliasId: idea.aliasId,
      displayAlias: idea.displayAlias,
      adminId: adminUser.id,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    await dbService.setDocument('idea_threads', threadId, thread, {
      omitTimestamps: true,
      strictFirestore: true,
    });

    return thread;
  },

  /**
   * Sends a message in a private thread. Sender is strictly 'admin' or 'poster' (no uid).
   */
  async sendThreadMessage(
    threadId: string,
    sender: ThreadMessageSender,
    type: ThreadMessageType,
    rawText: string
  ): Promise<ThreadMessage> {
    const text = sanitizePlainText(rawText, IDEA_MAX_LENGTH);
    if (!text) {
      throw new Error('Message cannot be empty.');
    }

    const msgId = randomHex(16);
    const msg: ThreadMessage = {
      id: msgId,
      threadId,
      sender,
      type,
      text,
      createdAt: new Date().toISOString(),
    };

    await dbService.setDocument('thread_messages', msgId, msg, {
      omitTimestamps: true,
      strictFirestore: true,
    });

    return msg;
  },

  async closeThread(threadId: string): Promise<void> {
    await dbService.updateDocument(
      'idea_threads',
      threadId,
      { status: 'closed' },
      { omitTimestamps: true, strictFirestore: true }
    );
  },

  /**
   * Subscribes to private threads for a specific poster alias in a community.
   */
  subscribeMyThreads(
    communityId: string,
    aliasId: string,
    callback: (threads: IdeaThread[]) => void,
    onError?: (err: any) => void
  ): () => void {
    return dbService.onFilteredSnapshot(
      'idea_threads',
      {
        filters: [
          { field: 'communityId', op: '==', value: communityId },
          { field: 'aliasId', op: '==', value: aliasId },
        ],
      },
      (docs) => {
        const sorted = (docs as IdeaThread[]).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        callback(sorted);
      },
      onError
    );
  },

  /**
   * Subscribes to all private threads in a community (for community admins).
   */
  subscribeCommunityThreads(
    communityId: string,
    callback: (threads: IdeaThread[]) => void,
    onError?: (err: any) => void
  ): () => void {
    return dbService.onFilteredSnapshot(
      'idea_threads',
      {
        filters: [{ field: 'communityId', op: '==', value: communityId }],
      },
      (docs) => {
        const sorted = (docs as IdeaThread[]).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        callback(sorted);
      },
      onError
    );
  },

  /**
   * Subscribes to messages inside a specific thread.
   */
  subscribeThreadMessages(
    threadId: string,
    callback: (messages: ThreadMessage[]) => void,
    onError?: (err: any) => void
  ): () => void {
    return dbService.onFilteredSnapshot(
      'thread_messages',
      {
        filters: [{ field: 'threadId', op: '==', value: threadId }],
        orderByField: 'createdAt',
        orderDir: 'asc',
      },
      (docs) => callback(docs as ThreadMessage[]),
      onError
    );
  },
};
