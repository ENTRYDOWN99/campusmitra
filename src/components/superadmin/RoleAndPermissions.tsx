import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  Key,
  Check,
  Search,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RoleBadge } from '../common/RoleBadge';
import { ConfirmModal } from '../common/ConfirmModal';
import type { User, UserRole, AdminModulePermissions } from '../../types';

export const RoleAndPermissions: React.FC = () => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<'ROLE_ASSIGN' | 'MODULE_PERMISSIONS'>('ROLE_ASSIGN');

  // Optimistic local state for module permissions: userId -> AdminModulePermissions
  const [permMap, setPermMap] = useState<Record<string, AdminModulePermissions>>({});
  const [savingPermId, setSavingPermId] = useState<string | null>(null);

  // Confirmation Modal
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
    isDestructive: true,
    action: async () => {},
  });

  useEffect(() => {
    const unsubUsers = dbService.onCollectionSnapshot('users', (docs) => {
      setUsers(docs as User[]);
    });

    return () => unsubUsers();
  }, []);

  const getAdminModules = (user: User): AdminModulePermissions => {
    if (permMap[user.id]) return permMap[user.id];
    if (user.modulePermissions) {
      return {
        ...user.modulePermissions,
        communityChat: user.modulePermissions.communityChat !== false,
      };
    }
    return {
      complaints: true,
      rulebook: true,
      kt: true,
      facultyFinder: true,
      notesLibrary: true,
      analytics: true,
      communityChat: true,
    };
  };

  const handleToggleModule = (userId: string, modKey: keyof AdminModulePermissions) => {
    const user = users.find((u) => u.id === userId);
    if (!user) return;
    const current = getAdminModules(user);
    const updated: AdminModulePermissions = {
      ...current,
      [modKey]: !current[modKey],
    };
    setPermMap((prev) => ({ ...prev, [userId]: updated }));
  };

  const handleSaveModules = async (user: User) => {
    if (!currentUser) return;
    const modules = getAdminModules(user);
    setSavingPermId(user.id);

    try {
      const now = new Date().toISOString();
      const before = user.modulePermissions || null;

      // 1. Update user document modulePermissions
      await dbService.updateDocument('users', user.id, {
        modulePermissions: modules,
      });

      // 2. Also keep user_permissions collection in sync
      await dbService.setDocument('user_permissions', user.id, {
        id: user.id,
        modules: {
          rulebookAdmin: modules.rulebook,
          complaintsAdmin: modules.complaints,
          facultySetup: modules.facultyFinder,
          ktAdmin: modules.kt,
          analyticsAdmin: modules.analytics,
        },
        updatedAt: now,
      });

      // 3. Write immutable audit log
      await dbService.logAudit(currentUser, 'UPDATE_ADMIN_MODULE_PERMISSIONS', 'users', user.id, {
        actor: currentUser.email,
        target: user.email,
        before,
        after: modules,
        timestamp: now,
      });

      addToast('success', 'Permissions Applied', `Module permissions updated for ${user.fullName}.`);
    } catch (err: any) {
      addToast('error', 'Update Failed', err.message);
    } finally {
      setSavingPermId(null);
    }
  };

  const handleRoleChangeRequest = (targetUser: User, newRole: UserRole) => {
    if (!currentUser) return;
    if (targetUser.role === newRole) return;

    // Safety guard: cannot demote self if last active Super Admin
    if (targetUser.role === 'SUPER_ADMIN' && newRole !== 'SUPER_ADMIN') {
      const activeSuperAdmins = users.filter(
        (u) => u.role === 'SUPER_ADMIN' && u.isActive
      );
      if (activeSuperAdmins.length <= 1) {
        addToast(
          'error',
          'Role Change Blocked',
          'You cannot demote this account as it is the last active Super Admin on CampusMitra.'
        );
        return;
      }
    }

    const isDemotingOrPrivileged =
      targetUser.role === 'SUPER_ADMIN' ||
      targetUser.role === 'ADMIN' ||
      newRole === 'SUPER_ADMIN' ||
      newRole === 'ADMIN';

    const title = `Confirm Role Change: ${targetUser.fullName}`;
    const message = `Change role from ${targetUser.role} to ${newRole}? ${
      newRole === 'SUPER_ADMIN'
        ? 'This will grant root Super Admin platform authority.'
        : newRole === 'ADMIN'
        ? 'This will grant Administrative access to designated modules.'
        : 'This will adjust access credentials and remove administrative rights.'
    }`;

    setConfirmModal({
      isOpen: true,
      title,
      message,
      confirmLabel: 'Apply Role Change',
      isDestructive: isDemotingOrPrivileged && newRole !== 'SUPER_ADMIN',
      action: async () => {
        try {
          const now = new Date().toISOString();
          const beforeRole = targetUser.role;

          const updatePayload: Partial<User> = {
            role: newRole,
            isSuperAdmin: newRole === 'SUPER_ADMIN',
            modulePermissions:
              newRole === 'ADMIN' && !targetUser.modulePermissions
                ? {
                    complaints: true,
                    rulebook: true,
                    kt: true,
                    facultyFinder: true,
                    notesLibrary: true,
                    analytics: true,
                  }
                : targetUser.modulePermissions,
          };

          await dbService.updateDocument('users', targetUser.id, updatePayload);

          await dbService.logAudit(currentUser, 'CHANGE_USER_ROLE', 'users', targetUser.id, {
            actor: currentUser.email,
            target: targetUser.email,
            before: { role: beforeRole },
            after: { role: newRole },
            timestamp: now,
          });

          addToast(
            'success',
            'Role Updated',
            `${targetUser.fullName} is now ${newRole}.`
          );
        } catch (err: any) {
          addToast('error', 'Role Change Failed', err.message);
        } finally {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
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

  const adminUsers = users.filter((u) => u.role === 'ADMIN');

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Subtab navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-violet-600" />
            Roles & Module Permissions
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Super Admin authority: promote, demote, or assign any role, and configure granular module permissions for Administrators.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl max-w-full overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('ROLE_ASSIGN')}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'ROLE_ASSIGN'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All User Roles ({users.length})
          </button>
          <button
            onClick={() => setActiveTab('MODULE_PERMISSIONS')}
            className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'MODULE_PERMISSIONS'
                ? 'bg-white text-violet-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Admin Module Permissions ({adminUsers.length})
          </button>
        </div>
      </div>

      {/* Tab 1: All User Roles */}
      {activeTab === 'ROLE_ASSIGN' && (
        <div className="space-y-4">
          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['ALL', 'SUPER_ADMIN', 'ADMIN', 'FACULTY', 'STUDENT'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${
                    roleFilter === r
                      ? 'bg-violet-100 text-violet-800 font-bold'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {r === 'SUPER_ADMIN' ? 'SUPER ADMIN' : r}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search user or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:outline-none w-full sm:w-64"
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
                    <th className="py-3 px-4">Assign Role (Super Admin Authority)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredUsers.map((u) => {
                    const isSelf = u.id === currentUser?.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            {u.fullName}
                            {isSelf && (
                              <span className="text-[10px] text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded border border-violet-200">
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
                          <select
                            value={u.role}
                            onChange={(e) => handleRoleChangeRequest(u, e.target.value as UserRole)}
                            className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-violet-500 focus:outline-none"
                          >
                            <option value="SUPER_ADMIN">SUPER_ADMIN (Violet)</option>
                            <option value="ADMIN">ADMIN (Pink/Red)</option>
                            <option value="FACULTY">FACULTY (Green)</option>
                            <option value="STUDENT">STUDENT (Blue)</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Admin Module Permissions */}
      {activeTab === 'MODULE_PERMISSIONS' && (
        <div className="space-y-4">
          <div className="bg-violet-50/70 border border-violet-200 rounded-2xl p-4 text-xs text-violet-900 leading-relaxed">
            <span className="font-bold">Super Admin Policy:</span> Control which specific modules each Administrator can access. When a module is unchecked, the Administrator is blocked in both the UI and server-side Firestore security rules.
          </div>

          {adminUsers.length === 0 ? (
            <div className="bg-white p-8 text-center rounded-2xl border border-slate-200 text-slate-500 text-sm">
              No regular Admin accounts found. Create an Admin in Admin Management first.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {adminUsers.map((admin) => {
                const modules = getAdminModules(admin);
                const isSaving = savingPermId === admin.id;

                return (
                  <div
                    key={admin.id}
                    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3 min-w-[240px]">
                      <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center shrink-0 mt-0.5">
                        <Key className="w-5 h-5 text-violet-600" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-slate-900 text-sm">{admin.fullName}</h3>
                          <RoleBadge role={admin.role} size="sm" />
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{admin.email}</p>
                      </div>
                    </div>

                    {/* 7 Module Checkboxes */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 flex-1">
                      {[
                        { key: 'complaints', label: 'Complaints & Vault' },
                        { key: 'rulebook', label: 'Rulebook' },
                        { key: 'kt', label: 'KT Supplementary' },
                        { key: 'facultyFinder', label: 'Faculty Finder' },
                        { key: 'notesLibrary', label: 'Notes Library' },
                        { key: 'analytics', label: 'Analytics' },
                        { key: 'communityChat', label: 'Community Chat' },
                      ].map((item) => {
                        const mKey = item.key as keyof AdminModulePermissions;
                        const isChecked = Boolean(modules[mKey]);

                        return (
                          <label
                            key={item.key}
                            className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-violet-50/80 border-violet-300 text-violet-950 font-semibold'
                                : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleModule(admin.id, mKey)}
                              className="rounded text-violet-600 focus:ring-violet-500 w-3.5 h-3.5"
                            />
                            <span className="truncate">{item.label}</span>
                          </label>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-end shrink-0">
                      <button
                        onClick={() => handleSaveModules(admin)}
                        disabled={isSaving}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isSaving ? 'Saving...' : 'Save Permissions'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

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
