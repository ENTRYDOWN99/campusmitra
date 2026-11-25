import React from 'react';
import type { UserRole } from '../../types';

interface RoleBadgeProps {
  role: UserRole;
  isSuperAdmin?: boolean;
  isHOD?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({
  role,
  isSuperAdmin,
  isHOD,
  size = 'md',
}) => {
  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-xs px-2.5 py-1 font-medium',
    lg: 'text-sm px-3 py-1.5 font-semibold',
  };

  const getRoleStyle = (r: UserRole) => {
    switch (r) {
      case 'SUPER_ADMIN':
        return 'bg-violet-100 text-violet-800 border-violet-200';
      case 'STUDENT':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'ADMIN':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'FACULTY':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <span
        className={`inline-flex items-center rounded-full border ${getRoleStyle(
          role
        )} ${sizeClasses[size]}`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
            role === 'SUPER_ADMIN'
              ? 'bg-violet-600'
              : role === 'STUDENT'
              ? 'bg-blue-500'
              : role === 'ADMIN'
              ? 'bg-rose-500'
              : 'bg-emerald-500'
          }`}
        />
        {role === 'SUPER_ADMIN' ? 'SUPER ADMIN' : role}
      </span>

      {isSuperAdmin && role !== 'SUPER_ADMIN' && (
        <span
          className={`inline-flex items-center rounded-full border bg-violet-100 text-violet-900 border-violet-300 ${sizeClasses[size]}`}
        >
          Super Admin
        </span>
      )}

      {isHOD && (
        <span
          className={`inline-flex items-center rounded-full border bg-teal-100 text-teal-900 border-teal-300 ${sizeClasses[size]}`}
        >
          HOD
        </span>
      )}
    </div>
  );
};
