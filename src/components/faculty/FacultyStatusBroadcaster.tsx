import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  MapPin,
  Radio,
} from 'lucide-react';
import { facultyService } from '../../services/facultyService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { FacultyAvailabilityStatus, FacultyStatus } from '../../types';

interface FacultyStatusBroadcasterProps {
  facultyId: string;
}

export const FacultyStatusBroadcaster: React.FC<FacultyStatusBroadcasterProps> = ({ facultyId }) => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();

  const [currentStatus, setCurrentStatus] = useState<FacultyStatus | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<FacultyAvailabilityStatus>('AVAILABLE');
  const [returnTime, setReturnTime] = useState<string>('Available now');
  const [locationText, setLocationText] = useState<string>('Room 304 (HOD Cabin)');
  const [broadcasting, setBroadcasting] = useState(false);

  useEffect(() => {
    const unsub = facultyService.subscribeStatus(facultyId, (statusData) => {
      if (statusData) {
        setCurrentStatus(statusData);
        setSelectedStatus(statusData.status);
        setReturnTime(statusData.returnTime || 'Available now');
        setLocationText(statusData.locationText || 'Faculty Cabin');
      }
    });

    return () => unsub();
  }, [facultyId]);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setBroadcasting(true);
    try {
      await facultyService.updateStatus(
        facultyId,
        selectedStatus,
        returnTime,
        locationText,
        currentUser?.id || facultyId
      );

      addToast(
        'success',
        'Status Broadcast Live',
        `Students now see your status as "${selectedStatus}" at ${locationText}.`
      );
    } catch (err: any) {
      addToast('error', 'Status Update Failed', err.message);
    } finally {
      setBroadcasting(false);
    }
  };

  const statusConfigs = [
    {
      value: 'AVAILABLE' as const,
      label: 'Available (Queue Open)',
      desc: 'Students can join your live virtual queue (Path 1)',
      pillBg: 'bg-emerald-50 text-emerald-800 border-emerald-300',
      activeRing: 'ring-emerald-500 bg-emerald-50/80 border-emerald-400',
      dotColor: 'bg-emerald-500 animate-pulse',
    },
    {
      value: 'BUSY' as const,
      label: 'Busy / In Meeting',
      desc: 'Queue is closed; students book appointment slots (Path 2)',
      pillBg: 'bg-amber-50 text-amber-800 border-amber-300',
      activeRing: 'ring-amber-500 bg-amber-50/80 border-amber-400',
      dotColor: 'bg-amber-500',
    },
    {
      value: 'IN_CLASS' as const,
      label: 'Conducting Lecture / Lab',
      desc: 'In classroom or computing lab; appointments only',
      pillBg: 'bg-purple-50 text-purple-800 border-purple-300',
      activeRing: 'ring-purple-500 bg-purple-50/80 border-purple-400',
      dotColor: 'bg-purple-500',
    },
    {
      value: 'ON_LEAVE' as const,
      label: 'On Leave / Out of Campus',
      desc: 'Unavailable for consultations today',
      pillBg: 'bg-slate-100 text-slate-800 border-slate-300',
      activeRing: 'ring-slate-500 bg-slate-100 border-slate-400',
      dotColor: 'bg-slate-400',
    },
  ];

  return (
    <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4 text-emerald-600 animate-pulse" />
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Live Presence Broadcaster
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900 mt-1">
            Broadcast Your Campus Availability
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Your status propagates in real time to the student directory via Firestore onSnapshot.
          </p>
        </div>

        {currentStatus && (
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-50 border border-slate-200 text-xs self-start sm:self-auto">
            <span className="text-slate-400">Current Broadcast:</span>
            <span className="font-bold text-slate-900">{currentStatus.status}</span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-600">{currentStatus.locationText}</span>
          </div>
        )}
      </div>

      <form onSubmit={handleBroadcast} className="space-y-6">
        {/* Status Option Radios */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-3">
            1. Select Availability Mode
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {statusConfigs.map((cfg) => {
              const isSelected = selectedStatus === cfg.value;
              return (
                <div
                  key={cfg.value}
                  onClick={() => setSelectedStatus(cfg.value)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? `ring-2 shadow-xs ${cfg.activeRing}`
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-900">
                      <span className={`w-2.5 h-2.5 rounded-full ${cfg.dotColor}`} />
                      {cfg.label}
                    </span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed mt-1">{cfg.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Location & Return Time */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span>Current Location / Venue *</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Room 304 (HOD Cabin), CS Lab 1, Auditorium"
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
            />
            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['HOD Cabin 304', 'Lab 102', 'Lecture Hall 3', 'Library'].map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocationText(loc)}
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                >
                  + {loc}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Return / Available Time *</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Available now, Until 4:30 PM, Returning at 2:15 PM"
              value={returnTime}
              onChange={(e) => setReturnTime(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
            />
            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {['Available now', 'Until 4:00 PM', 'In 15 mins', 'At 2:30 PM'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setReturnTime(t)}
                  className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
                >
                  + {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Path routing logic: Available = Virtual Queue; Busy/In-Class = Appointment Booking
          </span>

          <button
            type="submit"
            disabled={broadcasting}
            className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-500/20 transition-all disabled:opacity-50"
          >
            <Radio className="w-4 h-4" />
            <span>{broadcasting ? 'Broadcasting...' : 'Broadcast Live Status'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
