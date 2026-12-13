import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  Calendar,
  Users,
  FileWarning,
  GraduationCap,
  Info,
  X,
  ExternalLink,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { Notification, NotificationType } from '../../types';

interface Props {
  onNavigateTab?: (tabId: string) => void;
  inline?: boolean;
}

export const NotificationsInbox: React.FC<Props> = ({ onNavigateTab, inline = false }) => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [filterType, setFilterType] = useState<string>('ALL');

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!currentUser) return;

    const unsub = dbService.onCollectionSnapshot('notifications', (docs) => {
      const all = docs as Notification[];
      // User sees notifications addressed to them, or broadcast 'ALL'
      const mine = all
        .filter((n) => n.recipientUserId === currentUser.id || n.recipientUserId === 'ALL')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setNotifications(mine);
    });

    return () => unsub();
  }, [currentUser]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAsRead = async (notifId: string) => {
    try {
      await dbService.updateDocument('notifications', notifId, {
        isRead: true,
      });
    } catch (err: any) {
      console.warn('Failed to mark read', err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const unread = notifications.filter((n) => !n.isRead);
      for (const n of unread) {
        await dbService.updateDocument('notifications', n.id, {
          isRead: true,
        });
      }
      showToast('All notifications marked as read', 'success');
    } catch (err: any) {
      console.warn('Failed to mark all as read', err);
      showToast('Failed to mark all as read', 'error');
    }
  };

  const handleDelete = async (notifId: string) => {
    try {
      await dbService.deleteDocument('notifications', notifId);
    } catch (err: any) {
      console.warn('Failed to delete notification', err);
    }
  };

  const getTypeIcon = (type: NotificationType) => {
    switch (type) {
      case 'QUEUE':
        return <Users className="w-3.5 h-3.5 text-blue-600" />;
      case 'APPOINTMENT':
        return <Calendar className="w-3.5 h-3.5 text-purple-600" />;
      case 'COMPLAINT':
        return <FileWarning className="w-3.5 h-3.5 text-rose-600" />;
      case 'KT':
        return <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />;
      default:
        return <Info className="w-3.5 h-3.5 text-slate-600" />;
    }
  };

  const filtered = notifications.filter((n) => {
    if (filterType === 'ALL') return true;
    if (filterType === 'UNREAD') return !n.isRead;
    return n.type === filterType;
  });

  if (inline) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-xl">
              <Bell className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h3 className="text-base font-extrabold tracking-tight">Notification Center</h3>
              <p className="text-xs text-slate-400">Real-time alerts, queue calls & updates</p>
            </div>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500 text-white text-xs font-bold ml-2">
                {unreadCount} unread
              </span>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-xl text-slate-200 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Mark all as read"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark all as read</span>
            </button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-2 overflow-x-auto text-xs">
          {['ALL', 'UNREAD', 'QUEUE', 'COMPLAINT', 'KT'].map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer whitespace-nowrap ${
                filterType === t
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 bg-white border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Notifications List */}
        <div className="max-h-[min(600px,calc(var(--app-dvh,100dvh)-15rem))] overflow-y-auto divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700">No notifications in this category</p>
              <p className="text-xs text-slate-500">You are completely up to date.</p>
            </div>
          ) : (
            filtered.map((n) => (
              <div
                key={n.id}
                className={`p-4 text-xs transition-colors space-y-1.5 relative group ${
                  n.isRead ? 'bg-white hover:bg-slate-50/70' : 'bg-blue-50/40 hover:bg-blue-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-slate-100 shrink-0">{getTypeIcon(n.type)}</div>
                    <span className="font-bold text-slate-900 text-sm">{n.title}</span>
                    {!n.isRead && (
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0 animate-pulse" />
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!n.isRead && (
                      <button
                        onClick={() => handleMarkAsRead(n.id)}
                        className="px-2 py-1 text-slate-500 hover:text-blue-600 bg-slate-100 hover:bg-blue-50 rounded-lg flex items-center gap-1 text-[11px] cursor-pointer"
                        title="Mark read"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Read</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleDelete(n.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                      title="Delete notification"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-slate-600 text-xs leading-relaxed pl-8">{n.body}</p>

                <div className="flex items-center justify-between text-[11px] text-slate-400 pl-8 pt-1">
                  <span>
                    {new Date(n.createdAt).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {n.linkUrl && onNavigateTab && (
                    <button
                      onClick={() => onNavigateTab(n.linkUrl!)}
                      className="text-blue-600 hover:text-blue-700 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <span>View details</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative" ref={popoverRef}>
      {/* Bell Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
        aria-label="View notifications inbox"
        title="Notifications Inbox"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Inbox Drawer */}
      {isOpen && (
        <div className="fixed sm:absolute left-2 right-2 sm:left-auto sm:right-0 top-[calc(var(--header-h)+2.75rem+env(safe-area-inset-top,0px))] sm:top-auto sm:mt-2 w-auto sm:w-96 bg-white border border-slate-200 rounded-2xl sm:rounded-3xl shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-rose-400" />
              <h3 className="text-sm font-extrabold tracking-tight">Notification Inbox</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                  {unreadCount} unread
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-[11px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center gap-1 overflow-x-auto text-[11px]">
            {['ALL', 'UNREAD', 'QUEUE', 'COMPLAINT', 'KT'].map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
                  filterType === t
                    ? 'bg-slate-800 text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Notifications List */}
          <div className="max-h-[min(22rem,calc(var(--app-dvh,100dvh)-11rem))] overflow-y-auto divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs space-y-1">
                <Bell className="w-6 h-6 mx-auto text-slate-300 mb-1" />
                <p className="font-semibold text-slate-600">No notifications found</p>
                <p className="text-[11px]">You are completely caught up!</p>
              </div>
            ) : (
              filtered.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 text-xs transition-colors space-y-1 relative group ${
                    n.isRead ? 'bg-white hover:bg-slate-50/70' : 'bg-blue-50/30 hover:bg-blue-50/60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <div className="p-1 rounded bg-slate-100 shrink-0">{getTypeIcon(n.type)}</div>
                      <span className="font-bold text-slate-900 line-clamp-1">{n.title}</span>
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 animate-pulse" />
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!n.isRead && (
                        <button
                          onClick={() => handleMarkAsRead(n.id)}
                          className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                          title="Mark read"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(n.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="text-slate-600 text-[11px] leading-relaxed pl-6">{n.body}</p>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pl-6 pt-1">
                    <span>
                      {new Date(n.createdAt).toLocaleDateString('en-IN', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    {n.linkUrl && onNavigateTab && (
                      <button
                        onClick={() => {
                          onNavigateTab(n.linkUrl!);
                          setIsOpen(false);
                        }}
                        className="text-blue-600 hover:text-blue-700 font-bold flex items-center gap-0.5 cursor-pointer"
                      >
                        <span>Open &rarr;</span>
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
