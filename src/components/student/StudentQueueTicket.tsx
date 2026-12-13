import React from 'react';
import { BellRing, X, Users } from 'lucide-react';
import type { QueueEntry, User, Room } from '../../types';
import { facultyService } from '../../services/facultyService';
import { useToast } from '../../context/ToastContext';

interface StudentQueueTicketProps {
  entry: QueueEntry;
  facultyUser?: User;
  cabinRoom?: Room;
  aheadCount: number;
}

export const StudentQueueTicket: React.FC<StudentQueueTicketProps> = ({
  entry,
  facultyUser,
  cabinRoom,
  aheadCount,
}) => {
  const { addToast } = useToast();
  const isCalled = entry.status === 'CALLED';

  const handleCancel = async () => {
    if (confirm('Are you sure you want to cancel your queue ticket?')) {
      try {
        await facultyService.cancelQueueTicket(entry.id);
        addToast('info', 'Queue Ticket Cancelled', 'Your virtual token was released.');
      } catch (err: any) {
        addToast('error', 'Cancellation failed', err.message);
      }
    }
  };

  return (
    <div
      className={`rounded-2xl sm:rounded-3xl border-2 adaptive-card shadow-xl transition-all animate-fade-in relative overflow-hidden ${
        isCalled
          ? 'bg-gradient-to-tr from-emerald-600 via-teal-600 to-emerald-700 text-white border-emerald-400 ring-4 ring-emerald-400/40'
          : 'bg-white text-slate-900 border-blue-400 ring-4 ring-blue-500/10'
      }`}
    >
      {/* Background Decor */}
      <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 pointer-events-none transform skew-x-12" />

      <div className="relative z-10">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100/30 mb-4">
          <div className="flex items-center gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                isCalled
                  ? 'bg-white text-emerald-800 animate-bounce'
                  : 'bg-blue-50 text-blue-800 border border-blue-200'
              }`}
            >
              {isCalled ? '🔔 IT IS YOUR TURN NOW!' : 'LIVE VIRTUAL QUEUE TICKET'}
            </span>
          </div>

          {!isCalled && (
            <button
              onClick={handleCancel}
              className="text-slate-400 hover:text-rose-600 p-1 rounded-lg text-xs flex items-center gap-1 transition-colors"
              title="Cancel Ticket"
            >
              <X className="w-4 h-4" />
              <span>Cancel Ticket</span>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6">
          <div>
            <div className="flex flex-wrap items-baseline gap-2 sm:gap-3">
              <span className="text-3xl sm:text-5xl font-black tracking-tight">
                Token #{entry.tokenNumber}
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-lg ${
                  isCalled ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {isCalled ? 'STATUS: CALLED' : 'STATUS: WAITING'}
              </span>
            </div>

            <div className={`mt-2 text-sm font-semibold ${isCalled ? 'text-white' : 'text-slate-800'}`}>
              Faculty: {facultyUser ? facultyUser.fullName : 'Faculty Member'}
            </div>

            <div className={`text-xs mt-0.5 ${isCalled ? 'text-emerald-100' : 'text-slate-500'}`}>
              Location: {cabinRoom ? `Cabin ${cabinRoom.roomNumber} (${cabinRoom.building}, Floor ${cabinRoom.floor})` : 'Faculty Cabin'}
            </div>

            {entry.notes && (
              <div
                className={`mt-3 text-xs p-2.5 rounded-xl ${
                  isCalled ? 'bg-white/15 text-white border border-white/20' : 'bg-slate-50 text-slate-600'
                }`}
              >
                <span className="font-semibold">Your Note:</span> {entry.notes}
              </div>
            )}
          </div>

          {/* Position Indicator */}
          <div className="flex flex-col items-center justify-center p-5 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/20 text-center min-w-[180px]">
            {isCalled ? (
              <>
                <BellRing className="w-10 h-10 text-yellow-300 animate-bounce mb-1" />
                <div className="text-sm font-black uppercase tracking-wider text-white">Enter Cabin Now</div>
                <div className="text-[11px] text-emerald-100 mt-1">
                  Prof. {facultyUser?.fullName || 'Faculty'} is waiting
                </div>
              </>
            ) : (
              <>
                <Users className="w-8 h-8 text-blue-600 mb-1" />
                <div className="text-2xl font-black text-slate-900">{aheadCount}</div>
                <div className="text-xs font-semibold text-slate-500">
                  {aheadCount === 0 ? 'You are next in line!' : `Student${aheadCount > 1 ? 's' : ''} ahead of you`}
                </div>
                <div className="text-[10px] text-slate-400 mt-1">Updates live automatically</div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
