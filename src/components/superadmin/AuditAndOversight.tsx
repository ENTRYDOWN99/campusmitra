import React, { useState, useEffect } from 'react';
import {
  History,
  ShieldCheck,
  Search,
  Eye,
  KeyRound,
  FileText,
  Lock,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { RoleBadge } from '../common/RoleBadge';
import type { AuditLog, IdentityAccessLog } from '../../types';

export const AuditAndOversight: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'AUDIT_LOGS' | 'IDENTITY_VAULT_OVERSIGHT'>('AUDIT_LOGS');

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [identityLogs, setIdentityLogs] = useState<IdentityAccessLog[]>([]);

  // Filters for Audit Logs
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  // Filters for Identity Vault Oversight
  const [vaultSearch, setVaultSearch] = useState('');

  useEffect(() => {
    const unsubAudit = dbService.onCollectionSnapshot('audit_logs', (docs) => {
      setAuditLogs(docs as AuditLog[]);
    });
    const unsubIdentity = dbService.onCollectionSnapshot('identity_access_log', (docs) => {
      setIdentityLogs(docs as IdentityAccessLog[]);
    });

    return () => {
      unsubAudit();
      unsubIdentity();
    };
  }, []);

  // Unique actions for dropdown filter
  const uniqueActions = Array.from(new Set(auditLogs.map((l) => l.action))).sort();

  const filteredAuditLogs = auditLogs
    .filter((log) => {
      if (roleFilter !== 'ALL' && log.actorRole !== roleFilter) return false;
      if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesAction = log.action.toLowerCase().includes(q);
        const matchesEmail = log.actorEmail.toLowerCase().includes(q);
        const matchesCol = log.targetCollection.toLowerCase().includes(q);
        const matchesDoc = log.targetDocumentId.toLowerCase().includes(q);
        if (!matchesAction && !matchesEmail && !matchesCol && !matchesDoc) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const filteredIdentityLogs = identityLogs
    .filter((log) => {
      if (vaultSearch.trim()) {
        const q = vaultSearch.toLowerCase();
        return (
          log.accessedByEmail.toLowerCase().includes(q) ||
          log.complaintId.toLowerCase().includes(q) ||
          log.reason.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => new Date(b.accessedAt).getTime() - new Date(a.accessedAt).getTime());

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-violet-600" />
            Audit Trail & Identity Vault Oversight
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Append-only system-wide audit records. Super Admin has unrestricted oversight across all administrative actions and mandatory reasons entered for identity reveals.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl max-w-full overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('AUDIT_LOGS')}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'AUDIT_LOGS'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            System Audit Logs ({auditLogs.length})
          </button>
          <button
            onClick={() => setActiveTab('IDENTITY_VAULT_OVERSIGHT')}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'IDENTITY_VAULT_OVERSIGHT'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Identity Reveals ({identityLogs.length})
          </button>
        </div>
      </div>

      {/* Tab 1: System Audit Logs */}
      {activeTab === 'AUDIT_LOGS' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 text-xs">
                <span className="text-slate-400 font-medium mr-1">Role:</span>
                {(['ALL', 'SUPER_ADMIN', 'ADMIN', 'FACULTY', 'STUDENT'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setRoleFilter(r)}
                    className={`px-2 py-1 rounded-lg font-medium transition-colors ${
                      roleFilter === r
                        ? 'bg-violet-100 text-violet-800 font-bold'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {r === 'SUPER_ADMIN' ? 'SUPER ADMIN' : r}
                  </button>
                ))}
              </div>

              {uniqueActions.length > 0 && (
                <div className="flex items-center gap-1 text-xs border-l border-slate-200 pl-2">
                  <span className="text-slate-400 font-medium">Action:</span>
                  <select
                    value={actionFilter}
                    onChange={(e) => setActionFilter(e.target.value)}
                    className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:ring-1 focus:ring-violet-500 focus:outline-none max-w-[180px] truncate"
                  >
                    <option value="ALL">All Actions</option>
                    {uniqueActions.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search user, action, collection..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:outline-none w-full sm:w-64"
              />
            </div>
          </div>

          {/* Audit Logs Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Actor</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAuditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400">
                        No audit logs match your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredAuditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                          {new Date(log.createdAt).toLocaleString('en-IN', {
                            dateStyle: 'short',
                            timeStyle: 'medium',
                          })}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900 truncate max-w-[180px]">
                          {log.actorEmail}
                        </td>
                        <td className="py-3 px-4">
                          <RoleBadge role={log.actorRole} size="sm" />
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] font-semibold text-violet-700">
                          {log.action}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500 truncate max-w-[160px]">
                          {log.targetCollection}/{log.targetDocumentId}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => setSelectedLog(log)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-600 hover:text-violet-800 bg-violet-50 hover:bg-violet-100 px-2.5 py-1 rounded-lg transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" /> View
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Identity Vault Oversight */}
      {activeTab === 'IDENTITY_VAULT_OVERSIGHT' && (
        <div className="space-y-4">
          <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 leading-relaxed flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Super Admin Oversight Mandate:</span> Under CampusMitra security policies, whenever an Administrator reveals a student's real identity behind an anonymous complaint, an immutable log is written containing their legally binding written justification. Super Admin reviews these entries to prevent unauthorized student identification.
            </div>
          </div>

          {/* Search bar */}
          <div className="flex items-center justify-between bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
            <div className="text-xs font-semibold text-slate-700">
              Total Logged Reveals: {identityLogs.length}
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search reveal logs or reasons..."
                value={vaultSearch}
                onChange={(e) => setVaultSearch(e.target.value)}
                className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:outline-none w-56 sm:w-64"
              />
            </div>
          </div>

          {/* Identity Access Cards */}
          <div className="grid grid-cols-1 gap-3">
            {filteredIdentityLogs.length === 0 ? (
              <div className="bg-white p-8 text-center rounded-2xl border border-slate-200 text-slate-500 text-sm">
                No identity reveal access logs recorded yet.
              </div>
            ) : (
              filteredIdentityLogs.map((log) => (
                <div
                  key={log.id}
                  className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                          <span>{log.accessedByEmail}</span>
                          <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                            Identity Revealed
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                          Target Complaint: {log.complaintId}
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 font-mono">
                      {new Date(log.accessedAt).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'medium',
                      })}
                    </div>
                  </div>

                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                    <div className="font-semibold text-slate-700 text-[11px] uppercase tracking-wider mb-1 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                      Mandatory Reason Given by Administrator:
                    </div>
                    <p className="text-slate-800 font-medium italic">
                      "{log.reason}"
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Selected Log Inspector Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center adaptive-modal-overlay bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full adaptive-modal-panel shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-violet-600" />
                Audit Record Inspector
              </h3>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-semibold p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-semibold text-slate-500">Log ID:</span>
                <span className="font-mono text-slate-800">{selectedLog.id}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-semibold text-slate-500">Timestamp:</span>
                <span className="font-mono text-slate-800">
                  {new Date(selectedLog.createdAt).toISOString()}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-semibold text-slate-500">Actor Email:</span>
                <span className="text-slate-900 font-medium">{selectedLog.actorEmail}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-semibold text-slate-500">Actor Role:</span>
                <RoleBadge role={selectedLog.actorRole} size="sm" />
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-semibold text-slate-500">Action:</span>
                <span className="font-mono font-bold text-violet-700">{selectedLog.action}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="font-semibold text-slate-500">Target Resource:</span>
                <span className="font-mono text-slate-800">
                  {selectedLog.targetCollection}/{selectedLog.targetDocumentId}
                </span>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                Audit Payload Metadata
              </div>
              <pre className="bg-slate-900 text-slate-100 p-3.5 rounded-xl text-xs font-mono overflow-x-auto max-h-56">
                {JSON.stringify(selectedLog.metadata || {}, null, 2)}
              </pre>
            </div>

            <div className="pt-2 text-right">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold transition-colors"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
