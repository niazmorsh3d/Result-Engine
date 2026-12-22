import React, {useMemo, useState} from 'react';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {generateSampleStudents} from '../data/presets';
import type {
  ClassWorkspace,
  StudentComputedResult,
  StudentRecord,
} from '../types/result';
import {
  downloadTemplateWorkbook,
  parseStudentsFromSpreadsheet,
} from '../utils/excelCsv';
import {
  CLASS_LABELS,
  formatNumber,
  formatOrdinalBn,
} from '../utils/gradingEngine';

interface MarksEntryViewProps {
  workspace: ClassWorkspace;
  results: StudentComputedResult[];
  sectionFilter: string;
  onSectionFilterChange: (sec: string) => void;
  onUpdateWorkspace: (updater: (prev: ClassWorkspace) => ClassWorkspace) => void;
  onOpenReport: (studentId: string) => void;
}

export const MarksEntryView: React.FC<MarksEntryViewProps> = ({
  workspace,
  results,
  sectionFilter,
  onSectionFilterChange,
  onUpdateWorkspace,
  onOpenReport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedSubjectId, setFocusedSubjectId] = useState<string>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newRoll, setNewRoll] = useState('');
  const [newName, setNewName] = useState('');
  const [newSection, setNewSection] = useState(workspace.sections[0] || 'ক');
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const bn = workspace.useBengaliDigits;
  const showSec = workspace.useSections;
  const mode = workspace.gradeDisplayMode;

  const resultMap = useMemo(() => {
    const map = new Map<string, StudentComputedResult>();
    results.forEach((r) => map.set(r.student.id, r));
    return map;
  }, [results]);

  const visibleStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return workspace.students
      .filter((s) =>
        !showSec || sectionFilter === 'ALL' ? true : s.section === sectionFilter,
      )
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) || String(s.roll).includes(q)
        );
      })
      .sort((a, b) => a.roll - b.roll);
  }, [workspace.students, sectionFilter, searchQuery, showSec]);

  const displayedSubjects = useMemo(() => {
    if (focusedSubjectId === 'ALL') return workspace.subjects;
    return workspace.subjects.filter((s) => s.id === focusedSubjectId);
  }, [workspace.subjects, focusedSubjectId]);

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) return;
    const nextRoll =
      newRoll.trim() !== ''
        ? Math.max(1, Number(newRoll))
        : (workspace.students.reduce((m, s) => Math.max(m, s.roll), 0) || 0) +
          1;

    const student: StudentRecord = {
      id: `stu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roll: nextRoll,
      name: trimmedName,
      section: newSection || workspace.sections[0] || 'ক',
      marks: {},
    };

    onUpdateWorkspace((prev) => ({
      ...prev,
      students: [...prev.students, student],
    }));
    setNewRoll(String(nextRoll + 1));
    setNewName('');
    setShowAddForm(false);
  };

  const handleDeleteStudent = (studentId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== studentId),
    }));
  };

  const handleUpdateStudentField = (
    studentId: string,
    field: 'roll' | 'name' | 'section',
    value: string,
  ) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.id !== studentId) return s;
        if (field === 'roll') {
          return {...s, roll: Math.max(1, Number(value) || 1)};
        }
        if (field === 'name') return {...s, name: value};
        return {...s, section: value};
      }),
    }));
  };

  const handleMarkChange = (
    studentId: string,
    subjectId: string,
    part: 'cq' | 'mcq' | 'practical',
    rawValue: string,
    maxAllowed: number,
  ) => {
    const parsed =
      rawValue === ''
        ? null
        : Math.min(maxAllowed, Math.max(0, Number(rawValue)));
    onUpdateWorkspace((prev) => ({
      ...prev,
      students: prev.students.map((s) => {
        if (s.id !== studentId) return s;
        const current = s.marks[subjectId] || {
          cq: null,
          mcq: null,
          practical: null,
        };
        return {
          ...s,
          marks: {
            ...s.marks,
            [subjectId]: {
              ...current,
              [part]: Number.isNaN(parsed) ? null : parsed,
            },
          },
        };
      }),
    }));
  };

  const handleSpreadsheetImport = async (file: File) => {
    try {
      const summary = await parseStudentsFromSpreadsheet(
        file,
        workspace.subjects,
        workspace.sections[0] || 'ক',
      );
      if (summary.students.length === 0) {
        setImportNotice(
          'ফাইলে কোনো বৈধ শিক্ষার্থী পাওয়া যায়নি। নমুনা টেমপ্লেট ব্যবহার করুন।',
        );
        return;
      }

      onUpdateWorkspace((prev) => {
        const importedSections = new Set(prev.sections);
        summary.students.forEach((st) => importedSections.add(st.section));
        return {
          ...prev,
          sections: Array.from(importedSections),
          students: [...prev.students, ...summary.students],
        };
      });
      setImportNotice(
        `${formatNumber(summary.students.length, bn)} জন শিক্ষার্থী এবং ${formatNumber(summary.matchedColumns, bn)}টি নম্বর কলাম সফলভাবে ইম্পোর্ট হয়েছে।`,
      );
    } catch {
      setImportNotice(
        'ফাইল পড়া যায়নি। অনুগ্রহ করে সঠিক CSV বা Excel (.xlsx) ফাইল দিন।',
      );
    }
  };

  const handleLoadSample = () => {
    const samples = generateSampleStudents(
      workspace.subjects,
      workspace.sections,
    );
    onUpdateWorkspace((prev) => ({
      ...prev,
      students: [...prev.students, ...samples],
    }));
    setImportNotice(
      `${formatNumber(samples.length, bn)} জন নমুনা শিক্ষার্থী যুক্ত হয়েছে।`,
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-5 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {showSec && (
              <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1">
                <button
                  type="button"
                  onClick={() => onSectionFilterChange('ALL')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    sectionFilter === 'ALL'
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                  }`}
                >
                  সকল শাখা
                </button>
                {workspace.sections.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onSectionFilterChange(sec)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      sectionFilter === sec
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                    }`}
                  >
                    শাখা {sec}
                  </button>
                ))}
              </div>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="রোল বা নাম খুঁজুন..."
                className="w-48 sm:w-56 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] pl-8 pr-3 py-2 text-xs text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadTemplateWorkbook(workspace, 'xlsx')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>নমুনা Excel</span>
            </button>

            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] cursor-pointer whitespace-nowrap">
              <Upload className="h-3.5 w-3.5" />
              <span>CSV / Excel ইম্পোর্ট</span>
              <input
                type="file"
                accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,*/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleSpreadsheetImport(file);
                  e.target.value = '';
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setNewSection(
                  sectionFilter !== 'ALL'
                    ? sectionFilter
                    : workspace.sections[0] || 'ক',
                );
                setShowAddForm((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>শিক্ষার্থী যোগ</span>
            </button>
          </div>
        </div>

        {/* Subject Focus Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setFocusedSubjectId('ALL')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              focusedSubjectId === 'ALL'
                ? 'bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)] border border-[var(--accent-soft-border)]'
                : 'bg-[var(--bg-inset)] text-[var(--text-muted)] border border-[var(--border-subtle)] hover:text-[var(--text-strong)]'
            }`}
          >
            সকল বিষয় (গ্রিড)
          </button>
          {workspace.subjects.map((subj) => (
            <button
              key={subj.id}
              type="button"
              onClick={() => setFocusedSubjectId(subj.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                focusedSubjectId === subj.id
                  ? 'bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)] border border-[var(--accent-soft-border)]'
                  : 'bg-[var(--bg-inset)] text-[var(--text-muted)] border border-[var(--border-subtle)] hover:text-[var(--text-strong)]'
              }`}
            >
              {subj.name}
            </button>
          ))}
        </div>

        {importNotice && (
          <div className="flex items-center justify-between rounded-lg border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-4 py-2.5 text-xs text-[var(--accent-soft-text)]">
            <span>{importNotice}</span>
            <button
              type="button"
              onClick={() => setImportNotice(null)}
              className="text-[var(--accent-text)] font-medium hover:underline cursor-pointer"
            >
              বন্ধ করুন
            </button>
          </div>
        )}

        {/* Add Student Inline Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddStudent}
            className="grid grid-cols-1 gap-3 sm:grid-cols-12 rounded-xl border border-[var(--accent-soft-border)] bg-[var(--bg-inset)] p-4"
          >
            <div className="sm:col-span-2">
              <label className="block text-xs text-[var(--text-muted)] mb-1">রোল নং</label>
              <input
                type="number"
                min={1}
                value={newRoll}
                onChange={(e) => setNewRoll(e.target.value)}
                placeholder="স্বয়ংক্রিয়"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-strong)] font-mono-num focus:border-[var(--accent-bg)] focus:outline-none"
              />
            </div>
            <div className={showSec ? 'sm:col-span-5' : 'sm:col-span-8'}>
              <label className="block text-xs text-[var(--text-muted)] mb-1">
                শিক্ষার্থীর নাম *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="যেমন: তানভীর আহমেদ"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-strong)] focus:border-[var(--accent-bg)] focus:outline-none"
              />
            </div>
            {showSec && (
              <div className="sm:col-span-3">
                <label className="block text-xs text-[var(--text-muted)] mb-1">শাখা</label>
                <select
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-strong)] focus:border-[var(--accent-bg)] focus:outline-none"
                >
                  {workspace.sections.map((sec) => (
                    <option key={sec} value={sec}>
                      শাখা {sec}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="sm:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--accent-bg)] py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>যুক্ত করুন</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Empty State or Marks Data Grid */}
      {visibleStudents.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-14 text-center shadow-sm">
          <h3 className="text-base font-semibold text-[var(--text-strong)]">
            {CLASS_LABELS[workspace.classId]}তে এখনো কোনো শিক্ষার্থী নেই
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
            উপরের <strong>শিক্ষার্থী যোগ</strong> বাটনে ক্লিক করে রোল ও নাম যুক্ত করুন, Excel/CSV ফাইল থেকে একসাথে ইম্পোর্ট করুন, অথবা তাৎক্ষণিক পরীক্ষার জন্য নমুনা ডেটা লোড করুন।
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>প্রথম শিক্ষার্থী যোগ করুন</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-medium text-[var(--accent-text)] hover:border-[var(--accent-bg)] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>নমুনা ডেটা লোড করুন</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)]">
                  <th
                    rowSpan={2}
                    className="sticky left-0 z-20 bg-[var(--bg-inset)] px-3 py-2.5 text-left font-medium border-r border-[var(--border-subtle)] min-w-[68px]"
                  >
                    রোল
                  </th>
                  <th
                    rowSpan={2}
                    className="sticky left-[68px] z-20 bg-[var(--bg-inset)] px-3 py-2.5 text-left font-medium border-r border-[var(--border-subtle)] min-w-[165px]"
                  >
                    শিক্ষার্থীর নাম
                  </th>
                  {showSec && (
                    <th
                      rowSpan={2}
                      className="px-2.5 py-2.5 text-center font-medium border-r border-[var(--border-subtle)]"
                    >
                      শাখা
                    </th>
                  )}
                  {displayedSubjects.map((subj) => {
                    const colSpan =
                      (subj.cqMax > 0 ? 1 : 0) +
                      (subj.mcqMax > 0 ? 1 : 0) +
                      (subj.practicalMax > 0 ? 1 : 0) +
                      1;
                    return (
                      <th
                        key={subj.id}
                        colSpan={colSpan}
                        className="border-r border-[var(--border-subtle)] px-2 py-2 text-center font-semibold text-[var(--accent-text)]"
                      >
                        <span className="truncate block">
                          {subj.name}{' '}
                          <span className="text-[11px] font-normal text-[var(--text-muted)]">
                            ({formatNumber(subj.fullMarks, bn)})
                          </span>
                        </span>
                      </th>
                    );
                  })}
                  <th
                    rowSpan={2}
                    className="px-3 py-2.5 text-right font-medium border-r border-[var(--border-subtle)]"
                  >
                    মোট
                  </th>
                  {mode !== 'none' && (
                    <th
                      rowSpan={2}
                      className="px-3 py-2.5 text-center font-medium border-r border-[var(--border-subtle)]"
                    >
                      {mode === 'none_all_merit' ? 'ফলাফল / মেধাক্রম' : 'GPA'}
                    </th>
                  )}
                  <th
                    rowSpan={2}
                    className="px-3 py-2.5 text-center font-medium"
                  >
                    অ্যাকশন
                  </th>
                </tr>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subhead)] text-[11px] text-[var(--text-muted)]">
                  {displayedSubjects.map((subj) => (
                    <React.Fragment key={subj.id}>
                      {subj.cqMax > 0 && (
                        <th className="px-1.5 py-1.5 text-center font-normal border-r border-[var(--border-grid)] min-w-[54px]">
                          CQ/{formatNumber(subj.cqMax, bn)}
                        </th>
                      )}
                      {subj.mcqMax > 0 && (
                        <th className="px-1.5 py-1.5 text-center font-normal border-r border-[var(--border-grid)] min-w-[54px]">
                          MCQ/{formatNumber(subj.mcqMax, bn)}
                        </th>
                      )}
                      {subj.practicalMax > 0 && (
                        <th className="px-1.5 py-1.5 text-center font-normal border-r border-[var(--border-grid)] min-w-[54px]">
                          Prac/{formatNumber(subj.practicalMax, bn)}
                        </th>
                      )}
                      <th className="px-2 py-1.5 text-center font-medium text-[var(--text-secondary)] border-r border-[var(--border-subtle)] min-w-[56px]">
                        {mode === 'all' ? 'মোট/গ্রেড' : 'মোট'}
                      </th>
                    </React.Fragment>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {visibleStudents.map((student) => {
                  const res = resultMap.get(student.id);
                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-[var(--bg-elevated)]/45 transition-colors"
                    >
                      <td className="sticky left-0 z-10 bg-[var(--bg-surface)] px-2 py-2 border-r border-[var(--border-subtle)]">
                        <input
                          type="number"
                          min={1}
                          value={student.roll}
                          onChange={(e) =>
                            handleUpdateStudentField(
                              student.id,
                              'roll',
                              e.target.value,
                            )
                          }
                          className="w-12 rounded border border-transparent bg-transparent px-1.5 py-1 text-xs font-mono-num font-semibold text-[var(--accent-text)] focus:border-[var(--accent-bg)] focus:bg-[var(--bg-inset)] focus:outline-none"
                        />
                      </td>
                      <td className="sticky left-[68px] z-10 bg-[var(--bg-surface)] px-2 py-2 border-r border-[var(--border-subtle)]">
                        <input
                          type="text"
                          value={student.name}
                          onChange={(e) =>
                            handleUpdateStudentField(
                              student.id,
                              'name',
                              e.target.value,
                            )
                          }
                          className="w-full min-w-[140px] rounded border border-transparent bg-transparent px-1.5 py-1 text-xs font-medium text-[var(--text-strong)] focus:border-[var(--accent-bg)] focus:bg-[var(--bg-inset)] focus:outline-none"
                        />
                      </td>
                      {showSec && (
                        <td className="px-2 py-2 text-center border-r border-[var(--border-subtle)]">
                          <select
                            value={student.section}
                            onChange={(e) =>
                              handleUpdateStudentField(
                                student.id,
                                'section',
                                e.target.value,
                              )
                            }
                            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-1 text-xs text-[var(--text-primary)] focus:border-[var(--accent-bg)] focus:outline-none"
                          >
                            {workspace.sections.map((sec) => (
                              <option key={sec} value={sec}>
                                {sec}
                              </option>
                            ))}
                          </select>
                        </td>
                      )}

                      {displayedSubjects.map((subj) => {
                        const mark = student.marks[subj.id];
                        const pEval = res?.paperMap[subj.id];
                        return (
                          <React.Fragment key={subj.id}>
                            {subj.cqMax > 0 && (
                              <td className="px-1 py-1.5 border-r border-[var(--border-grid)]">
                                <input
                                  type="number"
                                  min={0}
                                  max={subj.cqMax}
                                  value={mark?.cq ?? ''}
                                  placeholder="0"
                                  onChange={(e) =>
                                    handleMarkChange(
                                      student.id,
                                      subj.id,
                                      'cq',
                                      e.target.value,
                                      subj.cqMax,
                                    )
                                  }
                                  className={`w-12 rounded border px-1.5 py-1 text-center font-mono-num text-xs focus:border-[var(--accent-bg)] focus:outline-none ${
                                    pEval && !pEval.effectiveCqPassed
                                      ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold'
                                      : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-strong)]'
                                  }`}
                                />
                              </td>
                            )}
                            {subj.mcqMax > 0 && (
                              <td className="px-1 py-1.5 border-r border-[var(--border-grid)]">
                                <input
                                  type="number"
                                  min={0}
                                  max={subj.mcqMax}
                                  value={mark?.mcq ?? ''}
                                  placeholder="0"
                                  onChange={(e) =>
                                    handleMarkChange(
                                      student.id,
                                      subj.id,
                                      'mcq',
                                      e.target.value,
                                      subj.mcqMax,
                                    )
                                  }
                                  className={`w-12 rounded border px-1.5 py-1 text-center font-mono-num text-xs focus:border-[var(--accent-bg)] focus:outline-none ${
                                    pEval && !pEval.effectiveMcqPassed
                                      ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold'
                                      : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-strong)]'
                                  }`}
                                />
                              </td>
                            )}
                            {subj.practicalMax > 0 && (
                              <td className="px-1 py-1.5 border-r border-[var(--border-grid)]">
                                <input
                                  type="number"
                                  min={0}
                                  max={subj.practicalMax}
                                  value={mark?.practical ?? ''}
                                  placeholder="0"
                                  onChange={(e) =>
                                    handleMarkChange(
                                      student.id,
                                      subj.id,
                                      'practical',
                                      e.target.value,
                                      subj.practicalMax,
                                    )
                                  }
                                  className={`w-12 rounded border px-1.5 py-1 text-center font-mono-num text-xs focus:border-[var(--accent-bg)] focus:outline-none ${
                                    pEval && !pEval.effectivePracticalPassed
                                      ? 'border-rose-500/50 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-semibold'
                                      : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-strong)]'
                                  }`}
                                />
                              </td>
                            )}
                            <td className="px-2 py-1.5 text-center font-mono-num border-r border-[var(--border-subtle)]">
                              <span
                                className={`font-medium ${
                                  pEval && !pEval.effectivePassed
                                    ? 'text-rose-700 dark:text-rose-300 font-semibold'
                                    : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {formatNumber(pEval?.total ?? 0, bn)}
                              </span>
                              {mode === 'all' ? (
                                <span
                                  className={`ml-1 text-[11px] font-semibold ${
                                    pEval && !pEval.effectivePassed
                                      ? 'text-rose-700 dark:text-rose-300'
                                      : pEval?.grade === 'A+'
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-[var(--accent-text)]'
                                  }`}
                                >
                                  {pEval?.grade ?? 'F'}
                                </span>
                              ) : (
                                pEval &&
                                !pEval.effectivePassed && (
                                  <span className="ml-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                                    F
                                  </span>
                                )
                              )}
                            </td>
                          </React.Fragment>
                        );
                      })}

                      <td className="px-3 py-2 text-right font-mono-num font-semibold text-[var(--text-strong)] border-r border-[var(--border-subtle)]">
                        {formatNumber(res?.totalObtainedMarks ?? 0, bn)}
                      </td>
                      {mode !== 'none' && (
                        <td className="px-3 py-2 text-center font-mono-num border-r border-[var(--border-subtle)] whitespace-nowrap">
                          {mode === 'none_all_merit' ? (
                            <span
                              className={`font-semibold ${
                                res?.passed
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {res?.passed
                                ? 'উত্তীর্ণ'
                                : `F${Math.max(1, res?.failedUnitsCount ?? 1)}`}
                              {' · '}
                              <span className="text-amber-700 dark:text-amber-300">
                                {formatOrdinalBn(res?.meritPosition ?? null, bn)}
                              </span>
                            </span>
                          ) : (
                            <span
                              className={`font-semibold ${
                                res?.passed
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {formatNumber((res?.finalGpa ?? 0).toFixed(2), bn)}
                            </span>
                          )}
                        </td>
                      )}
                      <td className="px-3 py-2 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenReport(student.id)}
                            className="rounded-md bg-[var(--bg-elevated)] border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-text)] hover:border-[var(--accent-bg)] cursor-pointer whitespace-nowrap"
                          >
                            প্রগতিপত্র
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(student.id)}
                            className="rounded-md p-1 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                            aria-label={`${student.name} মুছুন`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
