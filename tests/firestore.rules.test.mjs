import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
} from 'firebase/firestore';

const PROJECT_ID = 'campusmitra-rules-test';

const COMMUNITY_ID = 'comm_events';
const SUPER_UID = 'user_super_01';
const ADMIN_UID = 'user_admin_01';
const STUDENT1_UID = 'user_student_01';
const STUDENT2_UID = 'user_student_02';
const STUDENT1_ALIAS_ID = '7f3a9c12e4b08d51a2c3f4e5d6b7a801';
const STUDENT2_ALIAS_ID = '9a14e20c7b55f8103c2d4e6f8a0b1c2d';
const TODAY = '2026-12-06';

function sha256Hex(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

let testEnv;

describe('CampusMitra Anonymous Community Chat Firestore Rules', () => {
  before(async () => {
    const rules = fs.readFileSync('firestore.rules', 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules },
    });
  });

  after(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();

    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();

      await setDoc(doc(db, 'users', SUPER_UID), {
        id: SUPER_UID,
        email: 'super@campusmitra.edu',
        role: 'SUPER_ADMIN',
        isActive: true,
      });

      await setDoc(doc(db, 'users', ADMIN_UID), {
        id: ADMIN_UID,
        email: 'admin@campusmitra.edu',
        role: 'ADMIN',
        isActive: true,
        modulePermissions: { communityChat: true },
      });

      await setDoc(doc(db, 'users', STUDENT1_UID), {
        id: STUDENT1_UID,
        email: 'student1@campusmitra.edu',
        role: 'STUDENT',
        isActive: true,
      });

      await setDoc(doc(db, 'users', STUDENT2_UID), {
        id: STUDENT2_UID,
        email: 'student2@campusmitra.edu',
        role: 'STUDENT',
        isActive: true,
      });

      await setDoc(doc(db, 'communities', COMMUNITY_ID), {
        id: COMMUNITY_ID,
        name: 'Campus Events',
        description: 'Anonymous event ideas',
        adminIds: [ADMIN_UID],
        isActive: true,
      });

      await setDoc(doc(db, 'users', STUDENT1_UID, 'aliases', COMMUNITY_ID), {
        aliasId: STUDENT1_ALIAS_ID,
        displayAlias: 'Student-7F3A9C12',
      });

      await setDoc(doc(db, 'users', STUDENT2_UID, 'aliases', COMMUNITY_ID), {
        aliasId: STUDENT2_ALIAS_ID,
        displayAlias: 'Student-9A14E20C',
      });
    });
  });

  it('denies admin and other students from reading users/{uid}/aliases', async () => {
    const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();
    const superDb = testEnv.authenticatedContext(SUPER_UID).firestore();
    const otherDb = testEnv.authenticatedContext(STUDENT2_UID).firestore();
    const ownerDb = testEnv.authenticatedContext(STUDENT1_UID).firestore();

    await assertFails(getDoc(doc(adminDb, 'users', STUDENT1_UID, 'aliases', COMMUNITY_ID)));
    await assertFails(getDoc(doc(superDb, 'users', STUDENT1_UID, 'aliases', COMMUNITY_ID)));
    await assertFails(getDoc(doc(otherDb, 'users', STUDENT1_UID, 'aliases', COMMUNITY_ID)));
    await assertSucceeds(getDoc(doc(ownerDb, 'users', STUDENT1_UID, 'aliases', COMMUNITY_ID)));
  });

  it('denies alias spoofing when posting an idea', async () => {
    const student1Db = testEnv.authenticatedContext(STUDENT1_UID).firestore();
    const batch = writeBatch(student1Db);
    const ideaId = 'idea_spoof_01';
    const rateId = `${COMMUNITY_ID}_${STUDENT2_ALIAS_ID}_${TODAY}`;

    batch.set(doc(student1Db, 'community_ideas', ideaId), {
      id: ideaId,
      communityId: COMMUNITY_ID,
      aliasId: STUDENT2_ALIAS_ID, // Spoofed!
      displayAlias: 'Student-9A14E20C',
      text: 'Spoofed post attempt',
      status: 'new',
      createdDay: TODAY,
      reportCount: 0,
    });
    batch.set(doc(student1Db, 'alias_rate_limits', rateId), {
      communityId: COMMUNITY_ID,
      aliasId: STUDENT2_ALIAS_ID,
      createdDay: TODAY,
      count: 1,
    });

    await assertFails(batch.commit());
  });

  it('allows posting with matching private alias and enforces 5/day rate limit', async () => {
    const student1Db = testEnv.authenticatedContext(STUDENT1_UID).firestore();
    const rateId = `${COMMUNITY_ID}_${STUDENT1_ALIAS_ID}_${TODAY}`;

    for (let i = 1; i <= 5; i++) {
      const batch = writeBatch(student1Db);
      batch.set(doc(student1Db, 'community_ideas', `idea_${i}`), {
        id: `idea_${i}`,
        communityId: COMMUNITY_ID,
        aliasId: STUDENT1_ALIAS_ID,
        displayAlias: 'Student-7F3A9C12',
        text: `Campus idea number ${i}`,
        status: 'new',
        createdDay: TODAY,
        reportCount: 0,
      });
      if (i === 1) {
        batch.set(doc(student1Db, 'alias_rate_limits', rateId), {
          communityId: COMMUNITY_ID,
          aliasId: STUDENT1_ALIAS_ID,
          createdDay: TODAY,
          count: 1,
        });
      } else {
        batch.update(doc(student1Db, 'alias_rate_limits', rateId), {
          count: i,
        });
      }
      await assertSucceeds(batch.commit());
    }

    // 6th post on the same day must be denied
    const batch6 = writeBatch(student1Db);
    batch6.set(doc(student1Db, 'community_ideas', 'idea_6'), {
      id: 'idea_6',
      communityId: COMMUNITY_ID,
      aliasId: STUDENT1_ALIAS_ID,
      displayAlias: 'Student-7F3A9C12',
      text: '6th idea today',
      status: 'new',
      createdDay: TODAY,
      reportCount: 0,
    });
    batch6.update(doc(student1Db, 'alias_rate_limits', rateId), { count: 6 });
    await assertFails(batch6.commit());
  });

  it('denies blocked alias from posting an idea', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'blocked_aliases', `${COMMUNITY_ID}_${STUDENT1_ALIAS_ID}`), {
        communityId: COMMUNITY_ID,
        aliasId: STUDENT1_ALIAS_ID,
        reason: 'Spam',
        createdAt: new Date().toISOString(),
      });
    });

    const student1Db = testEnv.authenticatedContext(STUDENT1_UID).firestore();
    const batch = writeBatch(student1Db);
    batch.set(doc(student1Db, 'community_ideas', 'idea_blocked_01'), {
      id: 'idea_blocked_01',
      communityId: COMMUNITY_ID,
      aliasId: STUDENT1_ALIAS_ID,
      displayAlias: 'Student-7F3A9C12',
      text: 'Should be rejected',
      status: 'new',
      createdDay: TODAY,
      reportCount: 0,
    });
    batch.set(doc(student1Db, 'alias_rate_limits', `${COMMUNITY_ID}_${STUDENT1_ALIAS_ID}_${TODAY}`), {
      communityId: COMMUNITY_ID,
      aliasId: STUDENT1_ALIAS_ID,
      createdDay: TODAY,
      count: 1,
    });

    await assertFails(batch.commit());
  });

  it('denies non-admin from changing idea status or creating threads', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'community_ideas', 'idea_01'), {
        id: 'idea_01',
        communityId: COMMUNITY_ID,
        aliasId: STUDENT1_ALIAS_ID,
        displayAlias: 'Student-7F3A9C12',
        text: 'Host a coding hackathon',
        status: 'new',
        createdDay: TODAY,
        reportCount: 0,
      });
    });

    const student2Db = testEnv.authenticatedContext(STUDENT2_UID).firestore();
    await assertFails(
      updateDoc(doc(student2Db, 'community_ideas', 'idea_01'), { status: 'interested' })
    );
    await assertFails(
      setDoc(doc(student2Db, 'idea_threads', 'thread_fake'), {
        id: 'thread_fake',
        communityId: COMMUNITY_ID,
        ideaId: 'idea_01',
        aliasId: STUDENT1_ALIAS_ID,
        adminId: STUDENT2_UID,
        status: 'open',
        createdAt: new Date().toISOString(),
      })
    );

    const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();
    await assertSucceeds(
      updateDoc(doc(adminDb, 'community_ideas', 'idea_01'), {
        status: 'interested',
        adminNote: 'Looks promising!',
      })
    );
  });

  it('allows poster list query for own threads and denies other students from reading thread or messages', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      await setDoc(doc(db, 'idea_threads', 'thread_01'), {
        id: 'thread_01',
        communityId: COMMUNITY_ID,
        ideaId: 'idea_01',
        aliasId: STUDENT1_ALIAS_ID,
        adminId: ADMIN_UID,
        status: 'open',
        createdAt: new Date().toISOString(),
      });
      await setDoc(doc(db, 'thread_messages', 'msg_01'), {
        id: 'msg_01',
        threadId: 'thread_01',
        sender: 'admin',
        type: 'text',
        text: 'Hello! Tell us more about your hackathon.',
        createdAt: new Date().toISOString(),
      });
    });

    const student1Db = testEnv.authenticatedContext(STUDENT1_UID).firestore();
    const student2Db = testEnv.authenticatedContext(STUDENT2_UID).firestore();
    const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();

    // Verify list query with (communityId, aliasId) for poster
    const qPosterScoped = query(
      collection(student1Db, 'idea_threads'),
      where('communityId', '==', COMMUNITY_ID),
      where('aliasId', '==', STUDENT1_ALIAS_ID)
    );
    const snap1 = await assertSucceeds(getDocs(qPosterScoped));
    assert.equal(snap1.size, 1);

    // Also test where('aliasId', '==', myAlias) alone (Phase 3 verification check!)
    const qAliasOnly = query(
      collection(student1Db, 'idea_threads'),
      where('aliasId', '==', STUDENT1_ALIAS_ID)
    );
    try {
      await getDocs(qAliasOnly);
      console.log('[RulesCheck] aliasId-only list query: ALLOWED');
    } catch (e) {
      console.log('[RulesCheck] aliasId-only list query: DENIED (' + e.code + ') -> communityId + aliasId compound filter required');
    }

    // Other student cannot get or query thread_01 or read msg_01
    await assertFails(getDoc(doc(student2Db, 'idea_threads', 'thread_01')));
    await assertFails(
      getDocs(
        query(
          collection(student2Db, 'idea_threads'),
          where('communityId', '==', COMMUNITY_ID),
          where('aliasId', '==', STUDENT1_ALIAS_ID)
        )
      )
    );
    await assertFails(
      getDocs(query(collection(student2Db, 'thread_messages'), where('threadId', '==', 'thread_01')))
    );

    // Poster can read messages and reply / reveal name; cannot spoof admin sender
    await assertSucceeds(
      getDocs(query(collection(student1Db, 'thread_messages'), where('threadId', '==', 'thread_01')))
    );
    await assertSucceeds(
      setDoc(doc(student1Db, 'thread_messages', 'msg_02'), {
        id: 'msg_02',
        threadId: 'thread_01',
        sender: 'poster',
        type: 'reveal',
        text: 'I am Aarav Verma (CS-2023-042).',
        createdAt: new Date().toISOString(),
      })
    );
    await assertFails(
      setDoc(doc(student1Db, 'thread_messages', 'msg_spoof'), {
        id: 'msg_spoof',
        threadId: 'thread_01',
        sender: 'admin',
        type: 'text',
        text: 'Pretending to be admin',
        createdAt: new Date().toISOString(),
      })
    );

    // Admin can read messages and cannot spoof poster reveal
    await assertSucceeds(
      getDocs(query(collection(adminDb, 'thread_messages'), where('threadId', '==', 'thread_01')))
    );
    await assertFails(
      setDoc(doc(adminDb, 'thread_messages', 'msg_admin_spoof'), {
        id: 'msg_admin_spoof',
        threadId: 'thread_01',
        sender: 'poster',
        type: 'reveal',
        text: 'Forced reveal attempt',
        createdAt: new Date().toISOString(),
      })
    );
  });

  it('enforces hashed one-per-user reports and auto-hides at threshold 3', async () => {
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'community_ideas', 'idea_rep'), {
        id: 'idea_rep',
        communityId: COMMUNITY_ID,
        aliasId: STUDENT1_ALIAS_ID,
        displayAlias: 'Student-7F3A9C12',
        text: 'Idea to test reporting',
        status: 'new',
        createdDay: TODAY,
        reportCount: 2,
      });
    });

    const student2Db = testEnv.authenticatedContext(STUDENT2_UID).firestore();
    const validReportId = sha256Hex(`idea_rep_${STUDENT2_UID}`);

    // Plain uid in report doc must fail
    const badBatch = writeBatch(student2Db);
    badBatch.set(doc(student2Db, 'idea_reports', validReportId), {
      ideaId: 'idea_rep',
      reason: 'Spam',
      createdDay: TODAY,
      reportedBy: STUDENT2_UID,
    });
    badBatch.update(doc(student2Db, 'community_ideas', 'idea_rep'), {
      reportCount: 3,
      status: 'hidden',
    });
    await assertFails(badBatch.commit());

    // Valid hashed report increments count to 3 and auto-hides
    const goodBatch = writeBatch(student2Db);
    goodBatch.set(doc(student2Db, 'idea_reports', validReportId), {
      ideaId: 'idea_rep',
      reason: 'Spam',
      createdDay: TODAY,
    });
    goodBatch.update(doc(student2Db, 'community_ideas', 'idea_rep'), {
      reportCount: 3,
      status: 'hidden',
    });
    await assertSucceeds(goodBatch.commit());

    // Duplicate report by same user fails
    const dupBatch = writeBatch(student2Db);
    dupBatch.set(doc(student2Db, 'idea_reports', validReportId), {
      ideaId: 'idea_rep',
      reason: 'Spam again',
      createdDay: TODAY,
    });
    await assertFails(dupBatch.commit());

    // Student can no longer read the hidden idea
    await assertFails(getDoc(doc(student2Db, 'community_ideas', 'idea_rep')));

    // Community admin can still read the hidden idea
    const adminDb = testEnv.authenticatedContext(ADMIN_UID).firestore();
    await assertSucceeds(getDoc(doc(adminDb, 'community_ideas', 'idea_rep')));
  });
});
