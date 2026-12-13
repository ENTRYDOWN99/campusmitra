import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types';
import { AccessDenied } from './AccessDenied';
import { RefreshCw } from 'lucide-react';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  children,
}) => {
  const { currentUser, role, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="app-shell bg-slate-50 flex flex-col items-center justify-center px-[var(--page-px)] py-[var(--page-py)]">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin mb-3" />
        <p className="text-sm font-medium text-slate-600">Verifying session permissions...</p>
      </div>
    );
  }

  if (!currentUser || !role) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(role)) {
    return <AccessDenied requiredRole={allowedRoles.join(' or ')} />;
  }

  return <>{children}</>;
};
