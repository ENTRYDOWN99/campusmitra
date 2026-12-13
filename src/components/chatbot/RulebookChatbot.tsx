import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Sparkles,
  Bot,
  User as UserIcon,
  BookOpen,
  X,
  ExternalLink,
  RotateCcw,
  Languages,
  CheckCircle2,
  PhoneCall,
  Mail,
  Building,
} from 'lucide-react';
import { geminiService } from '../../services/geminiService';
import type { AskBotResponse } from '../../services/geminiService';
import { dbService } from '../../services/dbService';
import type { Rulebook, RulebookSection } from '../../types';

interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  language?: 'en' | 'hi' | 'hinglish';
  sourceSections?: {
    sectionName: string;
    pageNumber: number;
    clauseNumber: string;
    contentPreview?: string;
  }[];
  wasAnswered?: boolean;
}

interface Props {
  roleTheme?: 'blue' | 'rose' | 'amber' | 'emerald';
  compactMode?: boolean;
}

export const RulebookChatbot: React.FC<Props> = ({
  roleTheme = 'blue',
  compactMode = false,
}) => {
  const [messages, setMessages] = useState<Message[]>(() => [
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Namaste! I am the CampusMitra Rulebook Assistant. Ask me anything about college attendance, passing marks, exams, hostel rules, fees, or discipline in English, Hindi (हिंदी), or Hinglish.\n\nI answer strictly from the official approved college regulations.',
      timestamp: '10:00 AM',
      wasAnswered: true,
    },
  ]);
  const [inputQuestion, setInputQuestion] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [liveRulebook, setLiveRulebook] = useState<Rulebook | null>(null);
  const [selectedCitation, setSelectedCitation] = useState<RulebookSection | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = dbService.onCollectionSnapshot('rulebooks', (docs) => {
      const live = (docs as Rulebook[]).find((r) => r.isLive) || (docs as Rulebook[])[0] || null;
      setLiveRulebook(live);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = async (questionText?: string) => {
    const q = (questionText || inputQuestion).trim();
    if (!q || isTyping) return;

    const userMsg: Message = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuestion('');
    setIsTyping(true);

    try {
      const response: AskBotResponse = await geminiService.askRulebook(q);
      const botMsg: Message = {
        id: `bot_${Date.now()}`,
        sender: 'bot',
        text: response.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        language: response.language,
        sourceSections: response.sourceSections,
        wasAnswered: response.wasAnswered,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      const errorMsg: Message = {
        id: `err_${Date.now()}`,
        sender: 'bot',
        text: 'Sorry, I encountered a problem searching the rulebook. Please try again or visit Student Affairs Room 101.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        wasAnswered: false,
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleOpenCitation = (clauseNumber: string) => {
    const allSections = dbService.onCollectionSnapshot('rulebook_sections', (docs) => {
      const match = (docs as RulebookSection[]).find((s) => s.clauseNumber === clauseNumber);
      if (match) setSelectedCitation(match);
    });
    allSections(); // One-off snapshot fetch
  };

  const suggestedPills = [
    { label: 'Minimum 75% attendance rule', q: 'What is the minimum attendance required for exams?', lang: 'EN' },
    { label: 'Exam passing criteria', q: 'Exam mein pass hone ke liye kitne marks chahiye?', lang: 'Hinglish' },
    { label: 'रैगिंग की क्या सजा है?', q: 'रैगिंग की क्या सजा है?', lang: 'हिंदी' },
    { label: 'Hostel pet & curfew policy', q: 'What is the hostel curfew timing and can I bring a pet?', lang: 'EN' },
    { label: 'Fee payment late fines', q: 'Tuition fees late payment par kitna fine lagta hai?', lang: 'Hinglish' },
    { label: 'Campus parking (Out-of-rulebook test)', q: 'Can I land a private helicopter on the campus playground?', lang: 'Test' },
  ];

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl bg-${roleTheme}-50 text-${roleTheme}-600 flex items-center justify-center font-bold`}
          >
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                CampusMitra Rulebook Assistant
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {liveRulebook?.version || 'v1.0 Live'}
              </span>
            </div>
            <p className="text-xs text-slate-500 flex items-center gap-2">
              <span>Bilingual AI (Gemini Flash / Grounded Semantic Engine)</span>
              <span>•</span>
              <span className="flex items-center gap-1 text-blue-600 font-medium">
                <Languages className="w-3 h-3" />
                English • Hindi • Hinglish
              </span>
            </p>
          </div>
        </div>

        <button
          onClick={() =>
            setMessages([
              {
                id: 'welcome_reset',
                sender: 'bot',
                text: 'Conversation cleared. How can I help you with college rules today?',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                wasAnswered: true,
              },
            ])
          }
          className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Clear Chat</span>
        </button>
      </div>

      {/* Suggested Quick Prompt Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-400 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Suggested:</span>
        </span>
        {suggestedPills.map((pill, i) => (
          <button
            key={i}
            onClick={() => handleSend(pill.q)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-all shadow-2xs hover:border-blue-300 cursor-pointer flex items-center gap-1.5"
          >
            <span>{pill.label}</span>
            <span className="text-[10px] px-1 py-0.2 rounded bg-slate-100 text-slate-500 font-mono">
              {pill.lang}
            </span>
          </button>
        ))}
      </div>

      {/* Chat Thread Window */}
      <div
        className={`bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 adaptive-card shadow-sm flex flex-col justify-between ${
          compactMode ? 'min-h-[240px] max-h-[480px] h-[calc(var(--app-dvh,100dvh)-14rem)]' : 'adaptive-chat-panel'
        }`}
      >
        <div className="overflow-y-auto space-y-4 pr-1">
          {messages.map((m) => {
            const isUser = m.sender === 'user';
            return (
              <div
                key={m.id}
                className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 text-xs leading-relaxed space-y-2 shadow-2xs ${
                    isUser
                      ? 'bg-blue-600 text-white rounded-br-xs'
                      : m.wasAnswered === false
                      ? 'bg-amber-50/70 border border-amber-200 text-slate-800 rounded-bl-xs'
                      : 'bg-slate-50 border border-slate-200/80 text-slate-800 rounded-bl-xs'
                  }`}
                >
                  <p className="whitespace-pre-line text-[13px]">{m.text}</p>

                  {/* Fallback Contact Card if Out of Rulebook */}
                  {!isUser && m.wasAnswered === false && (
                    <div className="mt-3 pt-3 border-t border-amber-200/70 bg-white/80 rounded-xl p-3 space-y-2 text-xs">
                      <p className="font-bold text-amber-900 flex items-center gap-1.5">
                        <Building className="w-3.5 h-3.5 text-amber-700" />
                        Official Administrative Helpdesk:
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600">
                        <span className="flex items-center gap-1">
                          <Building className="w-3 h-3 text-slate-400" /> Room 101, Student Affairs Office
                        </span>
                        <span className="flex items-center gap-1">
                          <PhoneCall className="w-3 h-3 text-slate-400" /> +91 98200 11223
                        </span>
                        <span className="flex items-center gap-1 sm:col-span-2">
                          <Mail className="w-3 h-3 text-slate-400" /> admin@campusmitra.edu
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Clickable Source Badges */}
                  {!isUser && m.sourceSections && m.sourceSections.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/60 space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <BookOpen className="w-3 h-3 text-blue-600" />
                        Verified Rulebook Source Citations:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {m.sourceSections.map((sec, si) => (
                          <button
                            key={si}
                            onClick={() => handleOpenCitation(sec.clauseNumber)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[11px] font-semibold text-blue-800 hover:bg-blue-50 transition-colors shadow-2xs cursor-pointer"
                          >
                            <span>{sec.clauseNumber}</span>
                            <span className="text-slate-400">•</span>
                            <span className="font-normal text-slate-600 truncate max-w-[140px]">
                              {sec.sectionName}
                            </span>
                            <span className="text-slate-400">•</span>
                            <span className="text-slate-500 font-mono">p.{sec.pageNumber}</span>
                            <ExternalLink className="w-2.5 h-2.5 text-blue-500" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                    <span>{m.timestamp}</span>
                    {m.language && (
                      <span className="uppercase font-mono tracking-wider font-semibold">
                        Lang: {m.language}
                      </span>
                    )}
                  </div>
                </div>

                {isUser && (
                  <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <UserIcon className="w-4 h-4" />
                  </div>
                )}
              </div>
            );
          })}

          {isTyping && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl rounded-bl-xs p-3.5 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce" />
                <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]" />
                <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]" />
                <span className="text-xs text-slate-500 ml-1">Searching live rulebook clauses...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Query Input Box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="pt-3 border-t border-slate-100 mt-2 flex items-center gap-2"
        >
          <input
            type="text"
            value={inputQuestion}
            onChange={(e) => setInputQuestion(e.target.value)}
            placeholder="Ask rulebook question in English, हिंदी, or Hinglish..."
            className="flex-1 px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50/50 text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
          />
          <button
            type="submit"
            disabled={!inputQuestion.trim() || isTyping}
            className="px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-500/20 flex items-center gap-1.5 transition-all disabled:opacity-50 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </div>

      {/* Citation Modal Popup */}
      {selectedCitation && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center adaptive-modal-overlay">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 max-w-lg w-full adaptive-modal-panel shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {selectedCitation.clauseNumber}: {selectedCitation.sectionName}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono">
                    Page {selectedCitation.pageNumber} • Official Rulebook Regulation
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedCitation(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 text-xs sm:text-sm text-slate-800 leading-relaxed space-y-2">
              <p className="font-semibold text-slate-900">Official Regulatory Clause Text:</p>
              <p className="whitespace-pre-line text-slate-700">{selectedCitation.content}</p>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="text-[11px] font-bold text-slate-400 mr-1">Indexed tags:</span>
              {selectedCitation.tags.map((t, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-medium"
                >
                  #{t}
                </span>
              ))}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedCitation(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-900 cursor-pointer"
              >
                Close Citation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
