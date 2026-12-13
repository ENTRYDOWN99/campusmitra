import React, { useState, useEffect, useMemo } from 'react';
import {
  Library,
  Calendar,
  Download,
  Search,
  Filter,
  CheckCircle2,
  FileText,
  User as UserIcon,
  ChevronRight,
  FolderOpen,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import type { DepartmentNote, AcademicYear, Subject } from '../../types';

export const DepartmentNotesLibrary: React.FC = () => {
  const { currentUser } = useAuth();

  const [notes, setNotes] = useState<DepartmentNote[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);

  // Selected filters
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<string>('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [selectedExamYear, setSelectedExamYear] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    // 1. Listen to academic_years
    const unsubYears = dbService.onCollectionSnapshot('academic_years', (docs) => {
      const active = (docs as AcademicYear[]).filter((ay) => ay.isActive !== false);
      setAcademicYears(active);
    });

    // 2. Listen to subjects
    const unsubSubs = dbService.onCollectionSnapshot('subjects', (docs) => {
      setSubjects(docs as Subject[]);
    });

    // 3. Listen to department_notes (Only APPROVED for students)
    const unsubNotes = dbService.onCollectionSnapshot('department_notes', (docs) => {
      const all = docs as DepartmentNote[];
      const approvedOnly = all.filter((n) => n.approvalStatus === 'APPROVED');
      setNotes(approvedOnly);
    });

    return () => {
      unsubYears();
      unsubSubs();
      unsubNotes();
    };
  }, []);

  // Set default Academic Year to student's academic year or first available
  useEffect(() => {
    if (academicYears.length > 0 && !selectedAcademicYearId) {
      if (currentUser?.academicYearId) {
        const found = academicYears.find((ay) => ay.id === currentUser.academicYearId);
        if (found) {
          setSelectedAcademicYearId(found.id);
          return;
        }
      }
      if (currentUser?.academicYear) {
        const found = academicYears.find(
          (ay) => ay.code.toLowerCase() === currentUser.academicYear?.toLowerCase()
        );
        if (found) {
          setSelectedAcademicYearId(found.id);
          return;
        }
      }
      // Fallback to first
      setSelectedAcademicYearId(academicYears[0].id);
    }
  }, [academicYears, currentUser, selectedAcademicYearId]);

  // Cascading: Subjects available for the selected Academic Year
  const availableSubjects = useMemo(() => {
    if (!selectedAcademicYearId) return [];
    const chosenAY = academicYears.find((ay) => ay.id === selectedAcademicYearId);
    return subjects.filter((s) => {
      if (s.academicYearId && s.academicYearId === selectedAcademicYearId) return true;
      if (chosenAY && s.academicYearCode && s.academicYearCode.toUpperCase() === chosenAY.code.toUpperCase()) return true;
      // Also match if notes exist for this subject under this academic year
      const hasNote = notes.some(
        (n) => n.academicYearId === selectedAcademicYearId && (n.subjectId === s.id || n.subjectName === s.name)
      );
      return hasNote;
    });
  }, [selectedAcademicYearId, subjects, academicYears, notes]);

  // Auto-select first available subject if current selection is invalid
  useEffect(() => {
    if (availableSubjects.length > 0) {
      const exists = availableSubjects.some((s) => s.id === selectedSubjectId);
      if (!exists) {
        setSelectedSubjectId(availableSubjects[0].id);
      }
    } else {
      setSelectedSubjectId('');
    }
  }, [availableSubjects, selectedSubjectId]);

  // Cascading: Exam Years available for the selected Subject & Academic Year
  const availableExamYears = useMemo(() => {
    if (!selectedAcademicYearId || !selectedSubjectId) return [];
    const matchedNotes = notes.filter(
      (n) =>
        (n.academicYearId === selectedAcademicYearId ||
          academicYears.find((ay) => ay.id === selectedAcademicYearId)?.code === n.academicYearName) &&
        (n.subjectId === selectedSubjectId ||
          availableSubjects.find((s) => s.id === selectedSubjectId)?.name === n.subjectName)
    );
    const yearSet = new Set<number>();
    matchedNotes.forEach((n) => {
      if (n.examYear) yearSet.add(n.examYear);
    });
    // Add default options if none in notes so user can still choose
    if (yearSet.size === 0) {
      yearSet.add(2025);
      yearSet.add(2024);
    }
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [selectedAcademicYearId, selectedSubjectId, notes, academicYears, availableSubjects]);

  // Auto-select first available exam year if current selection is invalid
  useEffect(() => {
    if (availableExamYears.length > 0) {
      const numVal = parseInt(selectedExamYear, 10);
      if (!selectedExamYear || !availableExamYears.includes(numVal)) {
        setSelectedExamYear(String(availableExamYears[0]));
      }
    } else {
      setSelectedExamYear('');
    }
  }, [availableExamYears, selectedExamYear]);

  // Get active names for display & breadcrumb
  const currentAcademicYear = academicYears.find((ay) => ay.id === selectedAcademicYearId);
  const currentSubject = subjects.find((s) => s.id === selectedSubjectId);

  // Filter notes based on cascading hierarchy + search query
  const filteredNotes = useMemo(() => {
    return notes.filter((note) => {
      // Academic Year match
      const ayMatch =
        note.academicYearId === selectedAcademicYearId ||
        (currentAcademicYear && note.academicYearName === currentAcademicYear.code);
      if (!ayMatch) return false;

      // Subject match
      const subMatch =
        note.subjectId === selectedSubjectId ||
        (currentSubject && note.subjectName.toLowerCase() === currentSubject.name.toLowerCase());
      if (!subMatch) return false;

      // Exam Year match
      if (selectedExamYear && note.examYear !== parseInt(selectedExamYear, 10)) {
        return false;
      }

      // Search box filter by title or description
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = note.title.toLowerCase().includes(q);
        const descMatch = (note.description || '').toLowerCase().includes(q);
        if (!titleMatch && !descMatch) return false;
      }

      return true;
    });
  }, [notes, selectedAcademicYearId, currentAcademicYear, selectedSubjectId, currentSubject, selectedExamYear, searchQuery]);

  return (
    <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 adaptive-card shadow-sm space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-blue-50 text-blue-600">
              <Library className="w-5 h-5" />
            </span>
            <div>
              <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 block">
                Official Department Repository
              </span>
              <h3 className="text-lg font-black text-slate-900">Department Notes Library</h3>
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Access vetted curriculum notes, previous year question banks, and solution manuals structured by Academic Year, Subject, and Exam Year.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 font-bold text-xs border border-blue-200/60">
            <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
            {filteredNotes.length} Verified {filteredNotes.length === 1 ? 'Note' : 'Notes'}
          </span>
        </div>
      </div>

      {/* 3 Cascading Selectors & Search Box (Mobile Friendly: stacks vertically) */}
      <div className="space-y-4 bg-slate-50/70 p-4 rounded-2xl border border-slate-200/70">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-blue-600" />
            Select Hierarchy (Academic Year &rarr; Subject &rarr; Exam Year)
          </span>
          {currentUser?.academicYear && (
            <button
              onClick={() => {
                const myAY = academicYears.find(
                  (ay) => ay.code.toLowerCase() === currentUser.academicYear?.toLowerCase()
                );
                if (myAY) setSelectedAcademicYearId(myAY.id);
              }}
              className="text-[11px] font-bold text-blue-600 hover:text-blue-800 transition-colors"
            >
              Reset to My Academic Year ({currentUser.academicYear})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* 1. Academic Year */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Academic Year <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedAcademicYearId}
              onChange={(e) => setSelectedAcademicYearId(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
            >
              {academicYears.map((ay) => (
                <option key={ay.id} value={ay.id}>
                  {ay.code} — {ay.name}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Subject (Cascades from Academic Year) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Subject <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              disabled={availableSubjects.length === 0}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs disabled:opacity-50"
            >
              {availableSubjects.length === 0 ? (
                <option value="">No subjects found</option>
              ) : (
                availableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code ? `${s.code} - ` : ''}{s.name}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* 3. Exam Year (Cascades from Subject) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Exam Year <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedExamYear}
              onChange={(e) => setSelectedExamYear(e.target.value)}
              disabled={availableExamYears.length === 0}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs disabled:opacity-50"
            >
              {availableExamYears.length === 0 ? (
                <option value="">No exam years found</option>
              ) : (
                availableExamYears.map((yr) => (
                  <option key={yr} value={yr}>
                    Exam Year {yr}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>

        {/* Search input filtering by title */}
        <div className="relative pt-1">
          <Search className="w-4 h-4 absolute left-3 top-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes by title or keywords..."
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
          />
        </div>
      </div>

      {/* Breadcrumb Navigation: e.g. FY.BSC.IT / Data Structures / 2025 */}
      <div className="flex items-center flex-wrap gap-2 text-xs bg-blue-50/50 border border-blue-100 rounded-xl px-3.5 py-2 text-slate-600 font-semibold">
        <span className="text-slate-400">Path:</span>
        <span className="text-blue-900 font-bold">
          {currentAcademicYear?.code || 'Academic Year'}
        </span>
        <ChevronRight className="w-3.5 h-3.5 text-blue-400 shrink-0" />
        <span className="text-blue-900 font-bold">
          {currentSubject?.name || 'Subject'}
        </span>
        <ChevronRight className="w-3.5 h-3.5 text-blue-400 shrink-0" />
        <span className="text-blue-900 font-bold">
          {selectedExamYear ? `Exam Year ${selectedExamYear}` : 'Exam Year'}
        </span>
      </div>

      {/* Matching Notes Grid / Empty State */}
      {filteredNotes.length === 0 ? (
        <div className="py-12 px-4 text-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 space-y-2">
          <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <h4 className="text-sm font-bold text-slate-700">No notes uploaded yet for this selection.</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Faculty members have not uploaded notes for {currentAcademicYear?.code || 'this Academic Year'} in{' '}
            {currentSubject?.name || 'this Subject'} ({selectedExamYear || 'current year'}), or the notes are currently pending Admin moderation.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredNotes.map((note) => {
            const dateStr = note.createdAt ? new Date(note.createdAt).toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            }) : 'Recent';

            return (
              <div
                key={note.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] font-black text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
                      <FileText className="w-3 h-3 text-blue-600" />
                      {note.fileType || 'PDF'}
                    </span>
                    <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Vetted Note
                    </span>
                  </div>

                  <div>
                    <h4 className="font-extrabold text-slate-900 text-sm leading-snug">{note.title}</h4>
                    {note.description && (
                      <p className="text-slate-600 text-xs mt-1.5 leading-relaxed line-clamp-2">
                        {note.description}
                      </p>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-500 space-y-1 pt-1">
                    <div className="flex items-center gap-1.5">
                      <UserIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Uploaded by: <strong className="text-slate-700">{note.uploadedByName}</strong></span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      <span>Uploaded: {dateStr}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    {note.academicYearName} • {note.examYear}
                  </span>
                  <a
                    href={note.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 shadow-2xs transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Note
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
