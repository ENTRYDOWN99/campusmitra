import React, { useState, useEffect } from 'react';
import {
  Compass,
  Search,
  MapPin,
  Clock,
  Users,
  Calendar,
  Star,
  X,
} from 'lucide-react';
import { useCollegeSetup } from '../../hooks/useCollegeSetup';
import { facultyService } from '../../services/facultyService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { StudentQueueTicket } from './StudentQueueTicket';
import { SetupIncompleteBanner } from '../common/SetupIncompleteBanner';
import { FeedbackModal } from '../common/FeedbackModal';
import type { FacultyStatus, QueueEntry, Appointment, FacultyProfile } from '../../types';

export const StudentFacultyFinder: React.FC = () => {
  const { currentUser } = useAuth();
  const { addToast } = useToast();
  const { setupStatus, facultyProfiles, users, departments, rooms, subjects } = useCollegeSetup();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState<string>('ALL');

  // Real-time faculty statuses map
  const [statusesMap, setStatusesMap] = useState<Record<string, FacultyStatus>>({});

  // Real-time student active queue ticket
  const [activeQueueEntry, setActiveQueueEntry] = useState<QueueEntry | null>(null);
  const [aheadCount, setAheadCount] = useState<number>(0);

  // Student booked appointments
  const [myAppointments, setMyAppointments] = useState<Appointment[]>([]);

  // Modals
  const [joiningFaculty, setJoiningFaculty] = useState<FacultyProfile | null>(null);
  const [queueNotes, setQueueNotes] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  // Appointment Modal
  const [bookingFaculty, setBookingFaculty] = useState<FacultyProfile | null>(null);
  const [appointmentSlot, setAppointmentSlot] = useState('');
  const [appointmentReason, setAppointmentReason] = useState('');
  const [isBooking, setIsBooking] = useState(false);

  // Feedback Modal
  const [feedbackTarget, setFeedbackTarget] = useState<{
    type: 'QUEUE' | 'APPOINTMENT';
    facultyId: string;
    facultyName: string;
  } | null>(null);

  // 1. Subscribe to all faculty live statuses
  useEffect(() => {
    const unsub = facultyService.subscribeAllFacultyStatuses((statuses) => {
      const map: Record<string, FacultyStatus> = {};
      statuses.forEach((s) => {
        map[s.id] = s;
      });
      setStatusesMap(map);
    });

    return () => unsub();
  }, []);

  // 2. Subscribe to current student's active queue ticket
  useEffect(() => {
    if (!currentUser) return;
    const unsub = facultyService.subscribeStudentActiveQueue(currentUser.id, (entry) => {
      setActiveQueueEntry(entry);
    });

    return () => unsub();
  }, [currentUser]);

  // 3. Compute ahead count if student is waiting in queue
  useEffect(() => {
    if (!activeQueueEntry || activeQueueEntry.status !== 'WAITING') {
      return;
    }

    const unsub = facultyService.subscribeFacultyQueue(activeQueueEntry.facultyId, (entries) => {
      const waitingAhead = entries.filter(
        (e) => e.status === 'WAITING' && e.tokenNumber < activeQueueEntry.tokenNumber
      );
      setAheadCount(waitingAhead.length);
    });

    return () => unsub();
  }, [activeQueueEntry]);

  // 4. Subscribe to student's appointments
  useEffect(() => {
    if (!currentUser) return;
    const unsub = facultyService.subscribeStudentAppointments(currentUser.id, (appts) => {
      setMyAppointments(appts);
    });

    return () => unsub();
  }, [currentUser]);

  const handleJoinQueue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joiningFaculty || !currentUser) return;

    setIsJoining(true);
    try {
      const res = await facultyService.joinVirtualQueue(
        joiningFaculty.id,
        currentUser.id,
        currentUser.fullName,
        currentUser.studentRollNo,
        queueNotes
      );

      if (res.success && res.entry) {
        addToast(
          'success',
          `Token #${res.entry.tokenNumber} Generated!`,
          'You are now in the virtual queue. Keep this tab open to receive your live call alert.'
        );
        setJoiningFaculty(null);
        setQueueNotes('');
      } else {
        addToast('error', 'Cannot Join Queue', res.error || 'Failed to join queue.');
      }
    } catch (err: any) {
      addToast('error', 'Queue Error', err.message);
    } finally {
      setIsJoining(false);
    }
  };

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingFaculty || !currentUser) return;

    if (!appointmentSlot || !appointmentReason.trim()) {
      addToast('warning', 'Validation', 'Please select a date/time slot and consultation reason.');
      return;
    }

    setIsBooking(true);
    try {
      const res = await facultyService.bookAppointment(
        bookingFaculty.id,
        currentUser.id,
        currentUser.fullName,
        appointmentSlot,
        20,
        appointmentReason.trim()
      );

      if (res.success) {
        addToast(
          'success',
          'Appointment Requested',
          'Your appointment request was submitted. You will be notified when the professor responds.'
        );
        setBookingFaculty(null);
        setAppointmentSlot('');
        setAppointmentReason('');
      } else {
        addToast('error', 'Slot Unavailable', res.error || 'Failed to book slot.');
      }
    } catch (err: any) {
      addToast('error', 'Booking Error', err.message);
    } finally {
      setIsBooking(false);
    }
  };

  // Filter faculty directory
  const filteredFaculty = facultyProfiles.filter((prof) => {
    const user = users.find((u) => u.id === prof.id);
    const dept = departments.find((d) => d.id === prof.departmentId);
    const matchesDept = selectedDeptId === 'ALL' || prof.departmentId === selectedDeptId;

    const q = searchQuery.toLowerCase().trim();
    if (!q) return matchesDept;

    const nameMatches = user?.fullName.toLowerCase().includes(q);
    const desigMatches = prof.designation.toLowerCase().includes(q);
    const deptMatches = dept?.name.toLowerCase().includes(q) || dept?.code.toLowerCase().includes(q);
    const taughtSubs = subjects.filter((s) => prof.subjectsTaught?.includes(s.id));
    const subMatches = taughtSubs.some((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q));

    return matchesDept && (nameMatches || desigMatches || deptMatches || subMatches);
  });

  return (
    <div className="app-stack animate-fade-in">
      {/* Required Setup Incomplete Banner */}
      <SetupIncompleteBanner status={setupStatus} showAdminAction={false} />

      {/* Active Virtual Queue Ticket (if student is in a queue) */}
      {activeQueueEntry && (
        <StudentQueueTicket
          entry={activeQueueEntry}
          facultyUser={users.find((u) => u.id === activeQueueEntry.facultyId)}
          cabinRoom={rooms.find(
            (r) =>
              r.id ===
              facultyProfiles.find((p) => p.id === activeQueueEntry.facultyId)?.cabinRoomId
          )}
          aheadCount={aheadCount}
        />
      )}

      {/* Search & Header Bar */}
      <div className="bg-white adaptive-card rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-3 sm:pb-4 border-b border-slate-100 mb-4 sm:mb-5">
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Compass className="w-6 h-6 text-blue-600" />
              Faculty Finder & Live Status
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Available faculty = join virtual queue (Path 1); Busy faculty = book appointment (Path 2).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
              {filteredFaculty.length} Professors Listed
            </span>
          </div>
        </div>

        {/* Search controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search by faculty name, department, or subject taught..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all"
            />
          </div>

          {departments.length > 0 && (
            <select
              value={selectedDeptId}
              onChange={(e) => setSelectedDeptId(e.target.value)}
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} - {d.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Faculty Live Cards Grid */}
      {filteredFaculty.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-3xl border border-dashed border-slate-300">
          <Compass className="w-12 h-12 text-slate-300 mx-auto mb-2" />
          <p className="text-base font-bold text-slate-700">No faculty members found</p>
          <p className="text-xs text-slate-400 mt-1">
            {!setupStatus.isComplete
              ? 'College setup is pending by Admin.'
              : 'Try searching with a different name or department.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredFaculty.map((prof) => {
            const user = users.find((u) => u.id === prof.id);
            const dept = departments.find((d) => d.id === prof.departmentId);
            const cabin = rooms.find((r) => r.id === prof.cabinRoomId);
            const taughtSubjects = subjects.filter((s) => prof.subjectsTaught?.includes(s.id));
            const liveStatus = statusesMap[prof.id] || {
              status: 'AVAILABLE',
              returnTime: 'Available now',
              locationText: cabin ? `Cabin ${cabin.roomNumber}` : 'Faculty Cabin',
            };

            const isAvailable = liveStatus.status === 'AVAILABLE';
            const isBusy = liveStatus.status === 'BUSY' || liveStatus.status === 'IN_CLASS';

            const statusStyles = {
              AVAILABLE: 'bg-emerald-50 text-emerald-800 border-emerald-300',
              BUSY: 'bg-amber-50 text-amber-800 border-amber-300',
              IN_CLASS: 'bg-purple-50 text-purple-800 border-purple-300',
              ON_LEAVE: 'bg-slate-100 text-slate-800 border-slate-300',
            }[liveStatus.status] || 'bg-slate-100 text-slate-800 border-slate-300';

            return (
              <div
                key={prof.id}
                className="bg-white rounded-3xl border border-slate-200/90 shadow-xs hover:shadow-lg transition-all p-5 flex flex-col justify-between"
              >
                <div>
                  {/* Real-time Status Badge */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusStyles}`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isAvailable
                            ? 'bg-emerald-500 animate-pulse'
                            : isBusy
                            ? 'bg-amber-500'
                            : 'bg-slate-400'
                        }`}
                      />
                      {liveStatus.status}
                    </span>

                    {user?.isHOD && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-800">
                        HOD
                      </span>
                    )}
                  </div>

                  <h3 className="font-extrabold text-slate-900 text-base">
                    {user ? user.fullName : prof.id}
                  </h3>
                  <p className="text-xs font-semibold text-blue-600 mt-0.5">{prof.designation}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{dept ? dept.name : 'Academic Dept'}</p>

                  <div className="space-y-2 mt-4 text-xs">
                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 text-slate-700">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="font-semibold truncate">
                        Location: {liveStatus.locationText || (cabin ? `Cabin ${cabin.roomNumber} (${cabin.building})` : 'Cabin')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 text-slate-700">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="truncate">Timing: {liveStatus.returnTime || prof.consultationHours || 'Regular hours'}</span>
                    </div>
                  </div>

                  {prof.bio && (
                    <p className="text-xs text-slate-500 mt-3 line-clamp-2 leading-relaxed">
                      {prof.bio}
                    </p>
                  )}

                  {taughtSubjects.length > 0 && (
                    <div className="mt-3">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                        Courses:
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {taughtSubjects.map((s) => (
                          <span
                            key={s.id}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200"
                          >
                            {s.code}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Path 1 vs Path 2 Action Buttons */}
                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center gap-2">
                  {isAvailable ? (
                    <button
                      onClick={() => setJoiningFaculty(prof)}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-500/20 transition-all"
                    >
                      <Users className="w-4 h-4" />
                      <span>Join Virtual Queue (Path 1)</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => setBookingFaculty(prof)}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-md shadow-amber-500/20 transition-all"
                    >
                      <Calendar className="w-4 h-4" />
                      <span>Book Appointment (Path 2)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Student Booked Appointments Card */}
      {myAppointments.length > 0 && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 adaptive-card shadow-xs">
          <h3 className="font-bold text-slate-900 text-base mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-600" />
            My Booked Consultations ({myAppointments.length})
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myAppointments.map((appt) => {
              const facUser = users.find((u) => u.id === appt.facultyId);
              return (
                <div
                  key={appt.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 text-sm">
                        Prof. {facUser ? facUser.fullName : 'Faculty'}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          appt.status === 'ACCEPTED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : appt.status === 'PENDING'
                            ? 'bg-amber-100 text-amber-800'
                            : appt.status === 'COMPLETED'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {appt.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 mt-2">
                      <div className="font-medium">
                        Slot: {new Date(appt.slotDateTime).toLocaleString()}
                      </div>
                      <div className="text-slate-500 mt-1">Reason: {appt.reason}</div>
                      {appt.facultyNote && (
                        <div className="mt-2 text-[11px] bg-white p-2 rounded-lg border border-slate-200 text-slate-700">
                          <strong>Professor Note:</strong> {appt.facultyNote}
                        </div>
                      )}
                    </div>
                  </div>

                  {appt.status === 'COMPLETED' && (
                    <div className="mt-3 pt-2 border-t border-slate-200 flex justify-end">
                      <button
                        onClick={() =>
                          setFeedbackTarget({
                            type: 'APPOINTMENT',
                            facultyId: appt.facultyId,
                            facultyName: facUser?.fullName || 'Faculty Member',
                          })
                        }
                        className="flex items-center gap-1.5 px-3 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold shadow-xs"
                      >
                        <Star className="w-3.5 h-3.5" />
                        <span>Rate Consultation</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal 1: Join Virtual Queue */}
      {joiningFaculty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center adaptive-modal-overlay bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full adaptive-modal-panel shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Join Virtual Queue (Path 1)</h3>
                <p className="text-xs text-slate-500">
                  Prof. {users.find((u) => u.id === joiningFaculty.id)?.fullName}
                </p>
              </div>
              <button
                onClick={() => setJoiningFaculty(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleJoinQueue} className="space-y-4">
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs">
                <p className="font-bold">Live Status: Available Now</p>
                <p className="mt-0.5">
                  You will receive a virtual token number and live queue position. When called, your device will alert you with high-priority audio-visual notice.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Topic / Purpose of Consultation (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Doubts in Distributed Systems assignment 2"
                  value={queueNotes}
                  onChange={(e) => setQueueNotes(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setJoiningFaculty(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isJoining}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-500/20 disabled:opacity-50"
                >
                  {isJoining ? 'Joining...' : 'Get Queue Token'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Book Appointment (Path 2 with Double-Booking Prevention) */}
      {bookingFaculty && (
        <div className="fixed inset-0 z-50 flex items-center justify-center adaptive-modal-overlay bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full adaptive-modal-panel shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Book Appointment (Path 2)</h3>
                <p className="text-xs text-slate-500">
                  Prof. {users.find((u) => u.id === bookingFaculty.id)?.fullName}
                </p>
              </div>
              <button
                onClick={() => setBookingFaculty(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBookAppointment} className="space-y-4">
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs">
                <p className="font-bold">Faculty Currently Busy / In Meeting</p>
                <p className="mt-0.5">
                  Reserve a consultation time slot. Double-booking of the same slot is prevented atomically via transaction checks.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pick Preferred Slot Date & Time *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={appointmentSlot}
                  onChange={(e) => setAppointmentSlot(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason for Consultation *
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Project guide approval and KT clarification..."
                  value={appointmentReason}
                  onChange={(e) => setAppointmentReason(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none transition-all"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingFaculty(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBooking}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md shadow-amber-500/20 disabled:opacity-50"
                >
                  {isBooking ? 'Checking Slot...' : 'Confirm Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: Feedback */}
      {feedbackTarget && currentUser && (
        <FeedbackModal
          type={feedbackTarget.type}
          facultyId={feedbackTarget.facultyId}
          facultyName={feedbackTarget.facultyName}
          studentId={currentUser.id}
          isOpen={true}
          onClose={() => setFeedbackTarget(null)}
        />
      )}
    </div>
  );
};
