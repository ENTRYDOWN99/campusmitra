import React, { useEffect, useState } from 'react';
import {
  Activity,
  Users,
  CalendarCheck,
  GraduationCap,
  MessageSquareQuote,
  MessageSquare,
  Bell,
  Sparkles,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import type { NavItem } from '../../components/layout/AppLayout';
import { useAuth } from '../../context/AuthContext';
import { FacultyStatusBroadcaster } from '../../components/faculty/FacultyStatusBroadcaster';
import { FacultyQueueManager } from '../../components/faculty/FacultyQueueManager';
import { FacultyAppointmentsManager } from '../../components/faculty/FacultyAppointmentsManager';
import { PublicComplaintBoard } from '../../components/complaints/PublicComplaintBoard';
import { RulebookChatbot } from '../../components/chatbot/RulebookChatbot';
import { KTFacultyManager } from '../../components/faculty/KTFacultyManager';
import { NotificationsInbox } from '../../components/common/NotificationsInbox';
import { CommunityChat } from '../../components/community/CommunityChat';
import { useMyThreadsUnreadCount } from '../../hooks/useCommunityThreads';
import { dbService } from '../../services/dbService';
import { DEFAULT_SYSTEM_SETTINGS } from '../../firebase/seed';
import type { SystemSettings } from '../../types';

export const FacultyDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('status_update');
  const [communityEnabled, setCommunityEnabled] = useState<boolean>(true);
  const communityUnread = useMyThreadsUnreadCount(currentUser?.id);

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

  const navItems: NavItem[] = [
    {
      id: 'status_update',
      label: 'Update Live Status',
      shortLabel: 'Status',
      icon: Activity,
    },
    {
      id: 'virtual_queue',
      label: 'Virtual Queue',
      shortLabel: 'Queue (Path 1)',
      icon: Users,
    },
    {
      id: 'appointments',
      label: 'Appointments',
      shortLabel: 'Slots (Path 2)',
      icon: CalendarCheck,
    },
    {
      id: 'kt_faculty',
      label: 'KT Statistics & Uploads',
      shortLabel: 'KT Stats',
      icon: GraduationCap,
    },
    {
      id: 'public_complaints',
      label: 'Public Complaint Board',
      shortLabel: 'Board',
      icon: MessageSquareQuote,
    },
    {
      id: 'chatbot',
      label: 'Rulebook Chatbot',
      shortLabel: 'Chatbot',
      icon: MessageSquare,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      shortLabel: 'Alerts',
      icon: Bell,
    },
    ...(communityEnabled
      ? [
          {
            id: 'community',
            label: 'Community',
            shortLabel: 'Community',
            icon: Sparkles,
            badgeCount: communityUnread > 0 ? communityUnread : undefined,
          },
        ]
      : []),
  ];

  return (
    <AppLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      title="Faculty & HOD Hub"
      subtitle={`${currentUser?.fullName || 'Faculty'} ${currentUser?.isHOD ? '• Head of Department' : '• Faculty'}`}
    >
      <div className="app-stack">
        {/* Top Welcome Card with Green Theme */}
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 rounded-2xl sm:rounded-3xl adaptive-hero text-white shadow-xl shadow-emerald-500/15 relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 pointer-events-none transform skew-x-12" />
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-white/15 text-emerald-100 text-[11px] sm:text-xs font-semibold backdrop-blur-md mb-2 sm:mb-3">
              <Activity className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
              <span>Faculty Workspace (Green Accent) {currentUser?.isHOD && '• HOD Privileges'}</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
              Welcome, {currentUser?.fullName}!
            </h1>
            <p className="text-emerald-100 text-xs sm:text-sm mt-1 leading-relaxed">
              Broadcast your real-time availability to students, manage your student virtual queue, accept consultation appointments, and upload study notes for KT batches.
            </p>
          </div>
        </div>

        {/* Tab 1: Live Status Broadcaster */}
        {activeTab === 'status_update' && currentUser && (
          <FacultyStatusBroadcaster facultyId={currentUser.id} />
        )}

        {/* Tab 2: Virtual Queue (Path 1) */}
        {activeTab === 'virtual_queue' && currentUser && (
          <FacultyQueueManager facultyId={currentUser.id} />
        )}

        {/* Tab 3: Appointments (Path 2) */}
        {activeTab === 'appointments' && currentUser && (
          <FacultyAppointmentsManager facultyId={currentUser.id} />
        )}

        {/* Tab 4: Public Complaint Board (Phase 4) */}
        {activeTab === 'public_complaints' && (
          <PublicComplaintBoard roleTheme="emerald" />
        )}

        {/* Tab 5: Rulebook Chatbot (Phase 5) */}
        {activeTab === 'chatbot' && <RulebookChatbot roleTheme="emerald" />}

        {/* Tab 6: KT Statistics & Uploads (Phase 6) */}
        {activeTab === 'kt_faculty' && <KTFacultyManager />}

        {/* Tab 7: Notifications Center (Phase 7) */}
        {activeTab === 'notifications' && (
          <NotificationsInbox inline onNavigateTab={setActiveTab} />
        )}

        {/* Tab 8: Community Chat */}
        {activeTab === 'community' && <CommunityChat />}
      </div>
    </AppLayout>
  );
};
