import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  UserPlus,
  Edit2,
  UserX,
  UserCheck,
  Building,
  Mail,
  Phone,
  Search,
  CheckCircle2,
  XCircle,
  X,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RoleBadge } from '../common/RoleBadge';
import { ConfirmModal } from '../common/ConfirmModal';
import type { User, Department } from '../../types';

export const AdminManagement: React.FC = () => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Add/Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [role, setRole] = useState<'ADMIN' | 'SUPER_ADMIN'>('ADMIN');
  const [isSaving, setIsSaving] = useState(false);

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
    const unsubDept = dbService.onCollectionSnapshot('departments', (docs) => {
      setDepartments(docs as Department[]);
    });

    return () => {
      unsubUsers();
      unsubDept();
    };
  }, []);

  const adminUsers = users.filter(
    (u) => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN'
  );

  const filteredAdmins = adminUsers.filter(
    (u) =>
      u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const resetForm = () => {
    setEditingUser(null);
    setFullName('');
    setEmail('');
    setPhone('');
    setDepartmentId('');
    setRole('ADMIN');
    setIsModalOpen(false);
  };

  const handleOpenAdd = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: User) => {
    setEditingUser(user);
    setFullName(user.fullName);
    setEmail(user.email);
    setPhone(user.phone || '');
    setDepartmentId(user.departmentId || '');
    setRole(user.role as 'ADMIN' | 'SUPER_ADMIN');
    setIsModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!fullName.trim() || !email.trim()) {
      addToast('warning', 'Validation', 'Full name and email are required.');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      if (editingUser) {
        // Edit existing
        const before = { ...editingUser };
        const updatedData: Partial<User> = {
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim() || undefined,
          departmentId: departmentId || undefined,
          role,
          isSuperAdmin: role === 'SUPER_ADMIN',
        };

        await dbService.updateDocument('users', editingUser.id, updatedData);

        await dbService.logAudit(currentUser, 'EDIT_ADMIN_ACCOUNT', 'users', editingUser.id, {
          actor: currentUser.email,
          target: editingUser.email,
          before: {
            fullName: before.fullName,
            email: before.email,
            role: before.role,
            departmentId: before.departmentId,
          },
          after: updatedData,
          timestamp: now,
        });

        addToast('success', 'Admin Updated', `${fullName} has been updated.`);
      } else {
        // Create new
        const newId = `user_${role.toLowerCase()}_${Date.now()}`;
        const newUserData: User = {
          id: newId,
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim() || undefined,
          departmentId: departmentId || undefined,
          role,
          isSuperAdmin: role === 'SUPER_ADMIN',
          isActive: true,
          modulePermissions:
            role === 'ADMIN'
              ? {
                  complaints: true,
                  rulebook: true,
                  kt: true,
                  facultyFinder: true,
                  notesLibrary: true,
                  analytics: true,
                }
              : undefined,
          createdAt: now,
          updatedAt: now,
        };

        await dbService.setDocument('users', newId, newUserData);

        await dbService.logAudit(currentUser, 'CREATE_ADMIN_ACCOUNT', 'users', newId, {
          actor: currentUser.email,
          target: newUserData.email,
          before: null,
          after: {
            fullName: newUserData.fullName,
            email: newUserData.email,
            role: newUserData.role,
          },
          timestamp: now,
        });

        addToast('success', 'Admin Created', `${fullName} (${role}) pre-registered successfully.`);
      }
      resetForm();
    } catch (err: any) {
      addToast('error', 'Save Failed', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = (targetUser: User) => {
    if (!currentUser) return;

    // Safety guard: Cannot deactivate self if last active Super Admin
    if (targetUser.role === 'SUPER_ADMIN' && targetUser.isActive) {
      const activeSuperAdmins = users.filter(
        (u) => u.role === 'SUPER_ADMIN' && u.isActive
      );
      if (activeSuperAdmins.length <= 1) {
        addToast(
          'error',
          'Action Forbidden',
          'You cannot deactivate this account: it is the last active Super Admin on the platform.'
        );
        return;
      }
    }

    const willDeactivate = targetUser.isActive;
    const title = willDeactivate ? 'Deactivate Admin' : 'Reactivate Admin';
    const message = willDeactivate
      ? `Are you sure you want to deactivate ${targetUser.fullName}? They will immediately lose login access to CampusMitra.`
      : `Are you sure you want to reactivate ${targetUser.fullName}? They will regain access to authorized administrative modules.`;

    setConfirmModal({
      isOpen: true,
      title,
      message,
      confirmLabel: willDeactivate ? 'Deactivate' : 'Reactivate',
      isDestructive: willDeactivate,
      action: async () => {
        try {
          const now = new Date().toISOString();
          const newStatus = !targetUser.isActive;
          await dbService.updateDocument('users', targetUser.id, {
            isActive: newStatus,
          });

          await dbService.logAudit(
            currentUser,
            willDeactivate ? 'DEACTIVATE_ADMIN_ACCOUNT' : 'REACTIVATE_ADMIN_ACCOUNT',
            'users',
            targetUser.id,
            {
              actor: currentUser.email,
              target: targetUser.email,
              before: { isActive: targetUser.isActive },
              after: { isActive: newStatus },
              timestamp: now,
            }
          );

          addToast(
            'success',
            willDeactivate ? 'Account Deactivated' : 'Account Reactivated',
            `${targetUser.fullName} status updated.`
          );
        } catch (err: any) {
          addToast('error', 'Action Failed', err.message);
        } finally {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        }
      },
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-violet-600" />
            Admin Account Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, configure, deactivate, and reactivate Administrative officers and Super Administrators.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search admins..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-violet-500 focus:outline-none w-48 sm:w-60"
            />
          </div>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-2 px-3.5 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
          >
            <UserPlus className="w-4 h-4" />
            <span>New Admin</span>
          </button>
        </div>
      </div>

      {/* Admin Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAdmins.map((admin) => {
          const dept = departments.find((d) => d.id === admin.departmentId);
          const isSelf = admin.id === currentUser?.id;

          return (
            <div
              key={admin.id}
              className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between transition-all ${
                !admin.isActive
                  ? 'border-slate-200 bg-slate-50/70 opacity-80'
                  : admin.role === 'SUPER_ADMIN'
                  ? 'border-violet-200 ring-1 ring-violet-500/10'
                  : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <RoleBadge role={admin.role} size="sm" isSuperAdmin={admin.isSuperAdmin} />
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                      admin.isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                    }`}
                  >
                    {admin.isActive ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3 h-3 text-rose-600" /> Deactivated
                      </>
                    )}
                  </span>
                </div>

                <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5">
                  {admin.fullName}
                  {isSelf && (
                    <span className="text-[10px] font-normal text-violet-700 bg-violet-50 px-1.5 py-0.5 rounded-md border border-violet-200">
                      You
                    </span>
                  )}
                </h3>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2 text-slate-500">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{admin.email}</span>
                  </div>
                  {admin.phone && (
                    <div className="flex items-center gap-2 text-slate-500">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>{admin.phone}</span>
                    </div>
                  )}
                  {dept && (
                    <div className="flex items-center gap-2 text-slate-500">
                      <Building className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">
                        {dept.code} - {dept.name}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  onClick={() => handleOpenEdit(admin)}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Edit</span>
                </button>

                <button
                  onClick={() => handleToggleActive(admin)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    admin.isActive
                      ? 'text-rose-600 hover:bg-rose-50'
                      : 'text-emerald-700 hover:bg-emerald-50'
                  }`}
                >
                  {admin.isActive ? (
                    <>
                      <UserX className="w-3.5 h-3.5" />
                      <span>Deactivate</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Reactivate</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center adaptive-modal-overlay bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full adaptive-modal-panel shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 mb-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingUser ? 'Edit Admin Account' : 'Pre-register New Administrator'}
              </h3>
              <button
                type="button"
                onClick={resetForm}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Prof. Meera Iyer"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  College Email Address *
                </label>
                <input
                  type="email"
                  required
                  placeholder="e.g. admin@campusmitra.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Role Tier *
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'ADMIN' | 'SUPER_ADMIN')}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  >
                    <option value="ADMIN">ADMIN (Pink/Red)</option>
                    <option value="SUPER_ADMIN">SUPER_ADMIN (Violet)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98200 12345"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Department (Optional)
                </label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
                >
                  <option value="">-- Central / Campus Administration --</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.code} - {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : editingUser ? 'Update Account' : 'Pre-register Admin'}
                </button>
              </div>
            </form>
          </div>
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
