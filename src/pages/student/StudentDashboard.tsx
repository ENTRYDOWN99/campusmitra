import React, { useEffect, useState } from 'react';
import {
  MessageSquare,
  FileWarning,
  Compass,
  GraduationCap,
  Bell,
  Sparkles,
  Users,
} from 'lucide-react';
import { AppLayout } from '../../components/layout/AppLayout';
import type { NavItem } from '../../components/layout/AppLayout';
import { useAuth } from '../../context/AuthContext';
import { StudentFacultyFinder } from '../../components/student/StudentFacultyFinder';
import { ComplaintSubmissionForm } from '../../components/complaints/ComplaintSubmissionForm';
import { StudentMyComplaints } from '../../components/student/StudentMyComplaints';
import { RulebookChatbot } from '../../components/chatbot/RulebookChatbot';
import { StudentKTView } from '../../components/student/StudentKTView';
import { CommunityChat } from '../../components/community/CommunityChat';
import { useMyThreadsUnreadCount } from '../../hooks/useCommunityThreads';
import { useCollegeSetup } from '../../hooks/useCollegeSetup';
import { dbService } from '../../services/dbService';
import { DEFAULT_SYSTEM_SETTINGS } from '../../firebase/seed';
import type { SystemSettings } from '../../types';

export const StudentDashboard: React.FC = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('faculty_finder');
  const [communityEnabled, setCommunityEnabled] = useState<boolean>(true);
  const { setupStatus } = useCollegeSetup();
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
      id: 'faculty_finder',
      label: 'Faculty Finder',
      shortLabel: 'Faculty (C2)',
      icon: Compass,
      badgeCount: setupStatus.isComplete ? undefined : 1,
    },
    ...(communityEnabled
      ? [
          {
            id: 'community',
            label: 'Community',
            shortLabel: 'Community',
            icon: Users,
            badgeCount: communityUnread > 0 ? communityUnread : undefined,
          },
        ]
      : []),
    {
      id: 'chatbot',
      label: 'Ask Rulebook Chatbot',
      shortLabel: 'Chatbot',
      icon: MessageSquare,
    },
    {
      id: 'complaint_new',
      label: 'Submit Complaint',
      shortLabel: 'Complaint',
      icon: FileWarning,
    },
    {
      id: 'kt',
      label: 'My KT Status & Files',
      shortLabel: 'KT',
      icon: GraduationCap,
    },
    {
      id: 'my_complaints',
      label: 'My Complaints & Feed',
      shortLabel: 'Activity',
      icon: Bell,
    },
  ];

  return (
    <AppLayout
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      title="Student Portal"
      subtitle={`Welcome, ${currentUser?.fullName || 'Student'} (${currentUser?.studentRollNo || 'Roll N/A'})`}
    >
      <div className="app-stack">
        {/* Top Welcome Card */}
        <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 rounded-2xl sm:rounded-3xl adaptive-hero text-white shadow-xl shadow-blue-500/15 relative overflow-hidden">
          <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 pointer-events-none transform skew-x-12" />
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-white/15 text-blue-100 text-[11px] sm:text-xs font-semibold backdrop-blur-md mb-2 sm:mb-3">
              <Sparkles className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
              <span>Student Workspace (Blue Accent)</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
              Hello, {currentUser?.fullName}!
            </h1>
            <p className="text-blue-100 text-xs sm:text-sm mt-1 leading-relaxed">
              Find faculty cabin locations, join virtual queues with live tokens, book consultation appointments, submit anonymous complaints, and track your KT status.
            </p>
          </div>
        </div>

        {/* Tab Content: Faculty Finder */}
        {activeTab === 'faculty_finder' && <StudentFacultyFinder />}

        {/* Tab Content: Submit Complaint (Phase 4) */}
        {activeTab === 'complaint_new' && (
          <ComplaintSubmissionForm onSuccess={() => setActiveTab('my_complaints')} />
        )}

        {/* Tab Content: My Complaints & Feed (Phase 4) */}
        {activeTab === 'my_complaints' && <StudentMyComplaints />}

        {/* Tab Content: Ask Rulebook Chatbot (Phase 5) */}
        {activeTab === 'chatbot' && <RulebookChatbot roleTheme="blue" />}

        {/* Tab Content: My KT Status & Approved Files (Phase 6) */}
        {activeTab === 'kt' && <StudentKTView />}

        {/* Tab Content: Anonymous Community Chat */}
        {activeTab === 'community' && <CommunityChat />}
      </div>
    </AppLayout>
  );
};
