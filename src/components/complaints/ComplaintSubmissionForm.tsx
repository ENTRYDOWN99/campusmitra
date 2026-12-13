import React, { useState } from 'react';
import {
  ShieldCheck,
  Upload,
  X,
  CheckCircle2,
  AlertTriangle,
  Send,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { complaintService } from '../../services/complaintService';
import type { ComplaintCategory } from '../../types';

interface Props {
  onSuccess?: (complaintId: string) => void;
}

export const ComplaintSubmissionForm: React.FC<Props> = ({ onSuccess }) => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [category, setCategory] = useState<ComplaintCategory>('FACILITY');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [targetEntityName, setTargetEntityName] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [inputUrl, setInputUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedAlias, setSubmittedAlias] = useState<string | null>(null);

  const categories: { id: ComplaintCategory; label: string; desc: string; icon: string }[] = [
    {
      id: 'FACILITY',
      label: 'Campus Facility',
      desc: 'Lab equipment, classroom AC, projector, restrooms, electricity',
      icon: '🏢',
    },
    {
      id: 'TEACHER',
      label: 'Faculty / Academic',
      desc: 'Lecture pace, syllabus coverage, doubt resolution, schedule',
      icon: '👨‍🏫',
    },
    {
      id: 'STUDENT',
      label: 'Student / Peer',
      desc: 'Ragging, harassment, unfair peer conduct, dispute',
      icon: '👥',
    },
    {
      id: 'OTHER',
      label: 'Other / Admin',
      desc: 'Canteen, transport, library, administrative office',
      icon: '📋',
    },
  ];

  const handleAddSamplePhoto = (sampleUrl: string) => {
    if (photoUrls.length >= 3) {
      showToast('Maximum 3 photos allowed per complaint', 'error');
      return;
    }
    setPhotoUrls((prev) => [...prev, sampleUrl]);
  };

  const handleAddCustomUrl = () => {
    if (!inputUrl.trim()) return;
    if (photoUrls.length >= 3) {
      showToast('Maximum 3 photos allowed per complaint', 'error');
      return;
    }
    setPhotoUrls((prev) => [...prev, inputUrl.trim()]);
    setInputUrl('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    if (photoUrls.length >= 3) {
      showToast('Maximum 3 photos allowed per complaint', 'error');
      return;
    }

    const file = files[0];
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrls((prev) => [...prev, reader.result as string]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemovePhoto = (index: number) => {
    setPhotoUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!subject.trim()) {
      showToast('Please enter a brief subject for your complaint', 'error');
      return;
    }
    if (!description.trim() || description.trim().length < 15) {
      showToast('Please provide a detailed description (min 15 characters)', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await complaintService.submitComplaint(currentUser, {
        category,
        subject: subject.trim(),
        description: description.trim(),
        photoUrls,
        targetEntityName: targetEntityName.trim() || undefined,
      });

      setSubmittedAlias(res.complaint.alias);
      showToast(`Complaint submitted anonymously as ${res.complaint.alias}!`, 'success');
      if (onSuccess) {
        onSuccess(res.complaint.id);
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to submit complaint', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmittedAlias(null);
    setSubject('');
    setDescription('');
    setTargetEntityName('');
    setPhotoUrls([]);
  };

  if (submittedAlias) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-sm text-center max-w-2xl mx-auto space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
            Complaint Filed Anonymously
          </span>
          <h2 className="text-2xl font-extrabold text-slate-900">Your Identity is Protected</h2>
          <p className="text-slate-600 text-sm max-w-md mx-auto">
            Your complaint has been registered with a randomly generated public identifier. College teachers and peers will never see your name or roll number.
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 max-w-sm mx-auto">
          <p className="text-xs text-slate-500 font-medium">Your Public Anonymous Alias</p>
          <p className="text-3xl font-black text-blue-600 tracking-wider mt-1">{submittedAlias}</p>
          <p className="text-xs text-slate-400 mt-2">
            Status: <span className="font-semibold text-amber-600">SUBMITTED (Under Review)</span>
          </p>
        </div>

        <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-left text-xs text-blue-800 space-y-1">
          <p className="font-semibold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            Identity Vault Safeguards:
          </p>
          <p>
            Your real credentials (<span className="font-mono">{currentUser?.fullName}</span>, <span className="font-mono">{currentUser?.studentRollNo}</span>) are locked into the server Identity Vault. Administrators can only view your identity by providing a legally audited formal justification.
          </p>
        </div>

        <div className="pt-2">
          <button
            onClick={handleReset}
            className="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 shadow-md shadow-blue-500/20 transition-all cursor-pointer"
          >
            Submit Another Complaint
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-stack">
      {/* Privacy Guarantee Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl sm:rounded-3xl adaptive-hero text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-200 text-xs font-semibold backdrop-blur-md">
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            Complete Anonymity & Zero-Retaliation Policy
          </div>
          <h2 className="text-lg sm:text-2xl font-black tracking-tight">
            Submit a Campus Grievance with Absolute Privacy
          </h2>
          <p className="text-blue-100/90 text-xs sm:text-sm leading-relaxed">
            Every submission generates a cryptographic random alias (e.g. <span className="font-mono font-bold text-amber-300">Student-7F3A</span>). Your real name and roll number are stored exclusively in the isolated <span className="underline decoration-amber-400 font-semibold">Identity Vault</span>, invisible to professors and peers.
          </p>
        </div>
      </div>

      {/* Main Submission Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 adaptive-card shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Category Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              1. Grievance Category <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {categories.map((c) => {
                const isSelected = category === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`p-4 rounded-2xl text-left border transition-all cursor-pointer ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-600/20 shadow-sm'
                        : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xl">{c.icon}</span>
                      {isSelected && <Sparkles className="w-4 h-4 text-blue-600" />}
                    </div>
                    <p className={`text-sm font-bold ${isSelected ? 'text-blue-900' : 'text-slate-800'}`}>
                      {c.label}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-snug">
                      {c.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Target Entity / Department / Person (Optional) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                2. Subject Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Water leak in Chemistry Lab 304"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-slate-900 font-medium"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Target Entity / Person / Room <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={targetEntityName}
                onChange={(e) => setTargetEntityName(e.target.value)}
                placeholder="e.g. Room 201 Projector or Prof. Name"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-slate-900"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Used to prevent conflicts of interest (the person named can never be assigned this complaint).
              </p>
            </div>
          </div>

          {/* 3. Detailed Description */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                3. Detailed Description <span className="text-rose-500">*</span>
              </label>
              <span className="text-xs text-slate-400 font-medium">
                {description.length} characters (min 15)
              </span>
            </div>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide exact facts, location, timing, and details. Do not include personal names of your own friends if you wish to maintain full anonymity."
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-slate-900 resize-none leading-relaxed"
              required
            />
          </div>

          {/* 4. Photo Proof Attachments (Max 3) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                4. Photo Proof Attachments
                <span className="text-xs font-normal text-slate-400">({photoUrls.length}/3 photos)</span>
              </label>
              <span className="text-[11px] text-slate-500">Helps campus maintenance verify the issue</span>
            </div>

            {/* Photo Previews */}
            {photoUrls.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {photoUrls.map((url, idx) => (
                  <div
                    key={idx}
                    className="relative w-24 h-24 rounded-xl overflow-hidden border border-slate-200 shadow-sm group bg-slate-100"
                  >
                    <img src={url} alt={`Proof ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleRemovePhoto(idx)}
                      className="absolute top-1 right-1 p-1 bg-black/70 hover:bg-rose-600 text-white rounded-full transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-[10px] text-white font-medium">
                      #{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Photo Upload Controls */}
            {photoUrls.length < 3 && (
              <div className="border border-dashed border-slate-300 rounded-2xl p-4 bg-slate-50/50 space-y-3">
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <label className="flex-1 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 text-slate-700 text-xs font-bold cursor-pointer transition-colors shadow-sm">
                    <Upload className="w-4 h-4 text-blue-600" />
                    Upload Image File
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>

                  <div className="flex-1 w-full flex gap-2">
                    <input
                      type="url"
                      value={inputUrl}
                      onChange={(e) => setInputUrl(e.target.value)}
                      placeholder="Paste Image URL..."
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomUrl}
                      className="px-3 py-2 rounded-xl bg-slate-800 text-white text-xs font-semibold hover:bg-slate-900 cursor-pointer"
                    >
                      Attach
                    </button>
                  </div>
                </div>

                {/* Quick Demo Photo Presets */}
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-[11px] text-slate-400 font-medium">Quick demo attachments:</span>
                  <button
                    type="button"
                    onClick={() =>
                      handleAddSamplePhoto(
                        'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=800&auto=format&fit=crop&q=60'
                      )
                    }
                    className="text-[11px] px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors cursor-pointer"
                  >
                    Lab Wiring Sample
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleAddSamplePhoto(
                        'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800&auto=format&fit=crop&q=60'
                      )
                    }
                    className="text-[11px] px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-300 transition-colors cursor-pointer"
                  >
                    Broken Device Sample
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Notice & Submit Action */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>False or abusive complaints violate campus policy. Real identity can be unmasked by Admin with audit trail.</span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Generating Alias & Encrypting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Submit Grievance Anonymously
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
