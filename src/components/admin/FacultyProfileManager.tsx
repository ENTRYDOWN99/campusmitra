import React, { useState } from 'react';
import { UserCheck, Plus, Trash2, Edit2, Check, X, MapPin, Clock } from 'lucide-react';
import type { FacultyProfile, User, Department, Room, Subject } from '../../types';
import { useToast } from '../../context/ToastContext';

interface FacultyProfileManagerProps {
  facultyProfiles: FacultyProfile[];
  facultyUsers: User[];
  departments: Department[];
  rooms: Room[];
  subjects: Subject[];
  onSave: (profile: Omit<FacultyProfile, 'createdAt' | 'updatedAt'>) => Promise<any>;
  onDelete: (id: string) => Promise<any>;
}

export const FacultyProfileManager: React.FC<FacultyProfileManagerProps> = ({
  facultyProfiles,
  facultyUsers,
  departments,
  rooms,
  subjects,
  onSave,
  onDelete,
}) => {
  const { addToast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form fields
  const [selectedUserId, setSelectedUserId] = useState('');
  const [designation, setDesignation] = useState('Assistant Professor');
  const [departmentId, setDepartmentId] = useState('');
  const [cabinRoomId, setCabinRoomId] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([]);
  const [bio, setBio] = useState('');
  const [consultationHours, setConsultationHours] = useState('Mon-Thu: 2:00 PM - 4:00 PM');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setSelectedUserId('');
    setDesignation('Assistant Professor');
    setDepartmentId(departments[0]?.id || '');
    setCabinRoomId(rooms.find((r) => r.type === 'CABIN')?.id || rooms[0]?.id || '');
    setSelectedSubjects([]);
    setBio('');
    setConsultationHours('Mon-Thu: 2:00 PM - 4:00 PM');
    setIsAdding(false);
    setEditingId(null);
  };

  const startEdit = (prof: FacultyProfile) => {
    setEditingId(prof.id);
    setSelectedUserId(prof.id);
    setDesignation(prof.designation);
    setDepartmentId(prof.departmentId);
    setCabinRoomId(prof.cabinRoomId);
    setSelectedSubjects(prof.subjectsTaught || []);
    setBio(prof.bio || '');
    setConsultationHours(prof.consultationHours || 'Mon-Thu: 2:00 PM - 4:00 PM');
    setIsAdding(true);
  };

  const toggleSubject = (subId: string) => {
    setSelectedSubjects((prev) =>
      prev.includes(subId) ? prev.filter((id) => id !== subId) : [...prev, subId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUserId = editingId || selectedUserId;
    if (!targetUserId || !departmentId || !cabinRoomId) {
      addToast('warning', 'Validation', 'Faculty member, department, and cabin room are required.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        id: targetUserId,
        designation: designation.trim(),
        departmentId,
        cabinRoomId,
        subjectsTaught: selectedSubjects,
        bio: bio.trim(),
        consultationHours: consultationHours.trim(),
      });

      const user = facultyUsers.find((u) => u.id === targetUserId);
      addToast(
        'success',
        editingId ? 'Faculty Profile Updated' : 'Faculty Profile Configured',
        `Profile for ${user ? user.fullName : targetUserId} is live on Faculty Finder.`
      );
      resetForm();
    } catch (err: any) {
      addToast('error', 'Failed to save faculty profile', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (confirm(`Are you sure you want to remove the faculty profile for ${name}?`)) {
      try {
        await onDelete(id);
        addToast('info', 'Profile Removed', `${name} was removed from Faculty Finder.`);
      } catch (err: any) {
        addToast('error', 'Delete failed', err.message);
      }
    }
  };

  // Available faculty users who don't have a profile yet (unless editing)
  const availableUsers = facultyUsers.filter(
    (u) => editingId === u.id || !facultyProfiles.some((p) => p.id === u.id)
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-rose-600" />
            Faculty Profiles & Cabin Allocation
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Step 5: Map professors to cabins, departments, consultation hours, and subjects for Faculty Finder.
          </p>
        </div>

        {!isAdding && (
          <button
            onClick={() => {
              if (departments.length === 0 || rooms.length === 0) {
                addToast('warning', 'Setup Order', 'Please create departments and rooms/cabins first.');
                return;
              }
              if (availableUsers.length === 0) {
                addToast('info', 'All Assigned', 'All registered faculty accounts already have profiles configured.');
                return;
              }
              setSelectedUserId(availableUsers[0].id);
              setDepartmentId(availableUsers[0].departmentId || departments[0].id);
              setCabinRoomId(rooms.find((r) => r.type === 'CABIN')?.id || rooms[0].id);
              setIsAdding(true);
            }}
            className="flex items-center gap-2 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Map Faculty Member</span>
          </button>
        )}
      </div>

      {/* Add / Edit Form */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="bg-slate-50 p-5 rounded-2xl border border-rose-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Faculty Profile' : 'Configure Faculty Profile'}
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
                Faculty User Account *
              </label>
              {editingId ? (
                <div className="px-3 py-2 bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold">
                  {facultyUsers.find((u) => u.id === editingId)?.fullName}
                </div>
              ) : (
                <select
                  required
                  value={selectedUserId}
                  onChange={(e) => {
                    setSelectedUserId(e.target.value);
                    const matchedUser = facultyUsers.find((u) => u.id === e.target.value);
                    if (matchedUser?.departmentId) {
                      setDepartmentId(matchedUser.departmentId);
                    }
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
                >
                  <option value="">-- Select Faculty User --</option>
                  {availableUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.email})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Academic Designation *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Professor & HOD, Associate Professor"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Allocated Cabin / Room *
              </label>
              <select
                required
                value={cabinRoomId}
                onChange={(e) => setCabinRoomId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                <option value="">-- Select Room/Cabin --</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    Room {r.roomNumber} ({r.type}) - {r.building} (Floor {r.floor})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Consultation Hours
              </label>
              <input
                type="text"
                placeholder="e.g. Mon-Thu: 2:00 PM - 4:00 PM"
                value={consultationHours}
                onChange={(e) => setConsultationHours(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Subjects Taught Multi-select */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Subjects Taught (Select all that apply)
            </label>
            {subjects.length === 0 ? (
              <p className="text-xs text-slate-400">No subjects created yet. (Step 3)</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 bg-white p-3 rounded-xl border border-slate-300 max-h-40 overflow-y-auto">
                {subjects.map((sub) => {
                  const isChecked = selectedSubjects.includes(sub.id);
                  return (
                    <label
                      key={sub.id}
                      className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                        isChecked
                          ? 'bg-rose-50/70 border-rose-300 text-rose-900 font-semibold'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSubject(sub.id)}
                        className="rounded text-rose-600 focus:ring-rose-500 w-3.5 h-3.5"
                      />
                      <span className="truncate">{sub.code}: {sub.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Short Bio & Research Areas
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Specializing in Distributed Systems, Cloud Architecture, and Database Design."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />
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
              <span>{saving ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Faculty Profiles Cards */}
      {facultyProfiles.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <UserCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No faculty profiles configured</p>
          <p className="text-xs text-slate-400 mt-0.5">
            Click &quot;Map Faculty Member&quot; to assign cabins and subject responsibilities.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {facultyProfiles.map((prof) => {
            const user = facultyUsers.find((u) => u.id === prof.id);
            const dept = departments.find((d) => d.id === prof.departmentId);
            const cabin = rooms.find((r) => r.id === prof.cabinRoomId);
            const taughtSubjects = subjects.filter((s) => prof.subjectsTaught?.includes(s.id));

            return (
              <div
                key={prof.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900 text-base">
                          {user ? user.fullName : prof.id}
                        </h3>
                        {user?.isHOD && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">
                            HOD
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-rose-700 mt-0.5">{prof.designation}</p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => startEdit(prof)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        title="Edit Profile"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(prof.id, user ? user.fullName : prof.id)}
                        className="p-1.5 rounded-lg text-rose-400 hover:text-rose-700 hover:bg-rose-50"
                        title="Delete Profile"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600 bg-slate-50 p-2 rounded-xl">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate font-medium">
                        {cabin ? `Room ${cabin.roomNumber} (${cabin.building})` : 'Cabin N/A'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-slate-600 bg-slate-50 p-2 rounded-xl">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{prof.consultationHours || 'Regular hours'}</span>
                    </div>
                  </div>

                  {prof.bio && (
                    <p className="text-xs text-slate-500 mt-3 leading-relaxed line-clamp-2">
                      {prof.bio}
                    </p>
                  )}

                  {taughtSubjects.length > 0 && (
                    <div className="mt-3">
                      <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                        Subjects Taught:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {taughtSubjects.map((s) => (
                          <span
                            key={s.id}
                            className="text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200"
                          >
                            {s.code}: {s.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{dept ? `${dept.code} - ${dept.name}` : 'No Department'}</span>
                  <span className="text-emerald-600 font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Live Status Synced
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
