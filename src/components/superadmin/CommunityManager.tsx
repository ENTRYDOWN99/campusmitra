import React, { useEffect, useState } from 'react';
import {
  Users,
  Plus,
  Edit2,
  Check,
  X,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import type { Community, User } from '../../types';
import { communityChatService, randomHex } from '../../services/communityChatService';
import { dbService } from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { RoleBadge } from '../common/RoleBadge';

export const CommunityManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();

  const [communities, setCommunities] = useState<Community[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [adminIds, setAdminIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const unsubComms = communityChatService.subscribeCommunities((docs) => {
      setCommunities(docs);
    }, true);
    const unsubUsers = dbService.onCollectionSnapshot('users', (docs) => {
      setUsers(docs as User[]);
    });
    return () => {
      unsubComms();
      unsubUsers();
    };
  }, []);

  const resetForm = () => {
    setIsEditing(false);
    setEditingId(null);
    setName('');
    setDescription('');
    setAdminIds([]);
    setIsActive(true);
  };

  const startCreate = () => {
    resetForm();
    if (currentUser) setAdminIds([currentUser.id]);
    setIsEditing(true);
  };

  const startEdit = (c: Community) => {
    setEditingId(c.id);
    setName(c.name);
    setDescription(c.description);
    setAdminIds(c.adminIds || []);
    setIsActive(c.isActive);
    setIsEditing(true);
  };

  const toggleAdminId = (uid: string) => {
    setAdminIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !name.trim()) return;

    setSaving(true);
    try {
      const id = editingId || `comm_${randomHex(6)}`;
      await communityChatService.saveCommunity(currentUser, {
        id,
        name: name.trim(),
        description: description.trim(),
        adminIds,
        isActive,
      });
      addToast('success', editingId ? 'Community Updated' : 'Community Created', `${name.trim()} saved.`);
      resetForm();
    } catch (err: any) {
      addToast('error', 'Save Failed', err?.message || 'Unable to save community.');
    } finally {
      setSaving(false);
    }
  };

  const candidateAdmins = users.filter(
    (u) => u.isActive && u.role !== 'STUDENT'
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-violet-600" />
            Community Chat Spaces
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create anonymous event-idea communities and assign which admins or faculty moderate each space.
          </p>
        </div>

        {!isEditing && (
          <button
            type="button"
            onClick={startCreate}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Community</span>
          </button>
        )}
      </div>

      {isEditing && (
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-2xl border border-violet-200 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Community' : 'Create Community'}
            </h3>
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Community Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Campus Events & Cultural Ideas"
                className="w-full min-h-[44px] px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <div className="text-xs font-semibold text-slate-800">Active Status</div>
                <div className="text-[11px] text-slate-500">Visible to students and faculty</div>
              </div>
              <button
                type="button"
                onClick={() => setIsActive(!isActive)}
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center"
              >
                {isActive ? (
                  <ToggleRight className="w-7 h-7 text-violet-600" />
                ) : (
                  <ToggleLeft className="w-7 h-7 text-slate-400" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what kind of event ideas students should pitch here..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">
              Assigned Community Admins ({adminIds.length} selected)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {candidateAdmins.map((u) => {
                const checked = adminIds.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className={`min-h-[44px] flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      checked
                        ? 'bg-violet-50 border-violet-300 text-violet-950 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAdminId(u.id)}
                        className="rounded text-violet-600 focus:ring-violet-500 w-4 h-4"
                      />
                      <span className="truncate">{u.fullName}</span>
                    </div>
                    <RoleBadge role={u.role} size="sm" />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-xs font-semibold disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Community'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Existing Communities */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {communities.map((c) => (
          <div
            key={c.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{c.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{c.description}</p>
              </div>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                  c.isActive
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }`}
              >
                {c.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>

            <div className="text-xs text-slate-600">
              <span className="font-semibold">Moderators: </span>
              {c.adminIds.length === 0
                ? 'Super Admin only'
                : c.adminIds
                    .map((id) => users.find((u) => u.id === id)?.fullName || id)
                    .join(', ')}
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => startEdit(c)}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit & Assign Admins</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
