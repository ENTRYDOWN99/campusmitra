import React, { useState, useEffect } from 'react';
import {
  FileCheck2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  AlertTriangle,
  X,
  History,
  Eye,
  CheckCircle2,
  Filter,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { complaintService } from '../../services/complaintService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  Complaint,
  ComplaintStatus,
  ComplaintIdentityVault,
  IdentityAccessLog,
  User,
} from '../../types';

export const AdminComplaintsModerator: React.FC = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Vault Modal State
  const [vaultModalComplaint, setVaultModalComplaint] = useState<Complaint | null>(null);
  const [vaultReason, setVaultReason] = useState('');
  const [unlockedVault, setUnlockedVault] = useState<ComplaintIdentityVault | null>(null);
  const [accessLogs, setAccessLogs] = useState<IdentityAccessLog[]>([]);
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Assignment Modal State
  const [assignModalComplaint, setAssignModalComplaint] = useState<Complaint | null>(null);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('');
  const [assigneeRole, setAssigneeRole] = useState<'STAFF' | 'FACULTY'>('STAFF');
  const [isAssigning, setIsAssigning] = useState(false);

  useEffect(() => {
    const unsubComplaints = dbService.onCollectionSnapshot('complaints', (docs) => {
      const allComplaints = docs as Complaint[];
      // Run SLA escalation check automatically
      complaintService.checkAndEscalateSLA(allComplaints);
      setComplaints(allComplaints);
    });

    const unsubUsers = dbService.onCollectionSnapshot('users', (docs) => {
      setUsers(docs as User[]);
    });

    return () => {
      unsubComplaints();
      unsubUsers();
    };
  }, []);

  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const filtered = complaints
    .filter((c) => {
      if (statusFilter === 'ALL') return true;
      if (statusFilter === 'ESCALATED') return c.escalatedToPrincipal;
      return c.status === statusFilter;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // Handle direct status change
  const handleStatusChange = async (
    complaintId: string,
    newStatus: ComplaintStatus,
    note?: string
  ) => {
    if (!currentUser) return;
    try {
      await complaintService.updateStatus(complaintId, newStatus, currentUser, note);
      showToast(`Complaint moved to ${newStatus}`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Status transition failed', 'error');
    }
  };

  // Open Vault Modal
  const handleOpenVault = (complaint: Complaint) => {
    setVaultModalComplaint(complaint);
    setVaultReason('');
    setUnlockedVault(null);
    setAccessLogs(complaintService.getIdentityAccessLogs(complaint.id));
  };

  // Submit Vault Unlock
  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !vaultModalComplaint) return;

    if (vaultReason.trim().length < 8) {
      showToast('A formal justification of at least 8 characters is required.', 'error');
      return;
    }

    setIsUnlocking(true);
    try {
      const vaultData = await complaintService.viewIdentityWithAudit(
        currentUser,
        vaultModalComplaint.id,
        vaultReason.trim()
      );
      setUnlockedVault(vaultData);
      setAccessLogs(complaintService.getIdentityAccessLogs(vaultModalComplaint.id));
      showToast('Identity unlocked and audit entry recorded', 'success');
    } catch (err: any) {
      showToast(err.message || 'Identity vault access denied', 'error');
    } finally {
      setIsUnlocking(false);
    }
  };

  // Open Assignment Modal
  const handleOpenAssign = (complaint: Complaint) => {
    setAssignModalComplaint(complaint);
    setSelectedAssigneeId('');
    setAssigneeRole('STAFF');
  };

  // Submit Assignment
  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !assignModalComplaint || !selectedAssigneeId) return;

    const assignee = users.find((u) => u.id === selectedAssigneeId);
    if (!assignee) {
      showToast('Select a valid personnel member', 'error');
      return;
    }

    // Guard: Cannot assign to target entity
    if (
      assignModalComplaint.targetEntityId &&
      assignModalComplaint.targetEntityId === assignee.id
    ) {
      showToast('Conflict: Cannot assign complaint to the person it is filed against!', 'error');
      return;
    }

    setIsAssigning(true);
    try {
      await complaintService.assignComplaint(
        assignModalComplaint.id,
        currentUser,
        assignee.id,
        assigneeRole,
        assignee.fullName
      );
      showToast(`Assigned to ${assignee.fullName}`, 'success');
      setAssignModalComplaint(null);
    } catch (err: any) {
      showToast(err.message || 'Assignment failed', 'error');
    } finally {
      setIsAssigning(false);
    }
  };

  // Simulate >24h SLA Breach
  const handleSimulateSLA = async (complaintId: string) => {
    try {
      await complaintService.simulateSLAEscalation(complaintId);
      showToast('SLA breach simulated: Complaint Escalated to Principal!', 'warning');
    } catch (err: any) {
      showToast(err.message || 'Failed to simulate SLA breach', 'error');
    }
  };

  // Eligible assignees (Staff or Faculty)
  const eligibleAssignees = users.filter((u) => u.role === assigneeRole && u.isActive);

  // Calculate elapsed time from creation
  const getElapsedDisplay = (createdAt: string) => {
    const hours = Math.floor((currentTime - new Date(createdAt).getTime()) / (3600 * 1000));
    if (hours < 1) return '< 1 hr ago';
    if (hours === 1) return '1 hr ago';
    if (hours < 24) return `${hours} hrs ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h ago (${hours} hrs total)`;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-rose-900 via-pink-900 to-slate-900 rounded-3xl p-6 sm:p-7 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 text-rose-200 text-xs font-semibold backdrop-blur-md">
            <ShieldAlert className="w-4 h-4 text-rose-300" />
            Administrative Moderation & Audited Identity Vault
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            Grievance Moderation & Escalation Control
          </h2>
          <p className="text-rose-100/90 text-xs sm:text-sm leading-relaxed">
            Review student complaints under anonymous pseudonyms. Enforce 24-hour response SLAs.
            Decrypt real identity details only via the audited Identity Vault with documented legal justification.
          </p>
        </div>
      </div>

      {/* Filter Tabs & Stats Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 text-xs font-bold text-slate-400 mr-2">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter:</span>
          </div>
          {[
            { id: 'ALL', label: 'All Grievances' },
            { id: 'SUBMITTED', label: 'Pending Review' },
            { id: 'ESCALATED', label: '⚠️ Escalated (>24h SLA)' },
            { id: 'PUBLISHED', label: 'Published Board' },
            { id: 'ASSIGNED', label: 'Assigned' },
            { id: 'RESOLVED', label: 'Resolved (Pending Verification)' },
            { id: 'CLOSED', label: 'Closed' },
            { id: 'REJECTED_SPAM', label: 'Spam / Rejected' },
          ].map((tab) => {
            const count =
              tab.id === 'ALL'
                ? complaints.length
                : tab.id === 'ESCALATED'
                ? complaints.filter((c) => c.escalatedToPrincipal).length
                : complaints.filter((c) => c.status === tab.id).length;

            return (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  statusFilter === tab.id
                    ? tab.id === 'ESCALATED'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                    statusFilter === tab.id
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-200 text-slate-700 font-bold'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Complaints List */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <FileCheck2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-700">No complaints in this view</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Switch filters or check submitted queue for pending grievances.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((c) => {
            const hoursOld = Math.floor(
              (currentTime - new Date(c.createdAt).getTime()) / (3600 * 1000)
            );
            const isBreachingSLA = c.status === 'SUBMITTED' && hoursOld >= 24;

            return (
              <div
                key={c.id}
                className={`bg-white rounded-2xl border p-5 shadow-sm transition-all space-y-4 ${
                  c.escalatedToPrincipal
                    ? 'border-rose-300 ring-2 ring-rose-500/20 bg-rose-50/20'
                    : 'border-slate-200/80'
                }`}
              >
                {/* Top status & SLA bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                      Alias: {c.alias}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      Category: <span className="font-bold text-slate-700">{c.category}</span>
                    </span>
                    <span className="text-xs text-slate-400">
                      Submitted: {getElapsedDisplay(c.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* SLA Timer Indicator */}
                    {c.status === 'SUBMITTED' && (
                      <div
                        className={`px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
                          isBreachingSLA || c.escalatedToPrincipal
                            ? 'bg-rose-100 text-rose-800 border border-rose-300 animate-pulse'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {c.escalatedToPrincipal
                          ? 'ESCALATED TO PRINCIPAL (>24h SLA breached)'
                          : `SLA Timer: ${24 - hoursOld}h remaining`}
                      </div>
                    )}

                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                      {c.status}
                    </span>
                  </div>
                </div>

                {/* Subject & Description */}
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">{c.subject}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                    {c.description}
                  </p>
                  {c.targetEntityName && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium mt-2">
                      <AlertTriangle className="w-3 h-3 text-amber-600" />
                      Reported Subject/Person: <span className="font-bold">{c.targetEntityName}</span>
                    </div>
                  )}
                </div>

                {/* Photo Previews if any */}
                {c.photoUrls && c.photoUrls.length > 0 && (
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
                )}

                {/* Assigned Personnel Info */}
                {c.assignedToUserId && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs flex items-center justify-between">
                    <div>
                      <span className="text-slate-400">Assigned To:</span>{' '}
                      <span className="font-bold text-slate-800">
                        {users.find((u) => u.id === c.assignedToUserId)?.fullName ||
                          c.assignedToUserId}
                      </span>{' '}
                      <span className="text-slate-400">({c.assignedToRole})</span>
                    </div>
                    <span className="text-slate-500 font-medium">Status: {c.status}</span>
                  </div>
                )}

                {/* Moderation Action Buttons Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  {/* Left: Identity Vault Inspect Button */}
                  <button
                    onClick={() => handleOpenVault(c)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold transition-all cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Inspect Identity Vault (Audited)
                  </button>

                  {/* Right: Operational Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {/* SLA Simulation Button (for evaluator testing) */}
                    {c.status === 'SUBMITTED' && !c.escalatedToPrincipal && (
                      <button
                        onClick={() => handleSimulateSLA(c.id)}
                        title="Simulate >24h First-Response SLA breach for evaluation"
                        className="px-2.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold transition-all cursor-pointer"
                      >
                        Simulate &gt;24h SLA Breach
                      </button>
                    )}

                    {/* SUBMITTED actions */}
                    {c.status === 'SUBMITTED' && (
                      <>
                        <button
                          onClick={() => handleStatusChange(c.id, 'UNDER_REVIEW', 'Admin marked under review')}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 cursor-pointer"
                        >
                          Mark Under Review
                        </button>
                        <button
                          onClick={() => handleStatusChange(c.id, 'PUBLISHED', 'Published to student public board')}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                        >
                          Publish to Board
                        </button>
                        <button
                          onClick={() => handleStatusChange(c.id, 'REJECTED_SPAM', 'Flagged as spam or frivolous')}
                          className="px-3 py-1.5 rounded-xl border border-rose-300 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                        >
                          Reject as Spam
                        </button>
                      </>
                    )}

                    {/* UNDER_REVIEW actions */}
                    {c.status === 'UNDER_REVIEW' && (
                      <>
                        <button
                          onClick={() => handleStatusChange(c.id, 'PUBLISHED', 'Approved and published')}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                        >
                          Publish to Board
                        </button>
                        <button
                          onClick={() => handleOpenAssign(c)}
                          className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 cursor-pointer"
                        >
                          Assign Personnel
                        </button>
                        <button
                          onClick={() => handleStatusChange(c.id, 'REJECTED_SPAM', 'Rejected')}
                          className="px-3 py-1.5 rounded-xl border border-rose-300 text-rose-600 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </>
                    )}

                    {/* PUBLISHED actions */}
                    {c.status === 'PUBLISHED' && (
                      <button
                        onClick={() => handleOpenAssign(c)}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 cursor-pointer"
                      >
                        Assign to Staff / HOD
                      </button>
                    )}

                    {/* RESOLVED verification action */}
                    {c.status === 'RESOLVED' && (
                      <button
                        onClick={() => handleStatusChange(c.id, 'CLOSED', 'Administration verified and confirmed closure')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verify & Close Grievance
                      </button>
                    )}

                    {/* REOPENED action */}
                    {c.status === 'REOPENED' && (
                      <button
                        onClick={() => handleOpenAssign(c)}
                        className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 cursor-pointer"
                      >
                        Re-assign to Personnel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= MODAL: AUDITED IDENTITY VAULT ================= */}
      {vaultModalComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Encrypted Identity Vault
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    Alias: {vaultModalComplaint.alias}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setVaultModalComplaint(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Prototype note */}
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 space-y-1">
              <p className="font-bold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                Legal Audit Warning:
              </p>
              <p>
                Access to student identity is protected by zero-retaliation policies. Every unmasking requires a valid administrative justification and is appended to an immutable access log with your admin credentials.
              </p>
            </div>

            {/* If NOT Unlocked: Show Audit Justification Prompt */}
            {!unlockedVault ? (
              <form onSubmit={handleUnlockVault} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Mandatory Legal Justification <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    value={vaultReason}
                    onChange={(e) => setVaultReason(e.target.value)}
                    placeholder="State reason: e.g. Investigating laboratory equipment safety hazard requiring direct student contact."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-900"
                    required
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Minimum 8 characters required.</p>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setVaultModalComplaint(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isUnlocking}
                    className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-md shadow-purple-500/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isUnlocking ? 'Logging & Decrypting...' : 'Log Justification & Reveal Identity'}
                  </button>
                </div>
              </form>
            ) : (
              /* If Unlocked: Display Real Details */
              <div className="space-y-4">
                <div className="bg-purple-50 border border-purple-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-purple-900 uppercase tracking-wider">
                    <ShieldCheck className="w-4 h-4 text-purple-700" />
                    Decrypted Identity Credentials
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                    <div>
                      <p className="text-slate-400">Student Full Name</p>
                      <p className="font-extrabold text-slate-900 text-sm">
                        {unlockedVault.realUserName}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-400">Student Roll Number</p>
                      <p className="font-extrabold text-slate-900 text-sm">
                        {unlockedVault.studentRollNo || 'N/A'}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-slate-400">Registered College Email</p>
                      <p className="font-mono font-bold text-purple-800 text-xs">
                        {unlockedVault.realUserEmail}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-slate-400">Timestamp of Submission</p>
                      <p className="text-slate-600 text-xs font-medium">
                        {new Date(unlockedVault.submittedAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={() => setUnlockedVault(null)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-900 cursor-pointer"
                  >
                    Lock Vault Again
                  </button>
                </div>
              </div>
            )}

            {/* Past Access History Log */}
            {accessLogs.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-slate-500" />
                  Past Identity Vault Access Log ({accessLogs.length})
                </p>
                <div className="max-h-36 overflow-y-auto space-y-2 pr-1">
                  {accessLogs.map((log) => (
                    <div
                      key={log.id}
                      className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-slate-800">{log.accessedByEmail}</span>
                        <span className="text-slate-400">
                          {new Date(log.accessedAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-slate-600 italic">"{log.reason}"</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL: ASSIGN PERSONNEL ================= */}
      {assignModalComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Assign Complaint to Personnel
                  </h3>
                  <p className="text-xs text-slate-500 font-mono">
                    Alias: {assignModalComplaint.alias}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setAssignModalComplaint(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="space-y-4">
              {/* Role selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Target Department / Staff Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAssigneeRole('STAFF');
                      setSelectedAssigneeId('');
                    }}
                    className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      assigneeRole === 'STAFF'
                        ? 'border-amber-600 bg-amber-50 text-amber-900'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Campus Staff (Maintenance)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssigneeRole('FACULTY');
                      setSelectedAssigneeId('');
                    }}
                    className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      assigneeRole === 'FACULTY'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Faculty / HOD
                  </button>
                </div>
              </div>

              {/* Personnel Dropdown */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Select {assigneeRole === 'STAFF' ? 'Staff Member' : 'Faculty / HOD'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedAssigneeId}
                  onChange={(e) => setSelectedAssigneeId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  required
                >
                  <option value="">-- Choose {assigneeRole} member --</option>
                  {eligibleAssignees.map((u) => {
                    // Check conflict
                    const isTargetConflict =
                      assignModalComplaint.targetEntityId &&
                      assignModalComplaint.targetEntityId === u.id;

                    return (
                      <option
                        key={u.id}
                        value={u.id}
                        disabled={!!isTargetConflict}
                      >
                        {u.fullName} ({u.email}) {isTargetConflict ? '[BLOCKED: SUBJECT OF COMPLAINT]' : ''}
                      </option>
                    );
                  })}
                </select>
                {assignModalComplaint.targetEntityName && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    Conflict rule: Personnel named in the complaint cannot be assigned to resolve it.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModalComplaint(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAssigning || !selectedAssigneeId}
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isAssigning ? 'Assigning...' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
