import React, { useState, useEffect } from 'react';
import {
  FileWarning,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ShieldCheck,
  MessageSquareQuote,
  Sparkles,
  X,
  UserCheck,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { complaintService } from '../../services/complaintService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PublicComplaintBoard } from '../complaints/PublicComplaintBoard';
import type {
  Complaint,
  ComplaintIdentityVault,
  ComplaintUpdate,
} from '../../types';

export const StudentMyComplaints: React.FC = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [viewTab, setViewTab] = useState<'MY_COMPLAINTS' | 'PUBLIC_BOARD'>('MY_COMPLAINTS');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [myVaultEntries, setMyVaultEntries] = useState<ComplaintIdentityVault[]>([]);
  const [updates, setUpdates] = useState<ComplaintUpdate[]>([]);

  // Reopen Modal State
  const [reopenComplaintId, setReopenComplaintId] = useState<string | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const unsubComplaints = dbService.onCollectionSnapshot('complaints', (docs) => {
      setComplaints(docs as Complaint[]);
    });

    const unsubVault = dbService.onCollectionSnapshot('complaint_identity_vault', (docs) => {
      // In accordance with Firestore security rules, student can only access their own vault docs
      const myEntries = (docs as ComplaintIdentityVault[]).filter(
        (v) => v.realUserId === currentUser?.id
      );
      setMyVaultEntries(myEntries);
    });

    const unsubUpdates = dbService.onCollectionSnapshot('complaint_updates', (docs) => {
      setUpdates(docs as ComplaintUpdate[]);
    });

    return () => {
      unsubComplaints();
      unsubVault();
      unsubUpdates();
    };
  }, [currentUser?.id]);

  // Find all complaints matching student's vault IDs
  const myComplaintIds = new Set(myVaultEntries.map((v) => v.id));
  const myComplaints = complaints
    .filter((c) => myComplaintIds.has(c.id))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Confirm Closure
  const handleConfirmClosure = async (complaintId: string) => {
    if (!currentUser) return;
    try {
      await complaintService.updateStatus(
        complaintId,
        'CLOSED',
        currentUser,
        'Student confirmed issue was satisfactorily resolved on campus.'
      );
      showToast('Grievance marked as CLOSED. Thank you for your feedback!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to close complaint', 'error');
    }
  };

  // Reopen Complaint
  const handleReopenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !reopenComplaintId) return;

    if (!reopenReason.trim() || reopenReason.trim().length < 8) {
      showToast('Please provide a specific reason for reopening (min 8 characters)', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await complaintService.updateStatus(
        reopenComplaintId,
        'REOPENED',
        currentUser,
        `Student reopened complaint: ${reopenReason.trim()}`
      );
      showToast('Grievance reopened and escalated back to administration.', 'warning');
      setReopenComplaintId(null);
      setReopenReason('');
    } catch (err: any) {
      showToast(err.message || 'Failed to reopen complaint', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="app-stack min-w-0">
      {/* Top Navigation Switch between My Grievances and Public Board */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-white p-2 sm:p-2.5 rounded-2xl border border-slate-200/80 shadow-sm min-w-0 max-w-full">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar sm:flex-wrap">
          <button
            onClick={() => setViewTab('MY_COMPLAINTS')}
            className={`min-h-[40px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              viewTab === 'MY_COMPLAINTS'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>My Grievances</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                viewTab === 'MY_COMPLAINTS' ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              {myComplaints.length}
            </span>
          </button>

          <button
            onClick={() => setViewTab('PUBLIC_BOARD')}
            className={`min-h-[40px] px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              viewTab === 'PUBLIC_BOARD'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <MessageSquareQuote className="w-4 h-4 shrink-0" />
            <span>Public Board</span>
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400">
          <Sparkles className="w-3.5 h-3.5 text-blue-500" />
          <span>Real-time onSnapshot updates</span>
        </div>
      </div>

      {/* View 1: My Complaints */}
      {viewTab === 'MY_COMPLAINTS' && (
        <div className="space-y-6">
          {myComplaints.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 mx-auto flex items-center justify-center">
                <FileWarning className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-800">You haven't filed any complaints yet</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Any issues you submit via "Submit Complaint" will be tracked here privately under your assigned anonymous alias.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {myComplaints.map((c) => {
                const complaintUpdates = updates
                  .filter((u) => u.complaintId === c.id)
                  .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

                return (
                  <div
                    key={c.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                          My Alias: {c.alias}
                        </span>
                        <span className="text-xs text-slate-400 font-medium">
                          Category: <span className="font-bold text-slate-700">{c.category}</span>
                        </span>
                        <span className="text-xs text-slate-400">
                          {new Date(c.createdAt).toLocaleDateString('en-IN', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {c.escalatedToPrincipal && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Escalated to Principal
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            c.status === 'RESOLVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : c.status === 'CLOSED'
                              ? 'bg-slate-100 text-slate-800'
                              : c.status === 'REOPENED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                    </div>

                    {/* Content */}
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900">{c.subject}</h3>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                        {c.description}
                      </p>
                      {c.targetEntityName && (
                        <p className="text-[11px] text-slate-400 mt-2">
                          Pertains to: <span className="font-semibold text-slate-700">{c.targetEntityName}</span>
                        </p>
                      )}
                    </div>

                    {/* My Photos */}
                    {c.photoUrls && c.photoUrls.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                          Attached Photos:
                        </p>
                        <div className="flex gap-2">
                          {c.photoUrls.map((url, i) => (
                            <a
                              key={i}
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 block"
                            >
                              <img src={url} alt="Proof" className="w-full h-full object-cover" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Progress / Resolution Log from Faculty & Admin */}
                    {complaintUpdates.length > 0 && (
                      <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 space-y-3 text-xs">
                        <p className="font-bold text-slate-700 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                          Official Resolution & Action Updates:
                        </p>
                        <div className="space-y-3 pl-2 border-l-2 border-blue-300">
                          {complaintUpdates.map((u) => (
                            <div key={u.id} className="space-y-1">
                              <div className="flex items-center gap-2 text-[11px]">
                                <span className="font-bold text-slate-800">
                                  {u.authorRole === 'ADMIN' || u.authorRole === 'SUPER_ADMIN' ? 'College Administration' : 'Assigned Faculty / HOD'}
                                </span>
                                <span className="text-slate-400">
                                  {new Date(u.createdAt).toLocaleDateString('en-IN', {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                                {u.newStatus && (
                                  <span className="font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded text-[10px]">
                                    {u.newStatus}
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-600 leading-relaxed">{u.updateText}</p>
                              {u.proofPhotoUrls && u.proofPhotoUrls.length > 0 && (
                                <div className="flex gap-2 pt-1">
                                  {u.proofPhotoUrls.map((p, pi) => (
                                    <a
                                      key={pi}
                                      href={p}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 block"
                                    >
                                      <img src={p} alt="Proof" className="w-full h-full object-cover" />
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Student Confirmation Bar (When RESOLVED) */}
                    {c.status === 'RESOLVED' && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs text-emerald-900 space-y-0.5">
                          <p className="font-bold flex items-center gap-1.5">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            Grievance Marked Resolved!
                          </p>
                          <p className="text-emerald-700">
                            Please inspect the site. Confirm closure if satisfied, or reopen if the problem persists.
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setReopenComplaintId(c.id)}
                            className="px-3.5 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Reopen Grievance
                          </button>
                          <button
                            onClick={() => handleConfirmClosure(c.id)}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-500/20 transition-all cursor-pointer flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Confirm & Close
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* View 2: Community Public Board */}
      {viewTab === 'PUBLIC_BOARD' && <PublicComplaintBoard roleTheme="blue" />}

      {/* ================= MODAL: REOPEN GRIEVANCE ================= */}
      {reopenComplaintId && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center adaptive-modal-overlay">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 max-w-md w-full adaptive-modal-panel shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Reopen Grievance</h3>
                  <p className="text-xs text-slate-500">Provide reason for reopening</p>
                </div>
              </div>
              <button
                onClick={() => setReopenComplaintId(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReopenSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Why is the issue still unresolved? <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  placeholder="e.g. AC unit started dripping again during the 2 PM lab class."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-rose-500 text-slate-900"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReopenComplaintId(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-500/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Reopening...' : 'Reopen Complaint'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
