import React, { useState } from 'react';
import {
  Building2,
  DoorClosed,
  BookOpen,
  Users,
  UserCheck,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { DepartmentManager } from './DepartmentManager';
import { RoomManager } from './RoomManager';
import { SubjectManager } from './SubjectManager';
import { UserManager } from './UserManager';
import { FacultyProfileManager } from './FacultyProfileManager';
import { PermissionsManager } from './PermissionsManager';
import { useCollegeSetup } from '../../hooks/useCollegeSetup';

export const SetupWizard: React.FC = () => {
  const {
    departments,
    rooms,
    subjects,
    facultyProfiles,
    users,
    permissions,
    setupStatus,
    saveDepartment,
    deleteDepartment,
    saveRoom,
    deleteRoom,
    saveSubject,
    deleteSubject,
    saveUser,
    deleteUser,
    saveFacultyProfile,
    deleteFacultyProfile,
    savePermissions,
  } = useCollegeSetup();

  const [activeStep, setActiveStep] = useState<number>(1);

  const steps = [
    {
      step: 1,
      title: 'Departments',
      subtitle: `${departments.length} created`,
      icon: Building2,
      isDone: setupStatus.hasDepartments,
    },
    {
      step: 2,
      title: 'Rooms / Cabins',
      subtitle: `${rooms.length} configured`,
      icon: DoorClosed,
      isDone: setupStatus.hasRooms,
    },
    {
      step: 3,
      title: 'Subjects',
      subtitle: `${subjects.length} added`,
      icon: BookOpen,
      isDone: setupStatus.hasSubjects,
    },
    {
      step: 4,
      title: 'User Accounts',
      subtitle: `${users.length} pre-registered`,
      icon: Users,
      isDone: users.length > 0,
    },
    {
      step: 5,
      title: 'Faculty Profiles',
      subtitle: `${facultyProfiles.length} mapped`,
      icon: UserCheck,
      isDone: setupStatus.hasFaculty,
    },
    {
      step: 6,
      title: 'Permissions',
      subtitle: 'Delegation',
      icon: ShieldCheck,
      isDone: permissions.length > 0,
    },
  ];

  const facultyUsers = users.filter((u) => u.role === 'FACULTY');

  return (
    <div className="space-y-6">
      {/* Top Stepper Bar */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                Phase 2: Admin Setup (C1)
              </span>
              <span className="text-xs text-slate-500">Ordered Infrastructure Pipeline</span>
            </div>
            <h2 className="text-xl font-black text-slate-900 mt-1">
              College Setup & Directory Wizard
            </h2>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto max-w-full">
            {setupStatus.isComplete ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200 shadow-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Setup Complete • Faculty Finder Ready</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 text-xs font-bold border border-amber-300 shadow-xs">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Setup Incomplete ({setupStatus.missingItems.join(', ')} Pending)</span>
              </span>
            )}
          </div>
        </div>

        {/* 6 Sequential Steps Indicator */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {steps.map((st) => {
            const Icon = st.icon;
            const isCurrent = activeStep === st.step;
            return (
              <button
                key={st.step}
                onClick={() => setActiveStep(st.step)}
                className={`p-3 rounded-2xl border text-left transition-all relative overflow-hidden ${
                  isCurrent
                    ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-500/20 shadow-xs'
                    : st.isDone
                    ? 'bg-slate-50/80 border-slate-200 hover:bg-slate-100'
                    : 'bg-white border-dashed border-slate-300 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold ${
                      isCurrent
                        ? 'bg-rose-600 text-white'
                        : st.isDone
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {st.isDone && !isCurrent ? <CheckCircle2 className="w-4 h-4" /> : st.step}
                  </div>
                  <Icon className={`w-4 h-4 ${isCurrent ? 'text-rose-600' : 'text-slate-400'}`} />
                </div>
                <div className="text-xs font-bold text-slate-900 truncate">{st.title}</div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">{st.subtitle}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Step Content */}
      <div className="bg-white adaptive-card rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-xs min-h-[220px] sm:min-h-[420px]">
        {activeStep === 1 && (
          <DepartmentManager
            departments={departments}
            facultyUsers={facultyUsers}
            onSave={saveDepartment}
            onDelete={deleteDepartment}
          />
        )}

        {activeStep === 2 && (
          <RoomManager
            rooms={rooms}
            departments={departments}
            onSave={saveRoom}
            onDelete={deleteRoom}
          />
        )}

        {activeStep === 3 && (
          <SubjectManager
            subjects={subjects}
            departments={departments}
            onSave={saveSubject}
            onDelete={deleteSubject}
          />
        )}

        {activeStep === 4 && (
          <UserManager
            users={users}
            departments={departments}
            onSave={saveUser}
            onDelete={deleteUser}
          />
        )}

        {activeStep === 5 && (
          <FacultyProfileManager
            facultyProfiles={facultyProfiles}
            facultyUsers={facultyUsers}
            departments={departments}
            rooms={rooms}
            subjects={subjects}
            onSave={saveFacultyProfile}
            onDelete={deleteFacultyProfile}
          />
        )}

        {activeStep === 6 && (
          <PermissionsManager
            users={users}
            permissions={permissions}
            onSavePermissions={savePermissions}
          />
        )}

        {/* Wizard Footer Nav */}
        <div className="mt-8 pt-5 border-t border-slate-100 flex items-center justify-between">
          <button
            type="button"
            disabled={activeStep === 1}
            onClick={() => setActiveStep((prev) => Math.max(1, prev - 1))}
            className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Previous Step</span>
          </button>

          <span className="text-xs font-medium text-slate-400">
            Step {activeStep} of {steps.length}
          </span>

          <button
            type="button"
            disabled={activeStep === steps.length}
            onClick={() => setActiveStep((prev) => Math.min(steps.length, prev + 1))}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            <span>Next Step</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
