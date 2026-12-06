import React from 'react';
import { MessageCircle } from 'lucide-react';

interface MyThreadsBadgeProps {
  count: number;
  onClick?: () => void;
}

export const MyThreadsBadge: React.FC<MyThreadsBadgeProps> = ({ count, onClick }) => {
  if (count <= 0) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-bold shadow-xs transition-colors"
      aria-label={`${count} unread private thread notifications`}
    >
      <MessageCircle className="w-4 h-4 text-amber-700 shrink-0" />
      <span>
        {count} {count === 1 ? 'Admin Reply' : 'Admin Replies'}
      </span>
      <span className="w-2 h-2 rounded-full bg-amber-600 animate-pulse" />
    </button>
  );
};
