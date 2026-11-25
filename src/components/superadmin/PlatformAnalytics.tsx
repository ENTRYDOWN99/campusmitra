import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  FileCheck2,
  FileText,
  Users,
  Clock,
  Bot,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { RoleBadge } from '../common/RoleBadge';
import type {
  User,
  Complaint,
  AuditLog,
  IdentityAccessLog,
  DepartmentNote,
  ChatLog,
  KTStudent,
} from '../../types';

export const PlatformAnalytics: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [identityLogs, setIdentityLogs] = useState<IdentityAccessLog[]>([]);
  const [departmentNotes, setDepartmentNotes] = useState<DepartmentNote[]>([]);
  const [chatLogs, setChatLogs] = useState<ChatLog[]>([]);
  const [ktStudents, setKtStudents] = useState<KTStudent[]>([]);

  useEffect(() => {
    const unsubUsers = dbService.onCollectionSnapshot('users', (docs) => setUsers(docs as User[]));
    const unsubComplaints = dbService.onCollectionSnapshot('complaints', (docs) => setComplaints(docs as Complaint[]));
    const unsubAudit = dbService.onCollectionSnapshot('audit_logs', (docs) => setAuditLogs(docs as AuditLog[]));
    const unsubIdentity = dbService.onCollectionSnapshot('identity_access_log', (docs) => setIdentityLogs(docs as IdentityAccessLog[]));
    const unsubNotes = dbService.onCollectionSnapshot('department_notes', (docs) => setDepartmentNotes(docs as DepartmentNote[]));
    const unsubChat = dbService.onCollectionSnapshot('chat_logs', (docs) => setChatLogs(docs as ChatLog[]));
    const unsubKT = dbService.onCollectionSnapshot('kt_students', (docs) => setKtStudents(docs as KTStudent[]));

    return () => {
      unsubUsers();
      unsubComplaints();
      unsubAudit();
      unsubIdentity();
      unsubNotes();
      unsubChat();
      unsubKT();
    };
  }, []);

  // Compute Platform-wide metrics
  const totalUsers = users.length;
  const userCountsByRole = {
    SUPER_ADMIN: users.filter((u) => u.role === 'SUPER_ADMIN').length,
    ADMIN: users.filter((u) => u.role === 'ADMIN').length,
    FACULTY: users.filter((u) => u.role === 'FACULTY').length,
    STUDENT: users.filter((u) => u.role === 'STUDENT').length,
  };

  const totalComplaints = complaints.length;
  const resolvedOrClosedComplaints = complaints.filter(
    (c) => c.status === 'RESOLVED' || c.status === 'CLOSED'
  ).length;

  let avgResolutionHours = 4.8;
  const resolvedComplaints = complaints.filter(
    (c) => c.status === 'RESOLVED' || c.status === 'CLOSED'
  );
  if (resolvedComplaints.length > 0) {
    const totalDiff = resolvedComplaints.reduce((acc, c) => {
      const created = new Date(c.createdAt).getTime();
      const updated = new Date(c.updatedAt).getTime();
      const diff = Math.max(0.5, (updated - created) / (3600 * 1000));
      return acc + diff;
    }, 0);
    avgResolutionHours = parseFloat((totalDiff / resolvedComplaints.length).toFixed(1));
  }

  const approvedNotes = departmentNotes.filter((n) => n.approvalStatus === 'APPROVED').length;
  const pendingNotes = departmentNotes.filter((n) => n.approvalStatus === 'PENDING').length;

  const totalChatQuestions = chatLogs.length;
  const answeredChat = chatLogs.filter((l) => l.wasAnswered).length;
  const chatAccuracy = totalChatQuestions > 0 ? Math.round((answeredChat / totalChatQuestions) * 100) : 100;

  const totalKT = ktStudents.length;
  const clearedKT = ktStudents.filter((s) => s.status === 'CLEARED').length;
  const ktClearance = totalKT > 0 ? Math.round((clearedKT / totalKT) * 100) : 100;

  // Per-Admin Activity Summary
  const adminUsers = users.filter((u) => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN');

  const adminActivitySummary = adminUsers.map((admin) => {
    // 1. Complaints reviewed / updated
    const complaintsReviewed = auditLogs.filter(
      (log) =>
        (log.actorUserId === admin.id || log.actorEmail === admin.email) &&
        (log.action.includes('COMPLAINT') || log.action.includes('STATUS'))
    ).length;

    // 2. Notes approved / moderated
    const notesApproved = auditLogs.filter(
      (log) =>
        (log.actorUserId === admin.id || log.actorEmail === admin.email) &&
        (log.action === 'MODERATE_DEPARTMENT_NOTE' || log.action === 'APPROVE_NOTE')
    ).length;

    // 3. Identity reveals
    const revealsCount = identityLogs.filter(
      (log) => log.accessedByUserId === admin.id || log.accessedByEmail === admin.email
    ).length;

    // 4. Last active timestamp
    const adminLogs = auditLogs.filter(
      (log) => log.actorUserId === admin.id || log.actorEmail === admin.email
    );
    const lastActiveLog = adminLogs.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )[0];

    return {
      admin,
      complaintsReviewed,
      notesApproved,
      revealsCount,
      lastActive: lastActiveLog ? lastActiveLog.createdAt : admin.updatedAt,
    };
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="pb-4 border-b border-slate-200">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-violet-600" />
          Platform-Wide Executive Analytics
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Campus-wide governance intelligence and per-Administrator operational productivity metrics.
        </p>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Users</span>
            <Users className="w-4 h-4 text-violet-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{totalUsers}</div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
            <span className="text-violet-700 font-semibold">{userCountsByRole.SUPER_ADMIN} Super Admin</span>
            <span>•</span>
            <span className="text-rose-600 font-semibold">{userCountsByRole.ADMIN} Admin</span>
            <span>•</span>
            <span className="text-emerald-600 font-semibold">{userCountsByRole.FACULTY} Faculty</span>
            <span>•</span>
            <span className="text-blue-600 font-semibold">{userCountsByRole.STUDENT} Student</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Complaints Resolved</span>
            <FileCheck2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            {resolvedOrClosedComplaints} / {totalComplaints}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>Avg resolution: <strong>{avgResolutionHours}h</strong></span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Notes Library</span>
            <FileText className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{approvedNotes}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            <span>Approved materials ({pendingNotes} pending review)</span>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Chatbot & KT Health</span>
            <Bot className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{chatAccuracy}%</div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
            <span>Accuracy rate</span>
            <span>•</span>
            <span className="font-semibold text-emerald-600">{ktClearance}% KT Clear</span>
          </div>
        </div>
      </div>

      {/* Per-Admin Activity Summary Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-violet-600" />
            Per-Administrator Activity & Oversight Summary
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Breakdown of moderation throughput, academic note verification, and student identity reveals performed by each administrator.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Administrator</th>
                <th className="py-3 px-4">Role Tier</th>
                <th className="py-3 px-4 text-center">Complaints Reviewed</th>
                <th className="py-3 px-4 text-center">Notes Approved</th>
                <th className="py-3 px-4 text-center">Identity Reveals</th>
                <th className="py-3 px-4 text-right">Last Recorded Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {adminActivitySummary.map(({ admin, complaintsReviewed, notesApproved, revealsCount, lastActive }) => (
                <tr key={admin.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{admin.fullName}</div>
                    <div className="text-[11px] text-slate-500">{admin.email}</div>
                  </td>
                  <td className="py-3 px-4">
                    <RoleBadge role={admin.role} size="sm" isSuperAdmin={admin.isSuperAdmin} />
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-slate-800">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800">
                      {complaintsReviewed}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-slate-800">
                    <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
                      {notesApproved}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold ${
                        revealsCount > 0
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {revealsCount} reveals
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-[11px] text-slate-500">
                    {new Date(lastActive).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
