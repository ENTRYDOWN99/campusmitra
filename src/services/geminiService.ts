import type {
  Rulebook,
  RulebookSection,
  ChatLog,
  User,
} from '../types';
import { dbService, localStore } from './dbService';

export interface AskBotResponse {
  answer: string;
  language: 'en' | 'hi' | 'hinglish';
  sourceSections: {
    sectionName: string;
    pageNumber: number;
    clauseNumber: string;
    contentPreview?: string;
  }[];
  wasAnswered: boolean;
  logId: string;
}

/**
 * Language detector: checks Hindi Devanagari script, Hinglish common words, or English
 */
export function detectQueryLanguage(text: string): 'en' | 'hi' | 'hinglish' {
  // Check Devanagari Unicode block (\u0900-\u097F)
  const devanagariRegex = /[\u0900-\u097F]/;
  if (devanagariRegex.test(text)) {
    return 'hi';
  }

  // Common Hinglish marker words
  const hinglishTokens = [
    'kya', 'hai', 'kitne', 'chahiye', 'hoga', 'kaise', 'kare', 'sakta', 'hoti', 'hota',
    'mein', 'par', 'nahi', 'hona', 'lagta', 'milega', 'dena', 'padega', 'ka', 'ki', 'ke',
    'kaha', 'kab', 'rahega', 'pass', 'marks', 'kitna', 'batao'
  ];
  const words = text.toLowerCase().split(/\s+/);
  const matchCount = words.filter((w) => hinglishTokens.includes(w)).length;
  if (matchCount >= 1) {
    return 'hinglish';
  }

  return 'en';
}

/**
 * Clean & tokenize for keyword and semantic matching
 */
function extractTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s\u0900-\u097F]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

export const geminiService = {
  /**
   * Main query engine: Takes question, retrieves active rulebook sections,
   * performs semantic/keyword match, queries Gemini API (if key present),
   * falls back to grounded bilingual synthesis, and logs question to chat_logs.
   */
  async askRulebook(question: string): Promise<AskBotResponse> {
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) {
      throw new Error('Please enter a question');
    }

    const language = detectQueryLanguage(trimmedQuestion);

    // 1. Fetch live rulebook sections
    const allRulebooks = localStore.getCollection('rulebooks') as Rulebook[];
    const liveRulebook = allRulebooks.find((r) => r.isLive) || allRulebooks[0];

    const allSections = localStore.getCollection('rulebook_sections') as RulebookSection[];
    const activeSections = liveRulebook
      ? allSections.filter((s) => s.rulebookId === liveRulebook.id)
      : allSections;

    // 2. Score and rank relevant sections
    const queryTokens = extractTokens(trimmedQuestion);
    const scoredSections = activeSections.map((sec) => {
      let score = 0;
      const secTokens = extractTokens(
        `${sec.sectionName} ${sec.clauseNumber} ${sec.content} ${sec.tags.join(' ')}`
      );

      queryTokens.forEach((qt) => {
        // Direct tag match
        if (sec.tags.some((t) => t.toLowerCase().includes(qt))) {
          score += 3;
        }
        // Section name match
        if (sec.sectionName.toLowerCase().includes(qt)) {
          score += 2;
        }
        // Content match
        if (secTokens.includes(qt)) {
          score += 1;
        }
      });

      return { section: sec, score };
    });

    // Sort by relevance score
    scoredSections.sort((a, b) => b.score - a.score);
    const topMatches = scoredSections.filter((s) => s.score > 0).slice(0, 3);

    let answer = '';
    let wasAnswered = false;
    let sourceSections: {
      sectionName: string;
      pageNumber: number;
      clauseNumber: string;
      contentPreview?: string;
    }[] = [];

    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;

    if (topMatches.length === 0) {
      // Nothing relevant found
      wasAnswered = false;
      if (language === 'hi') {
        answer =
          'नियम पुस्तिका में नहीं मिला। कृपया छात्र कल्याण एवं संकाय कार्यालय से संपर्क करें (कमरा 101, admin@campusmitra.edu, +91 98200 11223)।';
      } else if (language === 'hinglish') {
        answer =
          'Rulebook mein is baare mein koi jaankari nahi mili. Kripya Student Affairs Office se contact karein (Room 101, admin@campusmitra.edu, +91 98200 11223).';
      } else {
        answer =
          'Not found in rulebook. Please consult the Student Affairs & Academic Dean Office (Room 101, admin@campusmitra.edu, +91 98200 11223).';
      }
    } else {
      sourceSections = topMatches.map((m) => ({
        sectionName: m.section.sectionName,
        pageNumber: m.section.pageNumber,
        clauseNumber: m.section.clauseNumber,
        contentPreview: m.section.content.slice(0, 150) + '...',
      }));

      // Try live Gemini API call if key is set
      if (apiKey && apiKey !== 'demo_key') {
        try {
          const contextPrompt = `
You are the official CampusMitra College Rulebook Assistant.
Answer the user's question ONLY using the verified college rulebook excerpts provided below.
Never guess or include outside policies. If the excerpts do not contain the answer, reply EXACTLY with:
"Not found in rulebook. Please consult the Student Affairs & Academic Dean Office (Room 101, admin@campusmitra.edu, +91 98200 11223)."

User question language detected: ${language}.
Respond in the EXACT same language (English, Hindi, or Hinglish) as the user asked.

EXCERPTS:
${topMatches.map((m) => `[${m.section.sectionName} - ${m.section.clauseNumber} (Page ${m.section.pageNumber})]:\n${m.section.content}`).join('\n\n')}

QUESTION:
${trimmedQuestion}
`;

          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ parts: [{ text: contextPrompt }] }],
              }),
            }
          );

          if (response.ok) {
            const data = await response.json();
            const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (textResponse) {
              answer = textResponse.trim();
              wasAnswered = !answer.includes('Not found in rulebook');
            }
          }
        } catch (e) {
          console.warn('Gemini API call failed, falling back to local semantic synthesis:', e);
        }
      }

      // If Gemini did not answer (or no API key), perform precise grounded synthesis
      if (!answer) {
        wasAnswered = true;
        const primary = topMatches[0].section;

        if (language === 'hi') {
          answer = `नियम पुस्तिका (${primary.sectionName}, ${primary.clauseNumber}, पृष्ठ ${primary.pageNumber}) के अनुसार:\n\n${primary.content}`;
        } else if (language === 'hinglish') {
          answer = `Rulebook ke anusaar (${primary.sectionName}, ${primary.clauseNumber}, Page ${primary.pageNumber}):\n\n${primary.content}`;
        } else {
          answer = `According to the College Rulebook (${primary.sectionName}, ${primary.clauseNumber}, Page ${primary.pageNumber}):\n\n${primary.content}`;
        }
      }
    }

    // 3. Log question anonymously to `chat_logs` (NO user identity stored)
    const logId = `chat_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const logData: ChatLog = {
      id: logId,
      rulebookId: liveRulebook?.id,
      question: trimmedQuestion,
      answer,
      language,
      sourceSections: sourceSections.map((s) => ({
        sectionName: s.sectionName,
        pageNumber: s.pageNumber,
        clauseNumber: s.clauseNumber,
      })),
      wasAnswered,
      createdAt: new Date().toISOString(),
    };

    await dbService.setDocument('chat_logs', logId, logData);

    return {
      answer,
      language,
      sourceSections,
      wasAnswered,
      logId,
    };
  },
};

export const rulebookService = {
  /**
   * Save a new version or update an existing rulebook
   */
  async saveRulebookVersion(
    adminUser: User,
    title: string,
    version: string,
    sections: Omit<RulebookSection, 'id' | 'createdAt' | 'updatedAt'>[]
  ): Promise<Rulebook> {
    const rulebookId = `rb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const rulebookData: Rulebook = {
      id: rulebookId,
      title: title.trim(),
      version: version.trim(),
      isLive: false,
      uploadedBy: adminUser.fullName,
      createdAt: now,
      updatedAt: now,
    };

    await dbService.setDocument('rulebooks', rulebookId, rulebookData);

    // Save sections
    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i];
      const secId = `sec_${rulebookId}_${i + 1}`;
      await dbService.setDocument('rulebook_sections', secId, {
        ...sec,
        id: secId,
        rulebookId,
        createdAt: now,
        updatedAt: now,
      });
    }

    await dbService.logAudit(adminUser, 'CREATE_RULEBOOK_VERSION', 'rulebooks', rulebookId, {
      version,
      sectionCount: sections.length,
    });

    return rulebookData;
  },

  /**
   * Set a version as Live (deactivates others)
   */
  async setVersionLive(rulebookId: string, adminUser: User): Promise<void> {
    const allRulebooks = localStore.getCollection('rulebooks') as Rulebook[];
    for (const rb of allRulebooks) {
      if (rb.id === rulebookId) {
        await dbService.updateDocument('rulebooks', rb.id, {
          isLive: true,
          publishedAt: new Date().toISOString(),
        });
      } else if (rb.isLive) {
        await dbService.updateDocument('rulebooks', rb.id, {
          isLive: false,
        });
      }
    }

    await dbService.logAudit(adminUser, 'SET_RULEBOOK_LIVE', 'rulebooks', rulebookId);
  },

  /**
   * Rollback to a previous rulebook version
   */
  async rollbackToVersion(targetVersionId: string, adminUser: User): Promise<void> {
    await this.setVersionLive(targetVersionId, adminUser);
  },

  /**
   * Split raw text or markdown into sections based on headers/clauses
   */
  parseRulebookText(rawText: string, rulebookId: string): Omit<RulebookSection, 'id' | 'createdAt' | 'updatedAt'>[] {
    const lines = rawText.split('\n');
    const sections: Omit<RulebookSection, 'id' | 'createdAt' | 'updatedAt'>[] = [];

    let currentSectionName = 'General Regulations';
    let currentClause = 'Clause 1.0';
    let currentPage = 1;
    let currentBuffer: string[] = [];
    let currentTags: string[] = ['general'];

    const flushBuffer = () => {
      if (currentBuffer.length > 0) {
        const content = currentBuffer.join('\n').trim();
        if (content.length > 0) {
          sections.push({
            rulebookId,
            sectionName: currentSectionName,
            clauseNumber: currentClause,
            pageNumber: currentPage,
            content,
            tags: currentTags,
          });
        }
        currentBuffer = [];
      }
    };

    lines.forEach((line) => {
      const trimmed = line.trim();
      // Match Section Headers, e.g. "Section 1: Attendance" or "## Section 2: Exams"
      if (/^(#+\s*)?(Section\s*\d+:|CHAPTER\s*\d+:)/i.test(trimmed)) {
        flushBuffer();
        currentSectionName = trimmed.replace(/^#+\s*/, '');
        currentPage++;
      } else if (/^(Clause\s*\d+\.\d+:?|Article\s*\d+:?)/i.test(trimmed)) {
        flushBuffer();
        const parts = trimmed.split(':');
        currentClause = parts[0];
        if (parts[1]) {
          currentBuffer.push(parts[1].trim());
        }
      } else if (/^Tags:\s*(.*)/i.test(trimmed)) {
        const tagLine = trimmed.replace(/^Tags:\s*/i, '');
        currentTags = tagLine.split(',').map((t) => t.trim().toLowerCase());
      } else {
        currentBuffer.push(trimmed);
      }
    });

    flushBuffer();

    return sections.length > 0
      ? sections
      : [
          {
            rulebookId,
            sectionName: 'General College Regulations',
            clauseNumber: 'Clause 1.1',
            pageNumber: 1,
            content: rawText.trim(),
            tags: ['general', 'college', 'rules'],
          },
        ];
  },
};
