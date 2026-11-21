import React, { useState } from 'react';
import { BookOpen, Plus, Trash2, Edit2, Check, X } from 'lucide-react';
import type { Subject, Department } from '../../types';
import { useToast } from '../../context/ToastContext';

interface SubjectManagerProps {
  subjects: Subject[];
  departments: Department[];
  onSave: (subject: Omit<Subject, 'createdAt' | 'updatedAt'>) => Promise<any>;
  onDelete: (id: string) => Promise<any>;
}

export const SubjectManager: React.FC<SubjectManagerProps> = ({
  subjects,
  departments,
  onSave,
  onDelete,
}) => {
  const { addToast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterDept, setFilterDept] = useState<string>('ALL');

  // Form fields
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [semester, setSemester] = useState<number>(1);
  const [credits, setCredits] = useState<number>(4);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setCode('');
    setName('');
    setDepartmentId(departments[0]?.id || '');
    setSemester(1);
    setCredits(4);
    setIsAdding(false);
    setEditingId(null);
  };

  const startEdit = (sub: Subject) => {
    setEditingId(sub.id);
    setCode(sub.code);
    setName(sub.name);
    setDepartmentId(sub.departmentId);
    setSemester(sub.semester);
    setCredits(sub.credits);
    setIsAdding(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim() || !departmentId) {
      addToast('warning', 'Validation', 'Subject code, title and department are required.');
      return;
    }

    setSaving(true);
    try {
      const id = editingId || `sub_${code.trim().toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now()}`;
      await onSave({
        id,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        departmentId,
        semester: Number(semester),
        credits: Number(credits),
      });

      addToast(
        'success',
        editingId ? 'Subject Updated' : 'Subject Created',
        `${name} (${code.toUpperCase()}) saved successfully.`
      );
      resetForm();
    } catch (err: any) {
      addToast('error', 'Failed to save subject', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, subName: string) => {
    if (confirm(`Are you sure you want to delete subject ${subName}?`)) {
      try {
        await onDelete(id);
        addToast('info', 'Subject Deleted', `${subName} was removed.`);
      } catch (err: any) {
        addToast('error', 'Delete failed', err.message);
      }
    }
  };

  const filteredSubjects = filterDept === 'ALL'
    ? subjects
    : subjects.filter((s) => s.departmentId === filterDept);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-rose-600" />
            Curriculum Subjects
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Step 3: Define semester subjects before assigning teaching responsibilities to faculty.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {departments.length > 0 && (
            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} - {d.name}
                </option>
              ))}
            </select>
          )}

          {!isAdding && (
            <button
              onClick={() => {
                if (departments.length === 0) {
                  addToast('warning', 'Setup Order', 'Please create at least one department first.');
                  return;
                }
                setDepartmentId(departments[0].id);
                setIsAdding(true);
              }}
              className="flex items-center gap-2 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Subject</span>
            </button>
          )}
        </div>
      </div>

      {/* Add / Edit Form */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="bg-slate-50 p-5 rounded-2xl border border-rose-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Subject' : 'Add New Curriculum Subject'}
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
                Subject Code *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. CS401, IT302"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs uppercase focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subject Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Distributed Systems & Cloud Computing"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department *
              </label>
              <select
                required
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                <option value="">-- Select Department --</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.code} - {dept.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Semester (1 - 8)
              </label>
              <input
                type="number"
                min={1}
                max={8}
                required
                value={semester}
                onChange={(e) => setSemester(parseInt(e.target.value) || 1)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Credits
              </label>
              <input
                type="number"
                min={1}
                max={10}
                required
                value={credits}
                onChange={(e) => setCredits(parseInt(e.target.value) || 1)}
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
              <span>{saving ? 'Saving...' : 'Save Subject'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Subjects Cards / Table */}
      {filteredSubjects.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No subjects found</p>
          <p className="text-xs text-slate-400 mt-0.5">Click &quot;Add Subject&quot; above to create a new subject.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSubjects.map((sub) => {
            const dept = departments.find((d) => d.id === sub.departmentId);
            return (
              <div
                key={sub.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-extrabold tracking-wider border border-indigo-200">
                      {sub.code}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => startEdit(sub)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        title="Edit Subject"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(sub.id, sub.name)}
                        className="p-1.5 rounded-lg text-rose-400 hover:text-rose-700 hover:bg-rose-50"
                        title="Delete Subject"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <h3 className="font-bold text-slate-900 text-sm mt-3">{sub.name}</h3>
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      Sem {sub.semester}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {sub.credits} Credits
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-medium text-slate-700">{dept ? dept.name : 'Unknown Dept'}</span>
                  <span className="text-[10px] text-slate-400">ID: {sub.id.substring(0, 8)}...</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
