import React, { useState } from 'react';
import { Search, Compass, MapPin, Clock, ArrowRight, Calendar } from 'lucide-react';
import { useCollegeSetup } from '../../hooks/useCollegeSetup';
import { SetupIncompleteBanner } from '../common/SetupIncompleteBanner';
import { useToast } from '../../context/ToastContext';

export const FacultyFinderPreview: React.FC = () => {
  const { setupStatus, facultyProfiles, users, departments, rooms, subjects } = useCollegeSetup();
  const { addToast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptId, setSelectedDeptId] = useState<string>('ALL');

  const filteredFaculty = facultyProfiles.filter((prof) => {
    const user = users.find((u) => u.id === prof.id);
    const dept = departments.find((d) => d.id === prof.departmentId);
    const matchesDept = selectedDeptId === 'ALL' || prof.departmentId === selectedDeptId;

    const q = searchQuery.toLowerCase().trim();
    if (!q) return matchesDept;

    const nameMatches = user?.fullName.toLowerCase().includes(q);
    const desigMatches = prof.designation.toLowerCase().includes(q);
    const deptMatches = dept?.name.toLowerCase().includes(q) || dept?.code.toLowerCase().includes(q);
    const subjectsTaught = subjects.filter((s) => prof.subjectsTaught?.includes(s.id));
    const subMatches = subjectsTaught.some((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q));

    return matchesDept && (nameMatches || desigMatches || deptMatches || subMatches);
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Required Setup Incomplete Banner */}
      <SetupIncompleteBanner status={setupStatus} showAdminAction={true} />

      {/* Faculty Finder Directory Header */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-5">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Compass className="w-5 h-5 text-blue-600" />
              Faculty Finder & Live Directory
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Live cabin locator, consultation schedules, and availability status.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
              {filteredFaculty.length} Faculty Members Available
            </span>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search faculty by name, department, or subject..."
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

      {/* Directory Grid */}
      {filteredFaculty.length === 0 ? (
        <div className="p-10 text-center bg-white rounded-3xl border border-dashed border-slate-300">
          <Compass className="w-12 h-12 text-slate-300 mx-auto mb-2" />
          <p className="text-base font-bold text-slate-700">No faculty profiles found</p>
          <p className="text-xs text-slate-400 mt-1">
            {!setupStatus.isComplete
              ? 'Complete the setup in Admin Center to publish faculty directory profiles.'
              : 'Try clearing your search query or department filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredFaculty.map((prof) => {
            const user = users.find((u) => u.id === prof.id);
            const dept = departments.find((d) => d.id === prof.departmentId);
            const cabin = rooms.find((r) => r.id === prof.cabinRoomId);
            const taughtSubjects = subjects.filter((s) => prof.subjectsTaught?.includes(s.id));

            return (
              <div
                key={prof.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all p-5 flex flex-col justify-between"
              >
                <div>
                  {/* Status Banner */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      AVAILABLE NOW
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
                  <p className="text-xs font-semibold text-rose-600 mt-0.5">{prof.designation}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{dept ? dept.name : 'Department'}</p>

                  <div className="space-y-2 mt-4 text-xs">
                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 text-slate-700">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="font-medium truncate">
                        {cabin ? `Cabin ${cabin.roomNumber} • ${cabin.building} (Floor ${cabin.floor})` : 'Cabin Unallocated'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 text-slate-700">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="truncate">{prof.consultationHours || 'Regular Office Hours'}</span>
                    </div>
                  </div>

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

                {/* Phase 3 CTA Preview */}
                <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center gap-2">
                  <button
                    onClick={() => {
                      addToast(
                        'info',
                        'Virtual Queue Preview',
                        'Phase 3 will generate live queue tokens (Path 1) for this available faculty member.'
                      );
                    }}
                    className="flex-1 py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors flex items-center justify-center gap-1.5"
                  >
                    <span>Join Queue</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => {
                      addToast(
                        'info',
                        'Appointment Preview',
                        'Phase 3 will open appointment slot booking (Path 2) with double-booking prevention.'
                      );
                    }}
                    className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors flex items-center gap-1"
                  >
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>Book</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
