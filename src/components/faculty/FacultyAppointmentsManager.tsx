import React, { useState, useEffect } from 'react';
import {
  CalendarCheck,
  Check,
  X,
  Clock,
  Calendar,
  CheckCircle2,
  CalendarDays,
} from 'lucide-react';
import { facultyService } from '../../services/facultyService';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import type { Appointment, AppointmentStatus } from '../../types';

interface FacultyAppointmentsManagerProps {
  facultyId: string;
}

export const FacultyAppointmentsManager: React.FC<FacultyAppointmentsManagerProps> = ({
  facultyId,
}) => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reschedulingId, setReschedulingId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState<string>('');
  const [rescheduleNote, setRescheduleNote] = useState<string>('');

  useEffect(() => {
    const unsub = facultyService.subscribeFacultyAppointments(facultyId, (appts) => {
      setAppointments(appts);
    });

    return () => unsub();
  }, [facultyId]);

  const pendingAppts = appointments.filter((a) => a.status === 'PENDING');
  const upcomingAppts = appointments.filter((a) => a.status === 'ACCEPTED');

  const handleRespond = async (
    appt: Appointment,
    status: AppointmentStatus,
    note?: string,
    newSlot?: string
  ) => {
    try {
      await facultyService.respondAppointment(
        appt.id,
        status,
        appt.studentId,
        currentUser?.fullName || 'Faculty Member',
        note,
        newSlot
      );

      addToast(
        'success',
        `Appointment ${status}`,
        `Updated consultation status for ${appt.studentName}.`
      );
      setReschedulingId(null);
    } catch (err: any) {
      addToast('error', 'Update Failed', err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Header */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
              Path 2: Appointment Requests
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900 mt-1">
            Faculty Consultation Schedule
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage booked slots when busy. Double-booking prevention is enforced server-side.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 font-bold border border-amber-200">
            {pendingAppts.length} Pending
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
            {upcomingAppts.length} Confirmed
          </span>
        </div>
      </div>

      {/* Pending Requests Section */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs">
        <h3 className="font-bold text-slate-900 text-base mb-4 flex items-center gap-2">
          <Clock className="w-4 h-4 text-amber-600" />
          Pending Appointment Requests ({pendingAppts.length})
        </h3>

        {pendingAppts.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No pending appointment requests.</p>
        ) : (
          <div className="space-y-4">
            {pendingAppts.map((appt) => (
              <div
                key={appt.id}
                className="p-5 rounded-2xl border border-amber-200/80 bg-amber-50/30 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{appt.studentName}</span>
                    <span className="text-xs text-slate-500">• {appt.durationMinutes} mins slot</span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-amber-900 font-medium mt-1">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-amber-700" />
                      {new Date(appt.slotDateTime).toLocaleDateString()}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-amber-700" />
                      {new Date(appt.slotDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 mt-2 bg-white p-2.5 rounded-xl border border-amber-200/60">
                    <strong className="text-slate-800">Reason:</strong> {appt.reason}
                  </p>
                </div>

                {/* Reschedule Popover or Action Buttons */}
                {reschedulingId === appt.id ? (
                  <div className="bg-white p-3.5 rounded-2xl border border-slate-300 shadow-md space-y-2 max-w-sm">
                    <div className="text-xs font-bold text-slate-800">Propose Alternative Time</div>
                    <input
                      type="datetime-local"
                      required
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                    <input
                      type="text"
                      placeholder="Note to student (e.g. Free after 3 PM)"
                      value={rescheduleNote}
                      onChange={(e) => setRescheduleNote(e.target.value)}
                      className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-teal-500"
                    />
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => setReschedulingId(null)}
                        className="text-xs px-2.5 py-1 text-slate-500"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() =>
                          handleRespond(appt, 'RESCHEDULED', rescheduleNote, rescheduleDate)
                        }
                        className="text-xs px-3 py-1 bg-teal-600 text-white rounded-lg font-semibold"
                      >
                        Send Proposal
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 self-end md:self-center">
                    <button
                      onClick={() => handleRespond(appt, 'ACCEPTED')}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>

                    <button
                      onClick={() => {
                        setReschedulingId(appt.id);
                        setRescheduleDate(appt.slotDateTime);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors"
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      <span>Suggest Other Time</span>
                    </button>

                    <button
                      onClick={() => handleRespond(appt, 'REJECTED', 'Faculty unavailable at this time.')}
                      className="p-2 text-slate-400 hover:text-rose-600 rounded-xl transition-colors"
                      title="Decline"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmed / Upcoming Meetings */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs">
        <h3 className="font-bold text-slate-900 text-base mb-4 flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-emerald-600" />
          Confirmed Consultation Schedule ({upcomingAppts.length})
        </h3>

        {upcomingAppts.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No upcoming confirmed appointments.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingAppts.map((appt) => (
              <div
                key={appt.id}
                className="p-5 rounded-2xl border border-emerald-200 bg-emerald-50/20 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 text-sm">{appt.studentName}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      Confirmed
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 mt-2 space-y-1">
                    <div className="flex items-center gap-1.5 font-medium text-slate-800">
                      <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{new Date(appt.slotDateTime).toLocaleString()}</span>
                    </div>
                    <div className="text-xs text-slate-500 bg-white p-2 rounded-lg border border-slate-200 mt-2">
                      {appt.reason}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-emerald-100 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">{appt.durationMinutes} mins meeting</span>
                  <button
                    onClick={() => handleRespond(appt, 'COMPLETED')}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-colors"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Mark Completed</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
