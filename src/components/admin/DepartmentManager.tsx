import React, { useState } from 'react';
import { Building2, Plus, Trash2, Edit2, Check, X, Users } from 'lucide-react';
import type { Department, User } from '../../types';
import { useToast } from '../../context/ToastContext';

interface DepartmentManagerProps {
  departments: Department[];
  facultyUsers: User[];
  onSave: (dept: Omit<Department, 'createdAt' | 'updatedAt'>) => Promise<any>;
  onDelete: (id: string) => Promise<any>;
}

export const DepartmentManager: React.FC<DepartmentManagerProps> = ({
  departments,
  facultyUsers,
  onSave,
  onDelete,
}) => {
  const { addToast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [hodFacultyId, setHodFacultyId] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setCode('');
    setName('');
    setDescription('');
    setHodFacultyId('');
    setIsAdding(false);
    setEditingId(null);
  };

  const startEdit = (dept: Department) => {
    setEditingId(dept.id);
    setCode(dept.code);
    setName(dept.name);
    setDescription(dept.description || '');
    setHodFacultyId(dept.hodFacultyId || '');
    setIsAdding(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      addToast('warning', 'Validation', 'Department code and name are required.');
      return;
    }

    setSaving(true);
    try {
      const id = editingId || `dept_${code.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
      await onSave({
        id,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim(),
        hodFacultyId: hodFacultyId || undefined,
      });

      addToast(
        'success',
        editingId ? 'Department Updated' : 'Department Created',
        `${name} (${code.toUpperCase()}) saved successfully.`
      );
      resetForm();
    } catch (err: any) {
      addToast('error', 'Failed to save department', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, deptName: string) => {
    if (confirm(`Are you sure you want to delete ${deptName}?`)) {
      try {
        await onDelete(id);
        addToast('info', 'Department Deleted', `${deptName} was removed.`);
      } catch (err: any) {
        addToast('error', 'Delete failed', err.message);
      }
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-rose-600" />
            Academic Departments
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Step 1: Set up college faculties and engineering departments before assigning rooms & faculty.
          </p>
        </div>

        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-2 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Add Department</span>
          </button>
        )}
      </div>

      {/* Add / Edit Form Modal or Inline Card */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="bg-slate-50 p-5 rounded-2xl border border-rose-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Department' : 'Create New Department'}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className="text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department Code *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. CSE, IT, MECH, ECE"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs uppercase focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Full Department Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Computer Science & Engineering"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Assign Head of Department (HOD)
              </label>
              <select
                value={hodFacultyId}
                onChange={(e) => setHodFacultyId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                <option value="">-- Select Faculty Member --</option>
                {facultyUsers.map((fac) => (
                  <option key={fac.id} value={fac.id}>
                    {fac.fullName} ({fac.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description / Specialization
              </label>
              <input
                type="text"
                placeholder="e.g. Software, Cloud & AI Division"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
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
              <span>{saving ? 'Saving...' : 'Save Department'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Departments Table / Cards */}
      {departments.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No departments added yet</p>
          <p className="text-xs text-slate-400 mt-0.5">Click &quot;Add Department&quot; above to create your first department.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => {
            const hod = facultyUsers.find((f) => f.id === dept.hodFacultyId);
            return (
              <div
                key={dept.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-extrabold tracking-wider border border-rose-200">
                      {dept.code}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => startEdit(dept)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                        title="Edit Department"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(dept.id, dept.name)}
                        className="p-1.5 rounded-lg text-rose-400 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                        title="Delete Department"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-bold text-slate-900 text-sm mt-3">{dept.name}</h3>
                  {dept.description && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{dept.description}</p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="flex items-center gap-1 truncate">
                    <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">HOD: {hod ? hod.fullName : 'Not assigned'}</span>
                  </span>
                  <span className="text-[10px] text-slate-400">ID: {dept.id.substring(0, 8)}...</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
