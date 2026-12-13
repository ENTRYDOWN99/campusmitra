import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Upload,
  CheckCircle2,
  RotateCcw,
  Plus,
  Trash2,
  Edit3,
  Bot,
  HelpCircle,
  Eye,
  Save,
  Layers,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { rulebookService } from '../../services/geminiService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RulebookChatbot } from '../chatbot/RulebookChatbot';
import type { Rulebook, RulebookSection, ChatLog } from '../../types';

export const RulebookManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'VERSIONS' | 'EDITOR' | 'UNANSWERED'>('VERSIONS');
  const [rulebooks, setRulebooks] = useState<Rulebook[]>([]);
  const [allSections, setAllSections] = useState<RulebookSection[]>([]);
  const [chatLogs, setChatLogs] = useState<ChatLog[]>([]);

  // Editor State
  const [editorTitle, setEditorTitle] = useState('Campus Academic & Student Conduct Regulations 2026');
  const [editorVersion, setEditorVersion] = useState('v1.1');
  const [rawTextImport, setRawTextImport] = useState('');
  const [editableSections, setEditableSections] = useState<
    Omit<RulebookSection, 'id' | 'createdAt' | 'updatedAt'>[]
  >([]);

  // Editing single section modal
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editSecName, setEditSecName] = useState('');
  const [editClause, setEditClause] = useState('');
  const [editPage, setEditPage] = useState(1);
  const [editContent, setEditContent] = useState('');
  const [editTags, setEditTags] = useState('');

  // Selected version for viewing sections
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);

  useEffect(() => {
    const unsubRb = dbService.onCollectionSnapshot('rulebooks', (docs) => {
      setRulebooks(docs as Rulebook[]);
    });

    const unsubSec = dbService.onCollectionSnapshot('rulebook_sections', (docs) => {
      setAllSections(docs as RulebookSection[]);
    });

    const unsubLogs = dbService.onCollectionSnapshot('chat_logs', (docs) => {
      setChatLogs(docs as ChatLog[]);
    });

    return () => {
      unsubRb();
      unsubSec();
      unsubLogs();
    };
  }, []);

  // When opening editor, seed from live rulebook if empty
  const handleOpenEditor = () => {
    setActiveTab('EDITOR');
    if (editableSections.length === 0) {
      const liveRb = rulebooks.find((r) => r.isLive) || rulebooks[0];
      if (liveRb) {
        const liveSections = allSections.filter((s) => s.rulebookId === liveRb.id);
        if (liveSections.length > 0) {
          setEditableSections(
            liveSections.map((s) => ({
              rulebookId: 'new_draft',
              sectionName: s.sectionName,
              clauseNumber: s.clauseNumber,
              pageNumber: s.pageNumber,
              content: s.content,
              tags: s.tags,
            }))
          );
        }
      }
    }
  };

  const liveRulebook = rulebooks.find((r) => r.isLive);
  const unansweredLogs = chatLogs.filter((l) => !l.wasAnswered);

  // Set Version Live
  const handleMakeLive = async (rbId: string) => {
    if (!currentUser) return;
    try {
      await rulebookService.setVersionLive(rbId, currentUser);
      showToast('Rulebook version activated as LIVE for all users', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update live version', 'error');
    }
  };

  // Rollback Version
  const handleRollback = async (targetRbId: string) => {
    if (!currentUser) return;
    try {
      await rulebookService.rollbackToVersion(targetRbId, currentUser);
      showToast('Rollback successful. Target version is now live.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Rollback failed', 'error');
    }
  };

  // Parse Raw Text
  const handleParseRawText = () => {
    if (!rawTextImport.trim()) {
      showToast('Please paste rulebook text to parse', 'error');
      return;
    }
    const parsed = rulebookService.parseRulebookText(rawTextImport, 'draft_id');
    setEditableSections((prev) => [...prev, ...parsed]);
    setRawTextImport('');
    showToast(`Successfully extracted ${parsed.length} sections/clauses`, 'success');
  };

  // Save new Version
  const handleSaveVersion = async (makeLiveImmediately: boolean) => {
    if (!currentUser) return;
    if (editableSections.length === 0) {
      showToast('Add at least one rulebook section before saving', 'error');
      return;
    }

    try {
      const newRb = await rulebookService.saveRulebookVersion(
        currentUser,
        editorTitle,
        editorVersion,
        editableSections
      );

      if (makeLiveImmediately) {
        await rulebookService.setVersionLive(newRb.id, currentUser);
        showToast(`Saved and published ${editorVersion} as LIVE!`, 'success');
      } else {
        showToast(`Saved version ${editorVersion} as draft`, 'success');
      }

      // Increment version suggestion for next iteration
      setEditorVersion(`v${(parseFloat(editorVersion.replace('v', '')) + 0.1).toFixed(1)}`);
      setActiveTab('VERSIONS');
    } catch (err: any) {
      showToast(err.message || 'Failed to save rulebook version', 'error');
    }
  };

  // Start Section Edit
  const handleOpenEditSection = (index: number) => {
    const sec = editableSections[index];
    setEditingIndex(index);
    setEditSecName(sec.sectionName);
    setEditClause(sec.clauseNumber);
    setEditPage(sec.pageNumber);
    setEditContent(sec.content);
    setEditTags(sec.tags.join(', '));
  };

  // Save Section Edit
  const handleSaveSectionEdit = () => {
    if (editingIndex === null) return;
    const updated = [...editableSections];
    updated[editingIndex] = {
      rulebookId: 'draft',
      sectionName: editSecName.trim(),
      clauseNumber: editClause.trim(),
      pageNumber: Number(editPage),
      content: editContent.trim(),
      tags: editTags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean),
    };
    setEditableSections(updated);
    setEditingIndex(null);
    showToast('Clause updated in draft editor', 'success');
  };

  // Delete section
  const handleDeleteSection = (index: number) => {
    setEditableSections((prev) => prev.filter((_, i) => i !== index));
  };

  // Draft clause from unanswered question
  const handleDraftFromUnanswered = (q: string) => {
    setActiveTab('EDITOR');
    setEditableSections((prev) => [
      ...prev,
      {
        rulebookId: 'draft',
        sectionName: 'General Student Regulations',
        clauseNumber: `Clause ${prev.length + 1}.1`,
        pageNumber: 30,
        content: `Regarding: "${q}" - [Specify official college policy here].`,
        tags: q.toLowerCase().split(/\s+/).filter((w) => w.length > 3),
      },
    ]);
    showToast('New draft clause added from unanswered student question', 'info');
  };

  return (
    <div className="app-stack min-w-0">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-rose-900 via-pink-900 to-slate-900 rounded-2xl sm:rounded-3xl adaptive-hero text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-rose-500/20 text-rose-200 text-[11px] sm:text-xs font-semibold backdrop-blur-md">
            <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-300 shrink-0" />
            <span>Official Regulatory Engine & AI Knowledge Base</span>
          </div>
          <h2 className="text-lg sm:text-2xl font-black tracking-tight">
            Manage College Rulebook & Chatbot Versions
          </h2>
          <p className="text-rose-100/90 text-xs sm:text-sm leading-relaxed">
            Upload text, split regulations into clause cards, preview answers side-by-side with Gemini AI, and publish live with full version rollback capabilities.
          </p>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white p-2 sm:p-2.5 rounded-2xl border border-slate-200/80 shadow-sm min-w-0 max-w-full">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
          <button
            onClick={() => setActiveTab('VERSIONS')}
            className={`min-h-[40px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'VERSIONS'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>Versions & Rollback</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                activeTab === 'VERSIONS' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {rulebooks.length}
            </span>
          </button>

          <button
            onClick={handleOpenEditor}
            className={`min-h-[40px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'EDITOR'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Edit3 className="w-4 h-4 shrink-0" />
            <span>Editor & Preview</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                activeTab === 'EDITOR' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {editableSections.length} clauses
            </span>
          </button>

          <button
            onClick={() => setActiveTab('UNANSWERED')}
            className={`min-h-[40px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'UNANSWERED'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <HelpCircle className="w-4 h-4 shrink-0" />
            <span>Unanswered Log</span>
            {unansweredLogs.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-100 text-rose-800 font-bold">
                {unansweredLogs.length}
              </span>
            )}
          </button>
        </div>

        {liveRulebook && (
          <div className="text-xs text-slate-500 flex items-center gap-1.5 px-1 sm:px-0 shrink-0">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span>Active Live Version:</span>
            <span className="font-extrabold text-slate-800">{liveRulebook.version}</span>
          </div>
        )}
      </div>

      {/* ================= TAB 1: VERSIONS & ROLLBACK ================= */}
      {activeTab === 'VERSIONS' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {rulebooks.map((rb) => {
              const secCount = allSections.filter((s) => s.rulebookId === rb.id).length;
              return (
                <div
                  key={rb.id}
                  className={`bg-white rounded-2xl border adaptive-card shadow-sm space-y-3 sm:space-y-4 transition-all min-w-0 ${
                    rb.isLive
                      ? 'border-emerald-300 ring-2 ring-emerald-500/20 bg-emerald-50/10'
                      : 'border-slate-200/80'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-lg font-black text-slate-900">{rb.version}</span>
                      {rb.isLive ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          LIVE EDITION
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
                          Archived Draft
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 font-medium">
                      {secCount} indexed clauses
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-800">{rb.title}</h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Uploaded by: <span className="font-semibold text-slate-700">{rb.uploadedBy}</span> •{' '}
                      {new Date(rb.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <button
                      onClick={() =>
                        setSelectedVersionId(selectedVersionId === rb.id ? null : rb.id)
                      }
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {selectedVersionId === rb.id ? 'Hide Clauses' : 'Inspect Clauses'}
                    </button>

                    <div className="flex items-center gap-2">
                      {!rb.isLive && (
                        <>
                          <button
                            onClick={() => handleMakeLive(rb.id)}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Make Live
                          </button>
                          <button
                            onClick={() => handleRollback(rb.id)}
                            className="px-3 py-1.5 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Rollback
                          </button>
                        </>
                      )}

                      {rb.isLive && (
                        <span className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Currently in Use
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Expanded Clauses for this Version */}
                  {selectedVersionId === rb.id && (
                    <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80 space-y-2 mt-2">
                      <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                        Clauses in {rb.version}:
                      </p>
                      <div className="max-h-48 overflow-y-auto space-y-2 text-xs">
                        {allSections
                          .filter((s) => s.rulebookId === rb.id)
                          .map((sec) => (
                            <div
                              key={sec.id}
                              className="bg-white p-2.5 rounded-lg border border-slate-200/70 space-y-1"
                            >
                              <div className="flex items-center justify-between font-bold text-slate-800">
                                <span>
                                  {sec.clauseNumber}: {sec.sectionName}
                                </span>
                                <span className="text-slate-400 font-mono text-[10px]">
                                  p.{sec.pageNumber}
                                </span>
                              </div>
                              <p className="text-slate-600 text-[11px] line-clamp-2 leading-relaxed">
                                {sec.content}
                              </p>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB 2: EDITOR & SIDE-BY-SIDE PREVIEW ================= */}
      {activeTab === 'EDITOR' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column (7 cols): Draft Editor & Clause List */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 adaptive-card shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-rose-600" />
                  <span>Rulebook Draft Configuration</span>
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleSaveVersion(false)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer flex items-center gap-1"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Draft</span>
                  </button>
                  <button
                    onClick={() => handleSaveVersion(true)}
                    className="min-h-[40px] px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-500/20 cursor-pointer flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Publish as LIVE</span>
                  </button>
                </div>
              </div>

              {/* Version & Title fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Rulebook Title
                  </label>
                  <input
                    type="text"
                    value={editorTitle}
                    onChange={(e) => setEditorTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 text-slate-900 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Version Code
                  </label>
                  <input
                    type="text"
                    value={editorVersion}
                    onChange={(e) => setEditorVersion(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono font-bold text-rose-600"
                  />
                </div>
              </div>

              {/* Raw Text Import Expander */}
              <div className="border border-dashed border-slate-200 rounded-2xl p-3.5 bg-slate-50/60 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-blue-600" />
                    Quick Text / Markdown Extractor
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Auto-splits on "Section X:" or "Clause X.Y:"
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={rawTextImport}
                  onChange={(e) => setRawTextImport(e.target.value)}
                  placeholder="Paste raw rulebook paragraphs here to parse and append..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                />
                <div className="flex justify-end">
                  <button
                    onClick={handleParseRawText}
                    className="px-3 py-1 rounded-lg bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 cursor-pointer"
                  >
                    Extract & Append Clauses
                  </button>
                </div>
              </div>

              {/* Clause List Header */}
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Configured Clauses ({editableSections.length})
                </p>
                <button
                  onClick={() => {
                    setEditableSections((prev) => [
                      ...prev,
                      {
                        rulebookId: 'draft',
                        sectionName: 'New Section',
                        clauseNumber: `Clause ${prev.length + 1}.1`,
                        pageNumber: prev.length + 1,
                        content: 'Enter clause text description here...',
                        tags: ['general'],
                      },
                    ]);
                  }}
                  className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Blank Clause
                </button>
              </div>

              {/* Clause Cards List */}
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {editableSections.map((sec, idx) => (
                  <div
                    key={idx}
                    className="bg-slate-50/80 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs relative group hover:border-slate-300 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 text-[11px]">
                          {sec.clauseNumber}
                        </span>
                        <span className="font-bold text-slate-800">{sec.sectionName}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-slate-400 font-mono text-[11px]">
                          Page {sec.pageNumber}
                        </span>
                        <button
                          onClick={() => handleOpenEditSection(idx)}
                          className="p-1 rounded text-slate-500 hover:text-rose-600 cursor-pointer"
                          title="Edit clause"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteSection(idx)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Delete clause"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-slate-600 leading-relaxed">{sec.content}</p>

                    <div className="flex flex-wrap gap-1 pt-1">
                      {sec.tags.map((t, ti) => (
                        <span
                          key={ti}
                          className="px-1.5 py-0.2 rounded bg-white text-slate-500 text-[10px] border border-slate-200"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column (5 cols): Live Chatbot Preview Box */}
          <div className="lg:col-span-5 space-y-3">
            <div className="bg-slate-900 text-white p-3 rounded-2xl flex items-center justify-between text-xs">
              <span className="font-bold flex items-center gap-1.5">
                <Bot className="w-4 h-4 text-emerald-400" />
                Live Side-by-Side Test Bot Preview
              </span>
              <span className="text-[10px] text-slate-400">Grounded Testing Mode</span>
            </div>

            <RulebookChatbot compactMode={true} roleTheme="rose" />
          </div>
        </div>
      )}

      {/* ================= TAB 3: UNANSWERED QUESTIONS AUDIT ================= */}
      {activeTab === 'UNANSWERED' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 adaptive-card shadow-sm space-y-4">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-rose-600" />
              Unanswered Student & Faculty Queries
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Identifies gaps in your college rulebook. Questions logged anonymously where no matching regulation existed.
            </p>
          </div>

          {unansweredLogs.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-slate-700">Zero Unanswered Questions!</p>
              <p className="text-xs text-slate-400">
                All questions asked so far were successfully grounded in the current live regulations.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {unansweredLogs.map((log) => (
                <div
                  key={log.id}
                  className="bg-slate-50 rounded-2xl border border-slate-200/80 p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800 text-sm">"{log.question}"</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-100 text-rose-800 font-mono font-bold uppercase">
                        {log.language}
                      </span>
                    </div>
                    <p className="text-slate-400 text-[11px]">
                      Asked on: {new Date(log.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>

                  <button
                    onClick={() => handleDraftFromUnanswered(log.question)}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Draft New Clause from Question
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================= MODAL: EDIT SECTION ================= */}
      {editingIndex !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center adaptive-modal-overlay">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 max-w-lg w-full adaptive-modal-panel shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-slate-900">
              Edit Clause: {editClause}
            </h3>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Section Name
                  </label>
                  <input
                    type="text"
                    value={editSecName}
                    onChange={(e) => setEditSecName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Clause Number
                  </label>
                  <input
                    type="text"
                    value={editClause}
                    onChange={(e) => setEditClause(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Page Number in PDF
                </label>
                <input
                  type="number"
                  value={editPage}
                  onChange={(e) => setEditPage(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Clause Content Description
                </label>
                <textarea
                  rows={4}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Indexed Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={editTags}
                  onChange={(e) => setEditTags(e.target.value)}
                  placeholder="attendance, exam, fine, hostel"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingIndex(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveSectionEdit}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-500/20 cursor-pointer"
              >
                Update Clause
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
