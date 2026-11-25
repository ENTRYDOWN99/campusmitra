import React, { useState, useEffect } from 'react';
import {
  ThumbsUp,
  ThumbsDown,
  MessageSquareQuote,
  Clock,
  CheckCircle2,
  AlertCircle,
  Wrench,
  Search,
  Filter,
  Image as ImageIcon,
  UserCheck,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { complaintService } from '../../services/complaintService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  ComplaintReaction,
  ComplaintUpdate,
} from '../../types';

interface Props {
  roleTheme?: 'blue' | 'rose' | 'amber' | 'emerald';
}

export const PublicComplaintBoard: React.FC<Props> = ({ roleTheme = 'blue' }) => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [reactions, setReactions] = useState<ComplaintReaction[]>([]);
  const [updates, setUpdates] = useState<ComplaintUpdate[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedComplaintId, setExpandedComplaintId] = useState<string | null>(null);

  useEffect(() => {
    const unsubComplaints = dbService.onCollectionSnapshot('complaints', (docs) => {
      // Public board shows complaints that are PUBLISHED, ASSIGNED, IN_PROGRESS, RESOLVED, CLOSED, etc.
      // (Excludes REJECTED_SPAM from public view)
      const validComplaints = (docs as Complaint[]).filter(
        (c) => c.status !== 'REJECTED_SPAM'
      );
      setComplaints(validComplaints);
    });

    const unsubReactions = dbService.onCollectionSnapshot('complaint_reactions', (docs) => {
      setReactions(docs as ComplaintReaction[]);
    });

    const unsubUpdates = dbService.onCollectionSnapshot('complaint_updates', (docs) => {
      setUpdates(docs as ComplaintUpdate[]);
    });

    return () => {
      unsubComplaints();
      unsubReactions();
      unsubUpdates();
    };
  }, []);

  const handleToggleReaction = async (complaintId: string, type: 'UP' | 'DOWN') => {
    if (!currentUser) {
      showToast('Please log in to vote on grievances', 'error');
      return;
    }
    try {
      await complaintService.toggleReaction(currentUser.id, complaintId, type);
    } catch (err: any) {
      showToast(err.message || 'Failed to record vote', 'error');
    }
  };

  const getUserReaction = (complaintId: string): 'UP' | 'DOWN' | null => {
    if (!currentUser) return null;
    const r = reactions.find(
      (react) => react.complaintId === complaintId && react.userId === currentUser.id
    );
    return r ? r.reactionType : null;
  };

  const filteredComplaints = complaints
    .filter((c) => {
      if (selectedCategory !== 'ALL' && c.category !== selectedCategory) return false;
      if (selectedStatus !== 'ALL' && c.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesSubject = c.subject.toLowerCase().includes(q);
        const matchesDesc = c.description.toLowerCase().includes(q);
        const matchesAlias = c.alias.toLowerCase().includes(q);
        if (!matchesSubject && !matchesDesc && !matchesAlias) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const getStatusBadge = (status: ComplaintStatus) => {
    switch (status) {
      case 'SUBMITTED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Submitted
          </span>
        );
      case 'UNDER_REVIEW':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Under Review
          </span>
        );
      case 'PUBLISHED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 flex items-center gap-1">
            <MessageSquareQuote className="w-3 h-3" /> Public
          </span>
        );
      case 'ASSIGNED':
      case 'IN_PROGRESS':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-orange-100 text-orange-800 flex items-center gap-1">
            <Wrench className="w-3 h-3" /> In Progress
          </span>
        );
      case 'RESOLVED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Resolved
          </span>
        );
      case 'CLOSED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> Closed
          </span>
        );
      case 'REOPENED':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" /> Reopened
          </span>
        );
      default:
        return null;
    }
  };

  const getCategoryIcon = (category: ComplaintCategory) => {
    switch (category) {
      case 'FACILITY':
        return '🏢';
      case 'TEACHER':
        return '👨‍🏫';
      case 'STUDENT':
        return '👥';
      default:
        return '📋';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <MessageSquareQuote className={`w-5 h-5 text-${roleTheme}-600`} />
            Campus Public Grievance Board
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time feed of campus issues. Identity protected with cryptographic random aliases.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search alias, issue, lab..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-1 text-xs font-bold text-slate-400 mr-2">
          <Filter className="w-3.5 h-3.5" />
          <span>Category:</span>
        </div>
        {['ALL', 'FACILITY', 'TEACHER', 'STUDENT', 'OTHER'].map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              selectedCategory === cat
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {cat}
          </button>
        ))}

        <div className="h-4 w-px bg-slate-200 mx-2 hidden sm:block" />

        <div className="flex items-center gap-1 text-xs font-bold text-slate-400 mr-2">
          <span>Status:</span>
        </div>
        {['ALL', 'SUBMITTED', 'ASSIGNED', 'RESOLVED', 'CLOSED'].map((st) => (
          <button
            key={st}
            onClick={() => setSelectedStatus(st)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              selectedStatus === st
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Complaints List */}
      {filteredComplaints.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <MessageSquareQuote className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-700">No grievances found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            No complaints match the current category and status filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredComplaints.map((c) => {
            const userReaction = getUserReaction(c.id);
            const complaintUpdates = updates
              .filter((u) => u.complaintId === c.id)
              .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
            const isExpanded = expandedComplaintId === c.id;

            return (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition-shadow space-y-4"
              >
                {/* Header row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl" title={c.category}>
                      {getCategoryIcon(c.category)}
                    </span>
                    <div>
                      <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200/60">
                        {c.alias}
                      </span>
                      <span className="text-xs text-slate-400 ml-2">
                        {new Date(c.createdAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {c.escalatedToPrincipal && (
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-rose-100 text-rose-800 border border-rose-300 animate-pulse flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 text-rose-600" />
                        ESCALATED TO PRINCIPAL
                      </span>
                    )}
                    {getStatusBadge(c.status)}
                  </div>
                </div>

                {/* Content */}
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                    {c.subject}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                    {c.description}
                  </p>
                  {c.targetEntityName && (
                    <p className="text-[11px] text-slate-400 mt-2 font-medium">
                      Pertains to: <span className="text-slate-700 font-semibold">{c.targetEntityName}</span>
                    </p>
                  )}
                </div>

                {/* Photo Attachments Preview */}
                {c.photoUrls && c.photoUrls.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <ImageIcon className="w-3 h-3" /> Attached Proof Photos:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {c.photoUrls.map((url, i) => (
                        <a
                          key={i}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 block hover:opacity-90 transition-opacity"
                        >
                          <img src={url} alt="Proof" className="w-full h-full object-cover" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {/* Footer Bar: Reactions & Expand Timeline */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                  {/* Reaction Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleReaction(c.id, 'UP')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        userReaction === 'UP'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{c.thumbsUpCount || 0}</span>
                    </button>

                    <button
                      onClick={() => handleToggleReaction(c.id, 'DOWN')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        userReaction === 'DOWN'
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                      <span>{c.thumbsDownCount || 0}</span>
                    </button>
                  </div>

                  {/* Resolution Updates Toggle */}
                  {complaintUpdates.length > 0 && (
                    <button
                      onClick={() => setExpandedComplaintId(isExpanded ? null : c.id)}
                      className="text-xs font-bold text-blue-600 hover:text-blue-700 cursor-pointer flex items-center gap-1"
                    >
                      <span>
                        {isExpanded
                          ? 'Hide Resolution Progress'
                          : `View Resolution Timeline (${complaintUpdates.length} updates)`}
                      </span>
                    </button>
                  )}
                </div>

                {/* Expanded Timeline */}
                {isExpanded && complaintUpdates.length > 0 && (
                  <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-200/80 space-y-3 mt-2">
                    <p className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                      Official Resolution Log:
                    </p>
                    <div className="space-y-3 pl-2 border-l-2 border-blue-200">
                      {complaintUpdates.map((u) => (
                        <div key={u.id} className="text-xs space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-800">
                              {u.authorRole === 'ADMIN' || u.authorRole === 'SUPER_ADMIN'
                                ? 'College Administration'
                                : 'Assigned Faculty / HOD'}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(u.createdAt).toLocaleDateString('en-IN', {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {u.newStatus && (
                              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">
                                {u.newStatus}
                              </span>
                            )}
                          </div>
                          <p className="text-slate-600 leading-relaxed">{u.updateText}</p>
                          {u.proofPhotoUrls && u.proofPhotoUrls.length > 0 && (
                            <div className="flex gap-2 pt-1">
                              {u.proofPhotoUrls.map((p, pi) => (
                                <a
                                  key={pi}
                                  href={p}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 block"
                                >
                                  <img
                                    src={p}
                                    alt="Completion Proof"
                                    className="w-full h-full object-cover"
                                  />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
