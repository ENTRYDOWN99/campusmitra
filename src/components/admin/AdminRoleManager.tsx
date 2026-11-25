import React, { useState, useEffect } from 'react';
import {
  Shield,
  Search,
  Lock,
  ArrowRightLeft,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RoleBadge } from '../common/RoleBadge';
import { ConfirmModal } from '../common/ConfirmModal';
import type { User, UserRole } from '../../types';

export const AdminRoleManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState<'ALL' | 'STUDENT' | 'FACULTY'>('ALL');

  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    isDestructive: boolean;
    action: () => Promise<void>;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Confirm',
    isDestructive: false,
    action: async () => {},
  });

  useEffect(() => {
    const unsub = dbService.onCollectionSnapshot('users', (docs) => {
      setUsers(docs as User[]);
    });
    return () => unsub();
  }, []);

  const handleRoleSwitch = (targetUser: User, newRole: UserRole) => {
    if (!currentUser) return;

    // Safety guard 1: Admin cannot change their own role
    if (targetUser.id === currentUser.id) {
      addToast('error', 'Action Forbidden', 'Security rule: Administrators cannot alter their own account role.');
      return;
    }

    // Safety guard 2: Admin can only change between STUDENT and FACULTY
    if (
      targetUser.role === 'ADMIN' ||
      targetUser.role === 'SUPER_ADMIN' ||
      newRole === 'ADMIN' ||
      newRole === 'SUPER_ADMIN'
    ) {
      addToast(
        'error',
        'Role Escalation Blocked',
        'Administrators are permitted to switch roles strictly between STUDENT and FACULTY. Only Super Admin can promote to ADMIN or SUPER_ADMIN.'
      );
      return;
    }

    if (targetUser.role === newRole) return;

    setConfirmModal({
      isOpen: true,
      title: `Switch User Role: ${targetUser.fullName}`,
      message: `Are you sure you want to change ${targetUser.fullName}'s role from ${targetUser.role} to ${newRole}?`,
      confirmLabel: `Change to ${newRole}`,
      isDestructive: false,
      action: async () => {
        try {
          const now = new Date().toISOString();
          const beforeRole = targetUser.role;

          await dbService.updateDocument('users', targetUser.id, {
            role: newRole,
          });

          await dbService.logAudit(currentUser, 'ADMIN_SWITCH_ROLE', 'users', targetUser.id, {
            actor: currentUser.email,
            target: targetUser.email,
            before: { role: beforeRole },
            after: { role: newRole },
            timestamp: now,
          });

          addToast('success', 'Role Changed', `${targetUser.fullName} is now ${newRole}.`);
        } catch (err: any) {
          addToast('error', 'Failed to update role', err.message);
        } finally {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const filteredUsers = users.filter((u) => {
    if (filterRole !== 'ALL' && u.role !== filterRole) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.studentRollNo && u.studentRollNo.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="pb-4 border-b border-slate-200">
        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <ArrowRightLeft className="w-5 h-5 text-rose-600" />
          Student & Faculty Role Management
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Campus Administrative delegation: switch accounts between STUDENT and FACULTY roles. ADMIN and SUPER_ADMIN roles are locked and reserved strictly for Super Admin.
        </p>
      </div>

      {/* Safety Policy Notice */}
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-900 leading-relaxed flex items-start gap-3">
        <Shield className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Role Escalation Prevention Policy:</span> As an Administrator, you can transition users between <strong>STUDENT</strong> and <strong>FACULTY</strong>. You cannot alter administrative accounts, promote users to Administrator, or modify your own account credentials.
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-1.5">
          {(['ALL', 'STUDENT', 'FACULTY'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setFilterRole(r)}
              className={`px-3 py-1.5 text-xs rounded-xl font-medium transition-colors ${
                filterRole === r
                  ? 'bg-rose-100 text-rose-800 font-bold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search student or faculty..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-rose-500 focus:outline-none w-full sm:w-64"
          />
        </div>
      </div>

      {/* User Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Current Role</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Role Switch Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((u) => {
                const isPrivileged = u.role === 'ADMIN' || u.role === 'SUPER_ADMIN';
                const isSelf = u.id === currentUser?.id;

                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        {u.fullName}
                        {isSelf && (
                          <span className="text-[10px] text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">{u.email}</div>
                      {u.studentRollNo && (
                        <div className="text-[10px] text-slate-400">Roll: {u.studentRollNo}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <RoleBadge role={u.role} size="sm" isSuperAdmin={u.isSuperAdmin} isHOD={u.isHOD} />
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {isPrivileged ? (
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
                          <Lock className="w-3.5 h-3.5 text-slate-400" />
                          <span>Admin tier: Super Admin authority only</span>
                        </div>
                      ) : isSelf ? (
                        <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
                          <Lock className="w-3.5 h-3.5 text-slate-400" />
                          <span>Cannot alter own role</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <select
                            value={u.role}
                            onChange={(e) => handleRoleSwitch(u, e.target.value as UserRole)}
                            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-rose-500 focus:outline-none"
                          >
                            <option value="STUDENT">STUDENT (Blue)</option>
                            <option value="FACULTY">FACULTY (Green)</option>
                            {/* ADMIN and SUPER_ADMIN disabled/hidden for Admins */}
                            <option value="ADMIN" disabled>
                              ADMIN (Super Admin Only)
                            </option>
                            <option value="SUPER_ADMIN" disabled>
                              SUPER_ADMIN (Super Admin Only)
                            </option>
                          </select>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={confirmModal.confirmLabel}
        isDestructive={confirmModal.isDestructive}
        onConfirm={confirmModal.action}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};
