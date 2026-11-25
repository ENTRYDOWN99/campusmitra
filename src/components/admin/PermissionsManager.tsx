import React, { useState } from 'react';
import { ShieldCheck, Check, Key } from 'lucide-react';
import type { User, UserPermissions } from '../../types';
import { useToast } from '../../context/ToastContext';
import { RoleBadge } from '../common/RoleBadge';

interface PermissionsManagerProps {
  users: User[];
  permissions: UserPermissions[];
  onSavePermissions: (userId: string, modules: UserPermissions['modules']) => Promise<any>;
}

export const PermissionsManager: React.FC<PermissionsManagerProps> = ({
  users,
  permissions,
  onSavePermissions,
}) => {
  const { addToast } = useToast();
  const [savingId, setSavingId] = useState<string | null>(null);

  // Local state map for optimistic permission edits
  const [localMap, setLocalMap] = useState<Record<string, UserPermissions['modules']>>({});

  const getModulesForUser = (userId: string): UserPermissions['modules'] => {
    if (localMap[userId]) return localMap[userId];
    const user = users.find((u) => u.id === userId);
    const existing = permissions.find((p) => p.id === userId);
    if (existing) return existing.modules;

    // Defaults based on role
    const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
    return {
      rulebookAdmin: isAdmin,
      complaintsAdmin: isAdmin,
      facultySetup: isAdmin,
      ktAdmin: isAdmin,
      analyticsAdmin: isAdmin,
    };
  };

  const toggleModule = (userId: string, moduleKey: keyof UserPermissions['modules']) => {
    const current = getModulesForUser(userId);
    const updated = {
      ...current,
      [moduleKey]: !current[moduleKey],
    };
    setLocalMap((prev) => ({ ...prev, [userId]: updated }));
  };

  const handleSave = async (user: User) => {
    const modules = getModulesForUser(user.id);
    setSavingId(user.id);
    try {
      await onSavePermissions(user.id, modules);
      addToast(
        'success',
        'Permissions Updated',
        `Module access delegated for ${user.fullName}.`
      );
    } catch (err: any) {
      addToast('error', 'Update Failed', err.message);
    } finally {
      setSavingId(null);
    }
  };

  // Filter to privileged accounts or non-students who can receive delegations
  const privilegedUsers = users.filter((u) => u.role !== 'STUDENT');

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="pb-4 border-b border-slate-200">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-rose-600" />
          Module Permissions & Access Delegation
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Step 6: Grant granular admin module rights to specific faculty and junior administrators.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {privilegedUsers.map((user) => {
          const mods = getModulesForUser(user.id);
          const isSuper = user.isSuperAdmin;
          const isSaving = savingId === user.id;

          return (
            <div
              key={user.id}
              className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-[240px]">
                <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                  <Key className="w-5 h-5 text-slate-600" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">{user.fullName}</h3>
                    <RoleBadge role={user.role} isSuperAdmin={user.isSuperAdmin} isHOD={user.isHOD} size="sm" />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{user.email}</p>
                </div>
              </div>

              {/* Checkboxes Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 flex-1">
                {[
                  { key: 'facultySetup', label: 'Faculty Setup (C1)' },
                  { key: 'complaintsAdmin', label: 'Complaints Vault' },
                  { key: 'rulebookAdmin', label: 'Rulebook Editor' },
                  { key: 'ktAdmin', label: 'KT Management' },
                  { key: 'analyticsAdmin', label: 'Audit & Analytics' },
                ].map((item) => {
                  const mKey = item.key as keyof UserPermissions['modules'];
                  const isChecked = isSuper ? true : mods[mKey];

                  return (
                    <label
                      key={item.key}
                      className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-rose-50/80 border-rose-300 text-rose-950 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      <input
                        type="checkbox"
                        disabled={isSuper}
                        checked={isChecked}
                        onChange={() => toggleModule(user.id, mKey)}
                        className="rounded text-rose-600 focus:ring-rose-500 w-3.5 h-3.5"
                      />
                      <span className="truncate">{item.label}</span>
                    </label>
                  );
                })}
              </div>

              <div className="flex items-center justify-end shrink-0">
                {isSuper ? (
                  <span className="text-[11px] font-bold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-200">
                    Full Super Admin Access
                  </span>
                ) : (
                  <button
                    onClick={() => handleSave(user)}
                    disabled={isSaving}
                    className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Saving...' : 'Apply Access'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
