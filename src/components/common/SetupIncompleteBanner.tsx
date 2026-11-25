import React from 'react';
import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export interface SetupStatus {
  hasDepartments: boolean;
  hasRooms: boolean;
  hasSubjects: boolean;
  hasFaculty: boolean;
  isComplete: boolean;
  missingItems: string[];
}

interface SetupIncompleteBannerProps {
  status: SetupStatus;
  showAdminAction?: boolean;
}

export const SetupIncompleteBanner: React.FC<SetupIncompleteBannerProps> = ({
  status,
  showAdminAction = true,
}) => {
  const { role } = useAuth();
  const navigate = useNavigate();

  if (status.isComplete) {
    return null;
  }

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-amber-950 shadow-sm animate-fade-in mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-200/80 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5 text-amber-900" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-200 text-amber-900">
                Setup Incomplete
              </span>
              <span className="text-xs text-amber-700 font-medium">Faculty Finder is in setup mode</span>
            </div>
            <p className="text-sm font-semibold text-amber-950 mt-1">
              College infrastructure is not fully configured yet.
            </p>
            <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
              Before faculty can broadcast status or accept student queues, the college administrator must set up:
            </p>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className={`text-[11px] font-semibold px-2 py-1 rounded-md border ${
                status.hasDepartments
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}>
                {status.hasDepartments ? '✓' : '✗'} 1. Departments
              </span>
              <span className={`text-[11px] font-semibold px-2 py-1 rounded-md border ${
                status.hasRooms
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}>
                {status.hasRooms ? '✓' : '✗'} 2. Rooms / Cabins
              </span>
              <span className={`text-[11px] font-semibold px-2 py-1 rounded-md border ${
                status.hasSubjects
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}>
                {status.hasSubjects ? '✓' : '✗'} 3. Subjects
              </span>
              <span className={`text-[11px] font-semibold px-2 py-1 rounded-md border ${
                status.hasFaculty
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}>
                {status.hasFaculty ? '✓' : '✗'} 4. Faculty Profiles
              </span>
            </div>
          </div>
        </div>

        {showAdminAction && (role === 'ADMIN' || role === 'SUPER_ADMIN') && (
          <button
            onClick={() => navigate('/admin')}
            className="self-start sm:self-center shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-900 hover:bg-amber-950 text-white text-xs font-semibold shadow-sm transition-colors"
          >
            <span>Complete Setup</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
