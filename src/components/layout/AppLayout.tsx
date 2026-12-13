import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogOut,
  Layers,
  Menu,
  X,
  UserCheck,
  ChevronRight,
  MoreHorizontal,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { RoleBadge } from '../common/RoleBadge';
import { PrototypeDisclaimer } from '../common/PrototypeDisclaimer';
import { NotificationsInbox } from '../common/NotificationsInbox';
import { DEMO_USERS } from '../../firebase/seed';

export interface NavItem {
  id: string;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

interface AppLayoutProps {
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  navItems,
  activeTab,
  onTabChange,
  title,
  subtitle,
  children,
}) => {
  const { currentUser, role, logout, switchDemoUser } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoSwitcherOpen, setDemoSwitcherOpen] = useState(false);

  const getTargetUrlForRole = (r: string) => {
    switch (r) {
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

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getThemeClasses = () => {
    switch (role) {
      case 'SUPER_ADMIN':
        return {
          primary: 'bg-violet-600 hover:bg-violet-700 text-white',
          sidebarActive: 'bg-violet-50 text-violet-700 font-semibold border-r-4 border-violet-600',
          accentBorder: 'border-violet-200',
          pill: 'bg-violet-50 text-violet-700',
          tag: 'text-violet-600',
          focusRing: 'focus:ring-violet-500',
        };
      case 'STUDENT':
        return {
          primary: 'bg-blue-600 hover:bg-blue-700 text-white',
          sidebarActive: 'bg-blue-50 text-blue-700 font-semibold border-r-4 border-blue-600',
          accentBorder: 'border-blue-200',
          pill: 'bg-blue-50 text-blue-700',
          tag: 'text-blue-600',
          focusRing: 'focus:ring-blue-500',
        };
      case 'ADMIN':
        return {
          primary: 'bg-rose-600 hover:bg-rose-700 text-white',
          sidebarActive: 'bg-rose-50 text-rose-700 font-semibold border-r-4 border-rose-600',
          accentBorder: 'border-rose-200',
          pill: 'bg-rose-50 text-rose-700',
          tag: 'text-rose-600',
          focusRing: 'focus:ring-rose-500',
        };
      case 'FACULTY':
        return {
          primary: 'bg-emerald-600 hover:bg-emerald-700 text-white',
          sidebarActive: 'bg-emerald-50 text-emerald-700 font-semibold border-r-4 border-emerald-600',
          accentBorder: 'border-emerald-200',
          pill: 'bg-emerald-50 text-emerald-700',
          tag: 'text-emerald-600',
          focusRing: 'focus:ring-emerald-500',
        };
      default:
        return {
          primary: 'bg-slate-800 hover:bg-slate-900 text-white',
          sidebarActive: 'bg-slate-100 text-slate-900 font-semibold',
          accentBorder: 'border-slate-200',
          pill: 'bg-slate-100 text-slate-800',
          tag: 'text-slate-600',
          focusRing: 'focus:ring-slate-500',
        };
    }
  };

  const theme = getThemeClasses();

  // Bottom bar fits up to 5 evenly-spaced items cleanly on all phone widths (320px+).
  // If more than 5 tabs exist, show 4 primary tabs (swapping in active tab if needed) + a "More" button.
  const hasOverflowTabs = navItems.length > 5;
  const primaryBottomItems = (() => {
    if (!hasOverflowTabs) return navItems;
    const firstFour = navItems.slice(0, 4);
    const activeInFirstFour = firstFour.some((i) => i.id === activeTab);
    if (activeInFirstFour) return firstFour;
    const activeItem = navItems.find((i) => i.id === activeTab);
    return activeItem ? [...navItems.slice(0, 3), activeItem] : firstFour;
  })();

  const hiddenBottomBadgeCount = hasOverflowTabs
    ? navItems
        .filter((item) => !primaryBottomItems.some((p) => p.id === item.id))
        .reduce((acc, item) => acc + (item.badgeCount || 0), 0)
    : 0;

  return (
    <div className="app-shell w-full max-w-full overflow-x-clip bg-slate-50 flex flex-col antialiased">
      {/* Top Prototype Disclaimer */}
      <PrototypeDisclaimer />

      {/* Main App Header */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-30 shadow-xs w-full max-w-full">
        <div className="max-w-7xl mx-auto app-header-inner flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div
              className="flex items-center gap-2 sm:gap-2.5 cursor-pointer min-w-0"
              onClick={() => onTabChange(navItems[0]?.id || '')}
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/20 shrink-0">
                <Layers className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0 flex items-center">
                <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 truncate">
                  CampusMitra
                </span>
                <span className="hidden min-[380px]:inline-block text-[10px] font-semibold tracking-wider uppercase ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                  v1.0
                </span>
              </div>
            </div>
          </div>

          {/* User profile & Action buttons */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* Real-time Notifications Popover */}
            <NotificationsInbox onNavigateTab={onTabChange} />

            {/* Quick Role Switcher for Testing */}
            <div className="relative">
              <button
                onClick={() => setDemoSwitcherOpen(!demoSwitcherOpen)}
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                title="Switch test persona"
              >
                <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                <span>Switch Role</span>
              </button>

              {demoSwitcherOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-xl p-2 z-50 animate-fade-in">
                  <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Quick Persona Switcher
                  </div>
                  {DEMO_USERS.map((u) => (
                    <button
                      key={u.id}
                      onClick={async () => {
                        await switchDemoUser(u.email);
                        setDemoSwitcherOpen(false);
                        navigate(getTargetUrlForRole(u.role));
                      }}
                      className={`w-full text-left p-2 rounded-lg flex items-center justify-between text-xs transition-colors ${
                        currentUser?.email === u.email
                          ? 'bg-slate-100 font-semibold'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="truncate mr-2">
                        <div className="text-slate-800 font-medium truncate">{u.fullName}</div>
                        <div className="text-[11px] text-slate-500">{u.role}</div>
                      </div>
                      <RoleBadge role={u.role} size="sm" isSuperAdmin={u.isSuperAdmin} isHOD={u.isHOD} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Current User Badge */}
            {role && (
              <div className="hidden md:flex items-center gap-2 px-2.5 py-1 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-700 font-medium max-w-[130px] truncate">
                  {currentUser?.fullName}
                </span>
                <RoleBadge role={role} isSuperAdmin={currentUser?.isSuperAdmin} isHOD={currentUser?.isHOD} size="sm" />
              </div>
            )}

            {/* Logout button */}
            <button
              onClick={handleLogout}
              className="min-h-[40px] sm:min-h-0 flex items-center gap-1.5 text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-xl sm:rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Body with Sidebar + Content */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto min-w-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-slate-200 p-4 shrink-0">
          <div className="mb-4 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200/60">
            <div className="text-[11px] font-semibold uppercase text-slate-500 tracking-wider">Active Workspace</div>
            <div className="text-sm font-bold text-slate-900 mt-0.5">{title}</div>
            {subtitle && <div className="text-xs text-slate-500 mt-0.5">{subtitle}</div>}
          </div>

          <nav className="space-y-1 flex-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-all text-left ${
                    isActive
                      ? theme.sidebarActive
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? theme.tag : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700">
                      {item.badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Quick System Info in sidebar footer */}
          <div className="pt-4 border-t border-slate-100 text-[11px] text-slate-400 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Real-time Firestore
            </span>
            <span>OTP: 123456</span>
          </div>
        </aside>

        {/* Mobile Navigation Drawer / Sheet */}
        {mobileMenuOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex flex-col justify-start adaptive-modal-overlay"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              className="bg-white rounded-2xl border border-slate-200 adaptive-modal-panel shadow-2xl animate-fade-in w-full max-w-md mx-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <RoleBadge role={role || 'STUDENT'} size="sm" isSuperAdmin={currentUser?.isSuperAdmin} isHOD={currentUser?.isHOD} />
                  <span className="text-xs font-semibold text-slate-700 truncate">{currentUser?.fullName}</span>
                </div>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                  aria-label="Close navigation"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1 mb-4">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        onTabChange(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl text-sm ${
                        isActive
                          ? theme.sidebarActive
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.badgeCount !== undefined && item.badgeCount > 0 && (
                          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700">
                            {item.badgeCount}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-400" />
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="text-[11px] font-semibold uppercase text-slate-400 mb-2">Switch Demo Persona</div>
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
                  {DEMO_USERS.map((u) => (
                    <button
                      key={u.id}
                      onClick={async () => {
                        await switchDemoUser(u.email);
                        setMobileMenuOpen(false);
                        navigate(getTargetUrlForRole(u.role));
                      }}
                      className="min-h-[44px] p-2 border border-slate-200 rounded-xl text-left text-xs hover:bg-slate-50"
                    >
                      <div className="font-semibold text-slate-800 truncate">{u.role}</div>
                      <div className="text-[10px] text-slate-500 truncate">{u.fullName}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Content Area */}
        <main className="flex-1 w-full max-w-full min-w-0 overflow-x-clip app-main">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (automatically hides when virtual keyboard opens) */}
      <nav className="mobile-bottom-nav lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-slate-200 z-30 px-1 px-safe pt-1 pb-safe shadow-lg">
        <div className="flex items-stretch justify-between gap-0.5 max-w-lg mx-auto">
          {primaryBottomItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`flex-1 min-w-0 flex flex-col items-center justify-center min-h-[46px] py-1 px-1 rounded-xl transition-colors relative ${
                  isActive ? theme.tag + ' font-bold bg-slate-50' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5 shrink-0" />
                <span className="text-[10px] leading-tight tracking-tight truncate w-full text-center">
                  {item.shortLabel || item.label}
                </span>
                {item.badgeCount !== undefined && item.badgeCount > 0 && (
                  <span className="absolute top-1 right-2.5 w-2 h-2 rounded-full bg-rose-500" />
                )}
              </button>
            );
          })}

          {hasOverflowTabs && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className={`flex-1 min-w-0 flex flex-col items-center justify-center min-h-[46px] py-1 px-1 rounded-xl transition-colors relative ${
                mobileMenuOpen ? theme.tag + ' font-bold bg-slate-50' : 'text-slate-500 hover:text-slate-700'
              }`}
              aria-label="More navigation tabs"
            >
              <MoreHorizontal className="w-5 h-5 mb-0.5 shrink-0" />
              <span className="text-[10px] leading-tight tracking-tight truncate w-full text-center">
                More
              </span>
              {hiddenBottomBadgeCount > 0 && (
                <span className="absolute top-1 right-2.5 w-2 h-2 rounded-full bg-rose-500" />
              )}
            </button>
          )}
        </div>
      </nav>
    </div>
  );
};
