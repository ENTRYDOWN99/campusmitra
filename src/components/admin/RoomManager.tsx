import React, { useState } from 'react';
import { DoorClosed, Plus, Trash2, Edit2, Check, X, Filter } from 'lucide-react';
import type { Room, Department } from '../../types';
import { useToast } from '../../context/ToastContext';

interface RoomManagerProps {
  rooms: Room[];
  departments: Department[];
  onSave: (room: Omit<Room, 'createdAt' | 'updatedAt'>) => Promise<any>;
  onDelete: (id: string) => Promise<any>;
}

export const RoomManager: React.FC<RoomManagerProps> = ({
  rooms,
  departments,
  onSave,
  onDelete,
}) => {
  const { addToast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>('ALL');

  // Form fields
  const [roomNumber, setRoomNumber] = useState('');
  const [building, setBuilding] = useState('');
  const [floor, setFloor] = useState<number>(1);
  const [departmentId, setDepartmentId] = useState('');
  const [type, setType] = useState<Room['type']>('CABIN');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setRoomNumber('');
    setBuilding('');
    setFloor(1);
    setDepartmentId('');
    setType('CABIN');
    setName('');
    setIsAdding(false);
    setEditingId(null);
  };

  const startEdit = (room: Room) => {
    setEditingId(room.id);
    setRoomNumber(room.roomNumber);
    setBuilding(room.building);
    setFloor(room.floor);
    setDepartmentId(room.departmentId || '');
    setType(room.type);
    setName(room.name || '');
    setIsAdding(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomNumber.trim() || !building.trim()) {
      addToast('warning', 'Validation', 'Room number and building name are required.');
      return;
    }

    setSaving(true);
    try {
      const id = editingId || `room_${type.toLowerCase()}_${roomNumber.trim().replace(/[^a-z0-9]/gi, '_')}_${Date.now()}`;
      await onSave({
        id,
        roomNumber: roomNumber.trim(),
        building: building.trim(),
        floor: Number(floor),
        departmentId: departmentId || undefined,
        type,
        name: name.trim() || undefined,
      });

      addToast(
        'success',
        editingId ? 'Room Updated' : 'Room Added',
        `${type} ${roomNumber} saved successfully.`
      );
      resetForm();
    } catch (err: any) {
      addToast('error', 'Failed to save room', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, roomNo: string) => {
    if (confirm(`Are you sure you want to remove Room ${roomNo}?`)) {
      try {
        await onDelete(id);
        addToast('info', 'Room Deleted', `Room ${roomNo} was removed.`);
      } catch (err: any) {
        addToast('error', 'Delete failed', err.message);
      }
    }
  };

  const filteredRooms = filterType === 'ALL'
    ? rooms
    : rooms.filter((r) => r.type === filterType);

  const getTypeBadge = (t: Room['type']) => {
    switch (t) {
      case 'CABIN':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'CLASSROOM':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'LAB':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'OFFICE':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <DoorClosed className="w-5 h-5 text-rose-600" />
            Rooms & Faculty Cabins
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Step 2: Add faculty cabins, lecture halls, and labs. Faculty Finder requires cabin mapping.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Type Filter */}
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400 ml-1.5" />
            {(['ALL', 'CABIN', 'CLASSROOM', 'LAB', 'OFFICE'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-2 py-1 rounded-lg font-medium transition-colors ${
                  filterType === t
                    ? 'bg-rose-100 text-rose-800 font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {!isAdding && (
            <button
              onClick={() => setIsAdding(true)}
              className="flex items-center gap-2 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>Add Room/Cabin</span>
            </button>
          )}
        </div>
      </div>

      {/* Add / Edit Form */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="bg-slate-50 p-5 rounded-2xl border border-rose-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              {editingId ? 'Edit Room / Cabin' : 'Add New Room / Cabin'}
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
                Room Number / Code *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. 304, Lab-102, C-21"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Building Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Academic Block A, CS Wing"
                value={building}
                onChange={(e) => setBuilding(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Floor Number
              </label>
              <input
                type="number"
                min={0}
                max={15}
                required
                value={floor}
                onChange={(e) => setFloor(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Room Purpose / Type *
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as Room['type'])}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                <option value="CABIN">Faculty Cabin</option>
                <option value="CLASSROOM">Classroom / Lecture Hall</option>
                <option value="LAB">Laboratory</option>
                <option value="OFFICE">Administrative Office</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Associated Department
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                <option value="">-- General / Common --</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.code} - {dept.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Custom Name / Description
              </label>
              <input
                type="text"
                placeholder="e.g. HOD Cabin, IoT Lab"
                value={name}
                onChange={(e) => setName(e.target.value)}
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
              <span>{saving ? 'Saving...' : 'Save Room'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Rooms Table / Cards */}
      {filteredRooms.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-slate-300">
          <DoorClosed className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No rooms found for this filter</p>
          <p className="text-xs text-slate-400 mt-0.5">Click &quot;Add Room/Cabin&quot; to configure a new room.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredRooms.map((room) => {
            const dept = departments.find((d) => d.id === room.departmentId);
            return (
              <div
                key={room.id}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${getTypeBadge(room.type)}`}>
                      {room.type}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => startEdit(room)}
                        className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                        title="Edit Room"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(room.id, room.roomNumber)}
                        className="p-1 rounded-md text-rose-400 hover:text-rose-700 hover:bg-rose-50"
                        title="Delete Room"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="text-xl font-black text-slate-900 mt-2">
                    Room {room.roomNumber}
                  </div>
                  {room.name && (
                    <div className="text-xs font-semibold text-slate-700 mt-0.5">{room.name}</div>
                  )}
                  <div className="text-xs text-slate-500 mt-1">
                    {room.building} • Floor {room.floor}
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
                  <span>{dept ? dept.code : 'Common'}</span>
                  <span className="text-[10px] text-slate-400">ID: {room.id.substring(0, 8)}...</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
