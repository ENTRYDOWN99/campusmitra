import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  FileCheck2,
  Building,
  GraduationCap,
  BarChart3,
  Shield,
  UserCheck,
  ExternalLink,
  Users,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import type { NavItem } from '../../components/layout/AppLayout';
import { useAuth } from '../../context/AuthContext';
import { SetupWizard } from '../../components/admin/SetupWizard';
import { AdminComplaintsModerator } from '../../components/complaints/AdminComplaintsModerator';
import { RulebookManager } from '../../components/admin/RulebookManager';
import { KTAdminManager } from '../../components/admin/KTAdminManager';
import { AdminAnalyticsAndAudit } from '../../components/admin/AdminAnalyticsAndAudit';
import { AdminRoleManager } from '../../components/admin/AdminRoleManager';
import { AdminIdeaReview } from '../../components/community/AdminIdeaReview';
import { CommunityChat } from '../../components/community/CommunityChat';
import { useCollegeSetup } from '../../hooks/useCollegeSetup';
import { dbService } from '../../services/dbService';
import { DEFAULT_SYSTEM_SETTINGS } from '../../firebase/seed';
import type { SystemSettings } from '../../types';

export const AdminDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const { setupStatus } = useCollegeSetup();
  const [communityEnabled, setCommunityEnabled] = useState<boolean>(true);
  const [communitySubView, setCommunitySubView] = useState<'REVIEW' | 'PUBLIC'>('REVIEW');

  useEffect(() => {
    const unsub = dbService.onDocSnapshot(
      'system_settings',
      DEFAULT_SYSTEM_SETTINGS.id,
      (doc: any) => {
        const s = doc as SystemSettings | null;
        setCommunityEnabled(!s || s.communityChat !== false);
      }
    );
    return () => unsub();
  }, []);

  const isSuperAdmin = currentUser?.role === 'SUPER_ADMIN';
  const perms = currentUser?.modulePermissions;

  const allNavItems: (NavItem & { allowed: boolean })[] = [
    {
      id: 'faculty_setup',
      label: 'Faculty Finder Setup',
      shortLabel: 'Setup (C1)',
      icon: Building,
      badgeCount: setupStatus.isComplete ? undefined : setupStatus.missingItems.length,
      allowed: isSuperAdmin || perms?.facultyFinder !== false,
    },
    {
      id: 'complaints',
      label: 'Complaints Moderation & Vault',
      shortLabel: 'Complaints',
      icon: FileCheck2,
      badgeCount: 2,
      allowed: isSuperAdmin || perms?.complaints !== false,
    },
    {
      id: 'rulebook',
      label: 'Manage Rulebook',
      shortLabel: 'Rulebook',
      icon: BookOpen,
      allowed: isSuperAdmin || perms?.rulebook !== false,
    },
    {
      id: 'kt_mgmt',
      label: 'KT Management & Notes',
      shortLabel: 'KT Mgmt',
      icon: GraduationCap,
      allowed: isSuperAdmin || perms?.kt !== false || perms?.notesLibrary !== false,
    },
    {
      id: 'role_mgmt',
      label: 'Role Switcher (Student / Faculty)',
      shortLabel: 'Roles',
      icon: UserCheck,
      allowed: true,
    },
    {
      id: 'analytics_audit',
      label: 'Analytics & Audit Logs',
      shortLabel: 'Analytics',
      icon: BarChart3,
      allowed: isSuperAdmin || perms?.analytics !== false,
    },
    {
      id: 'community',
      label: 'Community',
      shortLabel: 'Community',
      icon: Users,
      allowed: communityEnabled && (isSuperAdmin || perms?.communityChat !== false),
    },
  ];

  const navItems: NavItem[] = allNavItems
    .filter((item) => item.allowed)
    .map(({ allowed: _allowed, ...item }) => item);

  const [activeTab, setActiveTab] = useState<string>(() => navItems[0]?.id || 'faculty_setup');

  useEffect(() => {
    if (!navItems.some((item) => item.id === activeTab) && navItems.length > 0) {
      setActiveTab(navItems[0].id);
    }
  }, [navItems, activeTab]);

  return (
    <AppLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      title="Admin Control Center"
      subtitle={`${currentUser?.fullName || 'Administrator'} • ${currentUser?.isSuperAdmin ? 'Super Admin' : 'Admin'}`}
    >
      <div className="app-stack">
        {/* Top Welcome Card with Pink/Red Theme */}
        <div className="bg-gradient-to-r from-rose-600 via-pink-600 to-rose-700 rounded-2xl sm:rounded-3xl adaptive-hero text-white shadow-xl shadow-rose-500/15 relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 pointer-events-none transform skew-x-12" />
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-white/15 text-pink-100 text-[11px] sm:text-xs font-semibold backdrop-blur-md mb-2 sm:mb-3">
                <Shield className="w-3.5 h-3.5 text-pink-200 shrink-0" />
                <span>{isSuperAdmin ? 'Super Admin in Admin Workspace' : 'Administrative Root (Pink / Red Accent)'}</span>
              </div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
                Admin Workspace: {currentUser?.fullName}
              </h1>
              <p className="text-pink-100 text-xs sm:text-sm mt-1 leading-relaxed">
                Full control over college foundational configuration, role delegations, complaints moderation with audited identity vault access, and university KT publications.
              </p>
            </div>

            {isSuperAdmin && (
              <button
                onClick={() => navigate('/super-admin')}
                className="min-h-[44px] inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 bg-white/20 hover:bg-white/30 border border-white/25 text-white rounded-xl text-xs font-semibold backdrop-blur-md shadow-xs transition-all shrink-0 self-start md:self-center"
              >
                <span>Return to Super Admin Portal</span>
                <ExternalLink className="w-4 h-4 text-pink-200" />
              </button>
            )}
          </div>
        </div>

        {/* Tab 1: Faculty Finder Setup (C1) - Active Setup Wizard */}
        {activeTab === 'faculty_setup' && <SetupWizard />}

        {/* Tab 2: Complaints Moderation & Vault (Phase 4) */}
        {activeTab === 'complaints' && <AdminComplaintsModerator />}

        {/* Tab 3: Manage Rulebook & Versions (Phase 5) */}
        {activeTab === 'rulebook' && <RulebookManager />}

        {/* Tab 4: KT Management & Supplementary Exams (Phase 6) */}
        {activeTab === 'kt_mgmt' && <KTAdminManager />}

        {/* Tab 5: Role Switcher (Student / Faculty) */}
        {activeTab === 'role_mgmt' && <AdminRoleManager />}

        {/* Tab 6: Analytics & Audit Logs (Phase 7) */}
        {activeTab === 'analytics_audit' && <AdminAnalyticsAndAudit />}

        {/* Tab 7: Anonymous Community Chat & Review */}
        {activeTab === 'community' && (
          <div className="space-y-4 min-w-0">
            <div className="flex sm:inline-flex w-full sm:w-auto max-w-full overflow-x-auto no-scrollbar rounded-xl bg-white border border-slate-200 p-1 shadow-xs gap-1">
              <button
                type="button"
                onClick={() => setCommunitySubView('REVIEW')}
                className={`flex-1 sm:flex-initial min-h-[44px] px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  communitySubView === 'REVIEW'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Moderation & Threads
              </button>
              <button
                type="button"
                onClick={() => setCommunitySubView('PUBLIC')}
                className={`flex-1 sm:flex-initial min-h-[44px] px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  communitySubView === 'PUBLIC'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Public Feed View
              </button>
            </div>
            {communitySubView === 'REVIEW' ? <AdminIdeaReview /> : <CommunityChat />}
          </div>
        )}
      </div>
    </AppLayout>
  );
};
