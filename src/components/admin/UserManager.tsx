import React, { useState } from 'react';
import { Users, Plus, Trash2, Edit2, Check, X, Mail, Lock } from 'lucide-react';
import type { User, UserRole, Department } from '../../types';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { RoleBadge } from '../common/RoleBadge';

interface UserManagerProps {
  users: User[];
  departments: Department[];
  onSave: (user: Omit<User, 'createdAt' | 'updatedAt'>) => Promise<any>;
  onDelete: (id: string) => Promise<any>;
}

export const UserManager: React.FC<UserManagerProps> = ({
  users,
  departments,
  onSave,
  onDelete,
}) => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();
  const isSuperAdminUser = currentUser?.role === 'SUPER_ADMIN';
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterRole, setFilterRole] = useState<string>('ALL');

  // Form fields
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('STUDENT');
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [isHOD, setIsHOD] = useState(false);
  const [departmentId, setDepartmentId] = useState('');
  const [studentRollNo, setStudentRollNo] = useState('');
  const [phone, setPhone] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEmail('');
    setFullName('');
    setRole('STUDENT');
    setIsSuperAdmin(false);
    setIsHOD(false);
    setDepartmentId('');
    setStudentRollNo('');
    setPhone('');
    setIsActive(true);
    setIsAdding(false);
    setEditingId(null);
  };

  const startEdit = (user: User) => {
    setEditingId(user.id);
    setEmail(user.email);
    setFullName(user.fullName);
    setRole(user.role);
    setIsSuperAdmin(Boolean(user.isSuperAdmin));
    setIsHOD(Boolean(user.isHOD));
    setDepartmentId(user.departmentId || '');
    setStudentRollNo(user.studentRollNo || '');
    setPhone(user.phone || '');
    setIsActive(user.isActive);
    setIsAdding(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !fullName.trim()) {
      addToast('warning', 'Validation', 'Email and full name are required.');
      return;
    }

    setSaving(true);
    try {
      const id = editingId || `user_${role.toLowerCase()}_${Date.now()}`;
      await onSave({
        id,
        email: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        role,
        isSuperAdmin: role === 'ADMIN' ? isSuperAdmin : undefined,
        isHOD: role === 'FACULTY' ? isHOD : undefined,
        departmentId: departmentId || undefined,
        studentRollNo: role === 'STUDENT' ? studentRollNo.trim() || undefined : undefined,
        phone: phone.trim() || undefined,
        isActive,
      });

      addToast(
        'success',
        editingId ? 'Account Updated' : 'Account Pre-registered',
        `${fullName} (${role}) saved in user registry.`
      );
      resetForm();
    } catch (err: any) {
      addToast('error', 'Failed to save account', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (confirm(`Are you sure you want to delete user ${name}?`)) {
      try {
        await onDelete(id);
        addToast('info', 'User Deleted', `${name} was removed from the registry.`);
      } catch (err: any) {
        addToast('error', 'Delete failed', err.message);
      }
    }
  };

  const filteredUsers = filterRole === 'ALL'
    ? users
    : users.filter((u) => u.role === filterRole);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-rose-600" />
            Pre-registered User Accounts
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Step 4: Create pre-registered user accounts with roles (STUDENT, ADMIN, FACULTY).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Role Filter */}
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 text-xs">
            {(['ALL', 'STUDENT', 'FACULTY', 'ADMIN'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setFilterRole(r)}
                className={`px-2 py-1 rounded-lg font-medium transition-colors ${
                  filterRole === r
                    ? 'bg-rose-100 text-rose-800 font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          {!isAdding && (
            <button
              onClick={() => setIsAdding(true)}
              className="flex items-center gap-2 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Create User Account</span>
            </button>
          )}
        </div>
      </div>

      {/* Add / Edit Form */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="bg-slate-50 p-5 rounded-2xl border border-rose-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit User Account' : 'Pre-register New User Account'}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className="text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                College Email ID *
              </label>
              <input
                type="email"
                required
                placeholder="e.g. faculty.cs@campusmitra.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Dr. Rajesh Kumar"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Role Classification *
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                <option value="STUDENT">STUDENT (Blue)</option>
                <option value="FACULTY">FACULTY (Green)</option>
                {isSuperAdminUser && (
                  <>
                    <option value="ADMIN">ADMIN (Pink/Red)</option>
                    <option value="SUPER_ADMIN">SUPER_ADMIN (Violet)</option>
                  </>
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                <option value="">-- Optional / None --</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.code} - {dept.name}
                  </option>
                ))}
              </select>
            </div>

            {role === 'STUDENT' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Student Roll Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. CS-2023-042"
                  value={studentRollNo}
                  onChange={(e) => setStudentRollNo(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone / Mobile
                </label>
                <input
                  type="text"
                  placeholder="e.g. +91 98200 12345"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-col justify-end gap-2">
              <div className="flex items-center gap-4 pt-2">
                {role === 'ADMIN' && (
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={isSuperAdmin}
                      onChange={(e) => setIsSuperAdmin(e.target.checked)}
                      className="w-4 h-4 text-rose-600 rounded"
                    />
                    Super Admin Flag
                  </label>
                )}

                {role === 'FACULTY' && (
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={isHOD}
                      onChange={(e) => setIsHOD(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded"
                    />
                    HOD Privileges
                  </label>
                )}

                <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded"
                  />
                  Active Status
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-200 rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save User Account'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Users List Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3">User & Contact</th>
                <th className="px-4 py-3">Role & Flags</th>
                <th className="px-4 py-3">Department / Roll</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map((user) => {
                const dept = departments.find((d) => d.id === user.departmentId);
                return (
                  <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{user.fullName}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <Mail className="w-3 h-3 text-slate-400" />
                        <span>{user.email}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <RoleBadge
                        role={user.role}
                        isSuperAdmin={user.isSuperAdmin}
                        isHOD={user.isHOD}
                        size="sm"
                      />
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {user.role === 'STUDENT' && user.studentRollNo && (
                        <div className="font-semibold text-slate-800">Roll: {user.studentRollNo}</div>
                      )}
                      <div className="text-[11px] text-slate-500">
                        {dept ? `${dept.code} - ${dept.name}` : 'Not assigned'}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          user.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {user.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {(!isSuperAdminUser && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN' || user.id === currentUser?.id)) ? (
                        <div className="inline-flex items-center gap-1 text-[10px] text-slate-400 bg-slate-50 px-2 py-1 rounded-md border border-slate-200" title="Protected Account - Super Admin Authority Only">
                          <Lock className="w-3 h-3 text-slate-400" />
                          <span>Protected</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => startEdit(user)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                            title="Edit User"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(user.id, user.fullName)}
                            className="p-1.5 rounded-lg text-rose-400 hover:text-rose-700 hover:bg-rose-50"
                            title="Delete User"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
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
    </div>
  );
};
