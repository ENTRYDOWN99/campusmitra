import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { Login } from './pages/Login';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { FacultyDashboard } from './pages/faculty/FacultyDashboard';
import { SuperAdminDashboard } from './pages/superadmin/SuperAdminDashboard';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { AccessDenied } from './components/common/AccessDenied';
import { useViewportProfile } from './hooks/useViewportProfile';

const ViewportController: React.FC = () => {
  useViewportProfile(true);
  return null;
};

const RootRedirect: React.FC = () => {
  const { currentUser, role, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="app-shell bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!currentUser || !role) {
    return <Navigate to="/login" replace />;
  }

  switch (role) {
    case 'SUPER_ADMIN':
      return <Navigate to="/super-admin" replace />;
    case 'ADMIN':
      return <Navigate to="/admin" replace />;
    case 'FACULTY':
      return <Navigate to="/faculty" replace />;
    case 'STUDENT':
      return <Navigate to="/student" replace />;
    default:
      return <Navigate to="/login" replace />;
  }
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ViewportController />
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<Login />} />
            
            {/* Student Protected Route */}
            <Route
              path="/student/*"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />

            {/* Super Admin Protected Route */}
            <Route
              path="/super-admin/*"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN']}>
                  <SuperAdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Admin Protected Route (Allows both ADMIN and SUPER_ADMIN) */}
            <Route
              path="/admin/*"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'SUPER_ADMIN']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Faculty Protected Route */}
            <Route
              path="/faculty/*"
              element={
                <ProtectedRoute allowedRoles={['FACULTY']}>
                  <FacultyDashboard />
                </ProtectedRoute>
              }
            />

            {/* 403 Access Denied explicit page */}
            <Route path="/403" element={<AccessDenied />} />

            {/* Catch-all redirect */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
