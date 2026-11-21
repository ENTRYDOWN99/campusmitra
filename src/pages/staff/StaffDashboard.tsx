import React, { useState } from 'react';
import {
  Wrench,
  CheckCircle2,
  MessageSquare,
  Compass,
  Bell,
  Clock,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import type { NavItem } from '../../components/layout/AppLayout';
import { useAuth } from '../../context/AuthContext';
import { StudentFacultyFinder } from '../../components/student/StudentFacultyFinder';
import { StaffComplaintsManager } from '../../components/complaints/StaffComplaintsManager';
import { RulebookChatbot } from '../../components/chatbot/RulebookChatbot';
import { NotificationsInbox } from '../../components/common/NotificationsInbox';
import { useCollegeSetup } from '../../hooks/useCollegeSetup';

export const StaffDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('assigned_complaints');
  const { setupStatus } = useCollegeSetup();

  const navItems: NavItem[] = [
    {
      id: 'assigned_complaints',
      label: 'View Assigned Complaints',
      shortLabel: 'Assigned',
      icon: Wrench,
      badgeCount: 1,
    },
    {
      id: 'progress_update',
      label: 'Post Progress Update',
      shortLabel: 'Progress',
      icon: Clock,
    },
    {
      id: 'proof_resolved',
      label: 'Upload Proof & Resolve',
      shortLabel: 'Resolve',
      icon: CheckCircle2,
    },
    {
      id: 'faculty_finder',
      label: 'Find Faculty',
      shortLabel: 'Faculty',
      icon: Compass,
      badgeCount: setupStatus.isComplete ? undefined : 1,
    },
    {
      id: 'chatbot',
      label: 'Ask Chatbot',
      shortLabel: 'Chatbot',
      icon: MessageSquare,
    },
    {
      id: 'notifications',
      label: 'Notifications',
      shortLabel: 'Alerts',
      icon: Bell,
    },
  ];

  return (
    <AppLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      title="Staff Operations"
      subtitle={`${currentUser?.fullName || 'Staff Member'} • Non-Teaching Staff`}
    >
      <div className="space-y-6">
        {/* Top Welcome Card with Orange Theme */}
        <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-amber-500/15 relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 pointer-events-none transform skew-x-12" />
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-amber-100 text-xs font-semibold backdrop-blur-md mb-3">
              <Wrench className="w-3.5 h-3.5 text-amber-200" />
              Staff Operations (Orange Accent)
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Hello, {currentUser?.fullName}!
            </h1>
            <p className="text-amber-100 text-sm mt-1 leading-relaxed">
              Manage facility and maintenance complaints assigned by Administration. Post ongoing resolution status, upload photo proof, and mark complaints as resolved.
            </p>
          </div>
        </div>

        {/* Tab Content: Faculty Finder */}
        {activeTab === 'faculty_finder' && <StudentFacultyFinder />}

        {/* Tab Content: Complaints Operations (Phase 4) */}
        {(activeTab === 'assigned_complaints' ||
          activeTab === 'progress_update' ||
          activeTab === 'proof_resolved') && <StaffComplaintsManager />}

        {/* Tab Content: Ask Chatbot (Phase 5) */}
        {activeTab === 'chatbot' && <RulebookChatbot roleTheme="amber" />}

        {/* Tab Content: Notifications Center (Phase 7) */}
        {activeTab === 'notifications' && (
          <NotificationsInbox inline onNavigateTab={setActiveTab} />
        )}
      </div>
    </AppLayout>
  );
};
