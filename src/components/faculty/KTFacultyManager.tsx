import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Upload,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  Users,
  ExternalLink,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { ktService } from '../../services/ktService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  KTStudent,
  KTStudyFile,
  FacultyProfile,
  Subject,
} from '../../types';

export const KTFacultyManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [facultyProfile, setFacultyProfile] = useState<FacultyProfile | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [ktStudents, setKtStudents] = useState<KTStudent[]>([]);
  const [studyFiles, setStudyFiles] = useState<KTStudyFile[]>([]);

  // Upload Form State
  const [selectedSubjectCode, setSelectedSubjectCode] = useState('CS401');
  const [fileTitle, setFileTitle] = useState('');
  const [fileDescription, setFileDescription] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileType, setFileType] = useState('PDF');
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (!currentUser) return;

    const unsubProfile = dbService.onDocSnapshot('faculty_profiles', currentUser.id, (data) => {
      setFacultyProfile(data as FacultyProfile);
    });

    const unsubSubjects = dbService.onCollectionSnapshot('subjects', (docs) => {
      setSubjects(docs as Subject[]);
    });

    const unsubStudents = dbService.onCollectionSnapshot('kt_students', (docs) => {
      setKtStudents(docs as KTStudent[]);
    });

    const unsubFiles = dbService.onCollectionSnapshot('kt_study_files', (docs) => {
      setStudyFiles(docs as KTStudyFile[]);
    });

    return () => {
      unsubProfile();
      unsubSubjects();
      unsubStudents();
      unsubFiles();
    };
  }, [currentUser]);

  // Subjects taught by this faculty member
  const taughtSubjects = subjects.filter((s) =>
    facultyProfile?.subjectsTaught?.includes(s.id) || s.code === 'CS401'
  );

  // KT students in taught subjects
  const mySubjectCodes = new Set(taughtSubjects.map((s) => s.code));
  const mySubjectKTs = ktStudents.filter((k) => mySubjectCodes.has(k.subjectCode));
  const pendingKTCount = mySubjectKTs.filter((k) => k.status === 'PENDING').length;
  const clearedKTCount = mySubjectKTs.filter((k) => k.status === 'CLEARED').length;

  // Study files uploaded by this faculty member
  const myFiles = studyFiles.filter((f) => f.uploadedByFacultyId === currentUser?.id);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!fileTitle.trim()) {
      showToast('Please enter a descriptive title for the study document', 'error');
      return;
    }
    if (!fileUrl.trim()) {
      showToast('Please provide a document link or sample URL', 'error');
      return;
    }

    const matchedSubject = subjects.find((s) => s.code === selectedSubjectCode);
    const subjectId = matchedSubject ? matchedSubject.id : `sub_${selectedSubjectCode.toLowerCase()}`;

    setIsUploading(true);
    try {
      await ktService.uploadStudyFile(
        currentUser,
        subjectId,
        selectedSubjectCode,
        fileTitle.trim(),
        fileDescription.trim(),
        fileUrl.trim(),
        fileType
      );
      showToast('Study file uploaded! Sent to Administration for approval.', 'success');
      setFileTitle('');
      setFileDescription('');
      setFileUrl('');
    } catch (err: any) {
      showToast(err.message || 'Failed to upload study file', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const loadSamplePreset = () => {
    setFileTitle('Distributed Systems: Consensus & Clock Sync Formula Sheet');
    setFileDescription('Handwritten summary of Vector Clocks and Byzantine fault recovery algorithms with 5 solved numericals.');
    setFileUrl('https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf');
    setFileType('PDF');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-slate-900 rounded-3xl p-6 sm:p-7 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 text-xs font-semibold backdrop-blur-md">
            <GraduationCap className="w-4 h-4 text-emerald-300" />
            Faculty Academic Recovery & KT Mentorship Desk
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            KT Student Demographics & Remedial Study Materials
          </h2>
          <p className="text-emerald-100/90 text-xs sm:text-sm leading-relaxed">
            Monitor students with supplementary backlog in your taught courses. Upload revision notes, question banks, and numerical solutions to help candidates clear their KT.
          </p>
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Pending KT Candidates</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-3xl font-black text-amber-600">{pendingKTCount}</p>
          <p className="text-xs text-slate-400">Awaiting re-examination in your subjects</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Cleared Supplementary</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-black text-emerald-600">{clearedKTCount}</p>
          <p className="text-xs text-slate-400">Passed backlog on re-evaluation</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Study Resources Uploaded</span>
            <BookOpen className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-3xl font-black text-slate-900">{myFiles.length}</p>
          <p className="text-xs text-slate-400">
            {myFiles.filter((f) => f.approvalStatus === 'APPROVED').length} approved by Admin
          </p>
        </div>
      </div>

      {/* Main Grid: Upload Form + Uploaded Files List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Upload Study Notes Form */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-emerald-600" />
              Upload Revision Document
            </h3>
            <button
              onClick={loadSamplePreset}
              className="text-xs text-emerald-700 hover:text-emerald-800 font-bold cursor-pointer"
            >
              Fill Sample Note
            </button>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>Rule 2:</strong> Study files reach students only after Admin verification. Once submitted, status remains <span className="font-bold underline">PENDING</span> until approved.
            </span>
          </div>

          <form onSubmit={handleUploadSubmit} className="space-y-4 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                Select Course / Subject
              </label>
              <select
                value={selectedSubjectCode}
                onChange={(e) => setSelectedSubjectCode(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 font-semibold"
              >
                {taughtSubjects.map((s) => (
                  <option key={s.id} value={s.code}>
                    {s.code} - {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                Document Title
              </label>
              <input
                type="text"
                value={fileTitle}
                onChange={(e) => setFileTitle(e.target.value)}
                placeholder="e.g. Unit 3 Numerical Solved Sheets"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                required
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                Description / Coverage
              </label>
              <textarea
                rows={2}
                value={fileDescription}
                onChange={(e) => setFileDescription(e.target.value)}
                placeholder="Explain what concepts or questions are solved..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  File URL / Link
                </label>
                <input
                  type="url"
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Format
                </label>
                <select
                  value={fileType}
                  onChange={(e) => setFileType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                >
                  <option value="PDF">PDF</option>
                  <option value="DOCX">DOCX</option>
                  <option value="ZIP">ZIP</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isUploading}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
            >
              {isUploading ? 'Submitting...' : 'Submit File for Admin Approval'}
            </button>
          </form>
        </div>

        {/* Right: Uploaded Files Status & Student List */}
        <div className="lg:col-span-7 space-y-5">
          {/* Files List */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center justify-between pb-2 border-b border-slate-100">
              <span>My Uploaded Study Files ({myFiles.length})</span>
              <span className="text-xs text-slate-400 font-normal">Real-time approval status</span>
            </h3>

            {myFiles.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                You have not uploaded any study materials yet.
              </div>
            ) : (
              <div className="space-y-3">
                {myFiles.map((f) => (
                  <div
                    key={f.id}
                    className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                          {f.subjectCode}
                        </span>
                        <h4 className="font-bold text-slate-900">{f.title}</h4>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          f.approvalStatus === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : f.approvalStatus === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {f.approvalStatus === 'APPROVED'
                          ? '✓ APPROVED BY ADMIN'
                          : f.approvalStatus === 'REJECTED'
                          ? '✗ REJECTED'
                          : '⏳ PENDING ADMIN REVIEW'}
                      </span>
                    </div>

                    <p className="text-slate-600 text-[11px] line-clamp-2">{f.description}</p>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                      <a
                        href={f.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 text-[11px]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Preview Resource ({f.fileType})
                      </a>
                      <span className="text-[10px] text-slate-400">
                        Uploaded on {new Date(f.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
