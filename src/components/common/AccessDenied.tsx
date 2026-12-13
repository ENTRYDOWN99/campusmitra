import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldX, ArrowLeft, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { RoleBadge } from './RoleBadge';

interface AccessDeniedProps {
  requiredRole?: string;
}

export const AccessDenied: React.FC<AccessDeniedProps> = ({ requiredRole }) => {
  const { currentUser, role, logout } = useAuth();
  const navigate = useNavigate();

  const getDashboardRoute = () => {
    switch (role) {
      case 'SUPER_ADMIN':
        return '/super-admin';
      case 'ADMIN':
        return '/admin';
      case 'FACULTY':
        return '/faculty';
      case 'STUDENT':
        return '/student';
      default:
        return '/login';
    }
  };

  return (
    <div className="app-shell bg-slate-50 flex items-center justify-center px-[var(--page-px)] py-[var(--page-py)] pb-safe">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-rose-100 adaptive-card text-center animate-fade-in">
        <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-full flex items-center justify-center mx-auto mb-5 border-2 border-rose-200">
          <ShieldX className="w-8 h-8" />
        </div>

        <span className="inline-block px-3 py-1 bg-rose-100 text-rose-700 text-xs font-semibold rounded-full mb-3 uppercase tracking-wider">
          HTTP 403 Forbidden
        </span>

        <h1 className="text-2xl font-bold text-slate-900 mb-2">Access Denied</h1>
        <p className="text-sm text-slate-600 mb-6">
          You do not have permission to access this module. CampusMitra server-enforced role policies protect this area.
        </p>

        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 text-left text-xs space-y-2 mb-6">
          <div className="flex justify-between items-center">
            <span className="text-slate-500">Your Current Account:</span>
            <span className="font-semibold text-slate-800">{currentUser?.fullName || 'Anonymous'}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500">Your Active Role:</span>
            {role ? (
              <RoleBadge role={role} isSuperAdmin={currentUser?.isSuperAdmin} isHOD={currentUser?.isHOD} size="sm" />
            ) : (
              <span className="text-slate-400">None</span>
            )}
          </div>
          {requiredRole && (
            <div className="flex justify-between items-center pt-2 border-t border-slate-200">
              <span className="text-rose-600 font-medium">Required Role:</span>
              <span className="font-bold text-rose-700">{requiredRole}</span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={() => navigate(getDashboardRoute())}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-900 text-white rounded-xl text-sm font-medium hover:bg-slate-800 transition-colors shadow-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Authorized Dashboard
          </button>
          
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white text-slate-700 border border-slate-200 rounded-xl text-sm font-medium hover:bg-slate-50 transition-colors"
          >
            <LogOut className="w-4 h-4 text-slate-400" />
            Log Out & Switch User
          </button>
        </div>
      </div>
    </div>
  );
};
