import React, { useState, useEffect } from 'react';
import {
  Wrench,
  Clock,
  CheckCircle2,
  Upload,
  X,
  MessageSquare,
  Play,
  Image as ImageIcon,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { complaintService } from '../../services/complaintService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { Complaint, ComplaintUpdate } from '../../types';

export const StaffComplaintsManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [updates, setUpdates] = useState<ComplaintUpdate[]>([]);

  // Update modal state
  const [activeComplaint, setActiveComplaint] = useState<Complaint | null>(null);
  const [modalMode, setModalMode] = useState<'PROGRESS' | 'RESOLVE'>('PROGRESS');
  const [updateText, setUpdateText] = useState('');
  const [proofPhotoUrls, setProofPhotoUrls] = useState<string[]>([]);
  const [inputUrl, setInputUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const unsubComplaints = dbService.onCollectionSnapshot('complaints', (docs) => {
      setComplaints(docs as Complaint[]);
    });

    const unsubUpdates = dbService.onCollectionSnapshot('complaint_updates', (docs) => {
      setUpdates(docs as ComplaintUpdate[]);
    });

    return () => {
      unsubComplaints();
      unsubUpdates();
    };
  }, []);

  // Filter complaints assigned to current staff / faculty member
  const myAssignedComplaints = complaints
    .filter((c) => c.assignedToUserId === currentUser?.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Handle start work (ASSIGNED -> IN_PROGRESS)
  const handleStartWork = async (complaintId: string) => {
    if (!currentUser) return;
    try {
      await complaintService.updateStatus(
        complaintId,
        'IN_PROGRESS',
        currentUser,
        'Staff acknowledged complaint and initiated on-site inspection/work.'
      );
      showToast('Status updated to In Progress', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update status', 'error');
    }
  };

  const handleOpenModal = (complaint: Complaint, mode: 'PROGRESS' | 'RESOLVE') => {
    setActiveComplaint(complaint);
    setModalMode(mode);
    setUpdateText('');
    setProofPhotoUrls([]);
    setInputUrl('');
  };

  const handleAddSamplePhoto = (sampleUrl: string) => {
    if (proofPhotoUrls.length >= 3) {
      showToast('Maximum 3 photos allowed', 'error');
      return;
    }
    setProofPhotoUrls((prev) => [...prev, sampleUrl]);
  };

  const handleAddCustomUrl = () => {
    if (!inputUrl.trim()) return;
    if (proofPhotoUrls.length >= 3) {
      showToast('Maximum 3 photos allowed', 'error');
      return;
    }
    setProofPhotoUrls((prev) => [...prev, inputUrl.trim()]);
    setInputUrl('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (proofPhotoUrls.length >= 3) {
      showToast('Maximum 3 photos allowed', 'error');
      return;
    }

    const file = files[0];
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProofPhotoUrls((prev) => [...prev, reader.result as string]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activeComplaint) return;

    if (!updateText.trim()) {
      showToast('Please describe the work performed', 'error');
      return;
    }

    if (modalMode === 'RESOLVE' && proofPhotoUrls.length === 0) {
      showToast('Please upload or attach at least 1 photo proof of completion', 'warning');
      // Still proceed if needed, but alert user
    }

    setIsSubmitting(true);
    try {
      if (modalMode === 'RESOLVE') {
        // Add update with proof & transition to RESOLVED
        await complaintService.addUpdate(
          activeComplaint.id,
          currentUser,
          updateText.trim(),
          proofPhotoUrls,
          'RESOLVED',
          activeComplaint.status
        );
        await dbService.updateDocument('complaints', activeComplaint.id, {
          status: 'RESOLVED',
          updatedAt: new Date().toISOString(),
        });
        showToast('Complaint marked as RESOLVED with proof photo!', 'success');
      } else {
        // Just progress update
        await complaintService.addUpdate(
          activeComplaint.id,
          currentUser,
          updateText.trim(),
          proofPhotoUrls,
          undefined,
          activeComplaint.status
        );
        showToast('Progress update posted to complaint log', 'success');
      }
      setActiveComplaint(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to submit update', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-800 via-orange-800 to-slate-900 rounded-3xl p-6 sm:p-7 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-200 text-xs font-semibold backdrop-blur-md">
            <Wrench className="w-4 h-4 text-amber-300" />
            Campus Field Operations Desk
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            Assigned Facility & Grievance Work Orders
          </h2>
          <p className="text-amber-100/90 text-xs sm:text-sm leading-relaxed">
            All complaints are assigned with protected student pseudonyms.
            Acknowledge tickets, log real-time maintenance updates, and attach completion proof photos to resolve issues.
          </p>
        </div>
      </div>

      {/* Assigned Complaints List */}
      {myAssignedComplaints.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800">No active work orders assigned</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            You currently have no pending grievance assignments. New work orders from Administration will appear here in real-time.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {myAssignedComplaints.map((c) => {
            const complaintUpdates = updates
              .filter((u) => u.complaintId === c.id)
              .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

            return (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4"
              >
                {/* Header row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                      Alias: {c.alias}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      Category: <span className="font-bold text-slate-700">{c.category}</span>
                    </span>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      c.status === 'RESOLVED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : c.status === 'IN_PROGRESS'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>

                {/* Body */}
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">{c.subject}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                    {c.description}
                  </p>
                  {c.targetEntityName && (
                    <p className="text-[11px] text-slate-500 mt-2 font-medium">
                      Location / Target: <span className="font-bold text-slate-700">{c.targetEntityName}</span>
                    </p>
                  )}
                </div>

                {/* Original Photos */}
                {c.photoUrls && c.photoUrls.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Student Reported Photo:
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
                          <img src={url} alt="Reported issue" className="w-full h-full object-cover" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Resolution Updates Log */}
                {complaintUpdates.length > 0 && (
                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/70 space-y-2 text-xs">
                    <p className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                      Work Log & Progress History:
                    </p>
                    <div className="space-y-2 pl-2 border-l-2 border-amber-300">
                      {complaintUpdates.map((u) => (
                        <div key={u.id} className="space-y-0.5">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="font-bold text-slate-800">
                              {u.authorRole === 'ADMIN' ? 'Administration' : 'Staff Update'}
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
                              <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded">
                                {u.newStatus}
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600">{u.updateText}</p>
                          {u.proofPhotoUrls && u.proofPhotoUrls.length > 0 && (
                            <div className="flex gap-2 pt-1">
                              {u.proofPhotoUrls.map((p, pi) => (
                                <a
                                  key={pi}
                                  href={p}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="w-14 h-14 rounded-lg overflow-hidden border border-slate-200 block"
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

                {/* Staff Actions Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <span className="text-[11px] text-slate-400">
                    Identity Vault: Real student ID hidden by server rule
                  </span>

                  <div className="flex items-center gap-2">
                    {c.status === 'ASSIGNED' && (
                      <button
                        onClick={() => handleStartWork(c.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Start Work (In Progress)
                      </button>
                    )}

                    {c.status === 'IN_PROGRESS' && (
                      <>
                        <button
                          onClick={() => handleOpenModal(c, 'PROGRESS')}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer flex items-center gap-1"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                          Post Progress Note
                        </button>
                        <button
                          onClick={() => handleOpenModal(c, 'RESOLVE')}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Upload Proof & Resolve
                        </button>
                      </>
                    )}

                    {c.status === 'RESOLVED' && (
                      <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Resolved (Awaiting Student Confirmation)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= MODAL: UPDATE / RESOLVE ================= */}
      {activeComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    modalMode === 'RESOLVE'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-700'
                  }`}
                >
                  {modalMode === 'RESOLVE' ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : (
                    <Clock className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {modalMode === 'RESOLVE'
                      ? 'Complete & Resolve Work Order'
                      : 'Post Operational Progress Note'}
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    Alias: {activeComplaint.alias}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveComplaint(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {modalMode === 'RESOLVE'
                    ? 'Resolution Notes / Actions Taken'
                    : 'Current Progress Update'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={updateText}
                  onChange={(e) => setUpdateText(e.target.value)}
                  placeholder={
                    modalMode === 'RESOLVE'
                      ? 'e.g. Replaced leaking drain pipe and cleaned filter on Split AC unit. Tested cooling and zero leaks.'
                      : 'e.g. Electrician on-site inspecting circuit breaker panel in Room 302.'
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-slate-900"
                  required
                />
              </div>

              {/* Photo Proof Section */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-slate-500" />
                  {modalMode === 'RESOLVE'
                    ? 'Completion Photo Proof (Recommended)'
                    : 'Attach Reference Photo (Optional)'}{' '}
                  <span className="text-slate-400 font-normal">({proofPhotoUrls.length}/3)</span>
                </label>

                {proofPhotoUrls.length > 0 && (
                  <div className="flex gap-2">
                    {proofPhotoUrls.map((url, i) => (
                      <div
                        key={i}
                        className="relative w-20 h-20 rounded-xl overflow-hidden border border-slate-200 group"
                      >
                        <img src={url} alt="Proof" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setProofPhotoUrls((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="absolute top-1 right-1 p-0.5 bg-black/70 hover:bg-rose-600 text-white rounded-full transition-colors cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {proofPhotoUrls.length < 3 && (
                  <div className="border border-dashed border-slate-200 rounded-xl p-3 bg-slate-50/50 space-y-2">
                    <div className="flex items-center gap-2">
                      <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50">
                        <Upload className="w-3.5 h-3.5 text-amber-600" />
                        Upload Local Photo
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                      <input
                        type="url"
                        value={inputUrl}
                        onChange={(e) => setInputUrl(e.target.value)}
                        placeholder="Or Image URL..."
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomUrl}
                        className="px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold"
                      >
                        Add
                      </button>
                    </div>

                    {/* Quick Demo Proof Preset */}
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 font-medium">Quick preset:</span>
                      <button
                        type="button"
                        onClick={() =>
                          handleAddSamplePhoto(
                            'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=60'
                          )
                        }
                        className="text-[11px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 hover:text-amber-700"
                      >
                        Sample Completion Photo
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveComplaint(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`px-5 py-2 rounded-xl text-white text-xs font-bold shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                    modalMode === 'RESOLVE'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                      : 'bg-amber-600 hover:bg-amber-700 shadow-amber-500/20'
                  }`}
                >
                  {isSubmitting
                    ? 'Submitting...'
                    : modalMode === 'RESOLVE'
                    ? 'Confirm Resolution'
                    : 'Post Progress Note'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
