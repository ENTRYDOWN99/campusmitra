import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  UserCheck,
  Sliders,
  History,
  BarChart3,
  ExternalLink,
  Crown,
  Users,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import type { NavItem } from '../../components/layout/AppLayout';
import { useAuth } from '../../context/AuthContext';
import { AdminManagement } from '../../components/superadmin/AdminManagement';
import { RoleAndPermissions } from '../../components/superadmin/RoleAndPermissions';
import { SystemSettingsPage } from '../../components/superadmin/SystemSettingsPage';
import { AuditAndOversight } from '../../components/superadmin/AuditAndOversight';
import { PlatformAnalytics } from '../../components/superadmin/PlatformAnalytics';
import { CommunityManager } from '../../components/superadmin/CommunityManager';

export const SuperAdminDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<string>('admin_mgmt');

  const navItems: NavItem[] = [
    {
      id: 'admin_mgmt',
      label: 'Admin Management',
      shortLabel: 'Admins',
      icon: ShieldAlert,
    },
    {
      id: 'roles_permissions',
      label: 'Role & Permissions',
      shortLabel: 'Roles',
      icon: UserCheck,
    },
    {
      id: 'system_settings',
      label: 'System Settings',
      shortLabel: 'Settings',
      icon: Sliders,
    },
    {
      id: 'audit_oversight',
      label: 'Audit & Oversight',
      shortLabel: 'Audit',
      icon: History,
    },
    {
      id: 'platform_analytics',
      label: 'Platform Analytics',
      shortLabel: 'Analytics',
      icon: BarChart3,
    },
    {
      id: 'communities',
      label: 'Community Chat Spaces',
      shortLabel: 'Community',
      icon: Users,
    },
  ];

  return (
    <AppLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      title="Super Admin Portal"
      subtitle={`${currentUser?.fullName || 'Super Admin'} • Root Authority`}
    >
      <div className="app-stack">
        {/* Welcome Banner - Violet Theme */}
        <div className="bg-gradient-to-r from-violet-700 via-purple-700 to-indigo-800 rounded-2xl sm:rounded-3xl adaptive-hero text-white shadow-xl shadow-violet-500/15 relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 pointer-events-none transform skew-x-12" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
            <div className="max-w-2xl space-y-1.5 sm:space-y-2">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-white/15 text-violet-100 text-[11px] sm:text-xs font-semibold backdrop-blur-md">
                <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Super Admin Root Authority (Violet Theme)</span>
              </div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
                Super Admin Portal: {currentUser?.fullName}
              </h1>
              <p className="text-violet-100 text-xs sm:text-sm leading-relaxed">
                Complete platform governance: administer Admin accounts, assign all user roles, configure module delegations, adjust campus SLA policies, inspect audit logs, and oversee student identity reveals.
              </p>
            </div>

            <button
              onClick={() => navigate('/admin')}
              className="min-h-[44px] inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-white/15 hover:bg-white/25 border border-white/20 text-white rounded-xl text-xs font-semibold backdrop-blur-md shadow-xs transition-all shrink-0 self-start md:self-center"
            >
              <span>Open Admin View (/admin)</span>
              <ExternalLink className="w-4 h-4 text-violet-200" />
            </button>
          </div>
        </div>

        {/* Tab 1: Admin Management */}
        {activeTab === 'admin_mgmt' && <AdminManagement />}

        {/* Tab 2: Role & Permissions */}
        {activeTab === 'roles_permissions' && <RoleAndPermissions />}

        {/* Tab 3: System Settings */}
        {activeTab === 'system_settings' && <SystemSettingsPage />}

        {/* Tab 4: Audit & Oversight */}
        {activeTab === 'audit_oversight' && <AuditAndOversight />}

        {/* Tab 5: Platform Analytics */}
        {activeTab === 'platform_analytics' && <PlatformAnalytics />}

        {/* Tab 6: Community Chat Spaces */}
        {activeTab === 'communities' && <CommunityManager />}
      </div>
    </AppLayout>
  );
};
