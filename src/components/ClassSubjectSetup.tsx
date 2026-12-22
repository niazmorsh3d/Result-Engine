import React, {useState} from 'react';
import {
  Check,
  Download,
  Edit3,
  Link2,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  buildDefaultCombinedRules,
  getPresetSubjects,
  makeSeniorSubjects,
  type SeniorGroupPreset,
} from '../data/presets';
import type {
  ClassWorkspace,
  CombinedGroupPassRule,
  CombinedPassMode,
  GradeDisplayMode,
  SubjectConfig,
} from '../types/result';
import {CLASS_LABELS, GRADING_SCALE, formatNumber} from '../utils/gradingEngine';

interface ClassSubjectSetupProps {
  workspace: ClassWorkspace;
  onUpdateWorkspace: (updater: (prev: ClassWorkspace) => ClassWorkspace) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onOpenBackupModal?: () => void;
}

const emptySubjectForm = (): SubjectConfig => ({
  id: `subj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  code: '',
  name: '',
  fullMarks: 100,
  cqMax: 70,
  cqPass: 23,
  mcqMax: 30,
  mcqPass: 10,
  practicalMax: 0,
  practicalPass: 0,
  totalPass: 33,
  isOptional: false,
  combinedGroupId: '',
  combinedGroupName: '',
  combinedPassMode: 'combined',
});

export const ClassSubjectSetup: React.FC<ClassSubjectSetupProps> = ({
  workspace,
  onUpdateWorkspace,
  onExportBackup,
  onImportBackup,
  onOpenBackupModal,
}) => {
  const [newSection, setNewSection] = useState('');
  const [editingSubject, setEditingSubject] = useState<SubjectConfig | null>(
    null,
  );
  const [isNewSubject, setIsNewSubject] = useState(false);

  const bn = workspace.useBengaliDigits;

  const handleAddSection = () => {
    const trimmed = newSection.trim();
    if (!trimmed || workspace.sections.includes(trimmed)) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      sections: [...prev.sections, trimmed],
    }));
    setNewSection('');
  };

  const handleRemoveSection = (sec: string) => {
    if (workspace.sections.length <= 1) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s !== sec),
    }));
  };

  const handleResetPresets = (group?: SeniorGroupPreset) => {
    const subjects =
      (workspace.classId === '9' || workspace.classId === '10') && group
        ? makeSeniorSubjects(workspace.classId, group)
        : getPresetSubjects(workspace.classId);

    onUpdateWorkspace((prev) => ({
      ...prev,
      subjects,
      combinedRules: buildDefaultCombinedRules(subjects),
    }));
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject || !editingSubject.name.trim()) return;

    const computedFull =
      Number(editingSubject.cqMax || 0) +
      Number(editingSubject.mcqMax || 0) +
      Number(editingSubject.practicalMax || 0);

    const cleaned: SubjectConfig = {
      ...editingSubject,
      name: editingSubject.name.trim(),
      code: editingSubject.code.trim(),
      fullMarks:
        computedFull > 0 ? computedFull : Number(editingSubject.fullMarks || 100),
      cqMax: Math.max(0, Number(editingSubject.cqMax || 0)),
      cqPass: Math.max(0, Number(editingSubject.cqPass || 0)),
      mcqMax: Math.max(0, Number(editingSubject.mcqMax || 0)),
      mcqPass: Math.max(0, Number(editingSubject.mcqPass || 0)),
      practicalMax: Math.max(0, Number(editingSubject.practicalMax || 0)),
      practicalPass: Math.max(0, Number(editingSubject.practicalPass || 0)),
      totalPass: Math.max(0, Number(editingSubject.totalPass || 0)),
      combinedGroupId: editingSubject.combinedGroupId?.trim() || undefined,
      combinedGroupName: editingSubject.combinedGroupName?.trim() || undefined,
      combinedPassMode: editingSubject.combinedGroupId?.trim()
        ? editingSubject.combinedPassMode || 'combined'
        : undefined,
    };

    onUpdateWorkspace((prev) => {
      let nextSubjects: SubjectConfig[];
      if (isNewSubject) {
        nextSubjects = [...prev.subjects, cleaned];
      } else {
        nextSubjects = prev.subjects.map((s) =>
          s.id === cleaned.id ? cleaned : s,
        );
      }

      if (cleaned.combinedGroupId) {
        nextSubjects = nextSubjects.map((s) =>
          s.combinedGroupId === cleaned.combinedGroupId
            ? {
                ...s,
                combinedGroupName:
                  cleaned.combinedGroupName || s.combinedGroupName,
                combinedPassMode: cleaned.combinedPassMode,
              }
            : s,
        );
      }

      const defaultRules = buildDefaultCombinedRules(nextSubjects);
      return {
        ...prev,
        subjects: nextSubjects,
        combinedRules: {
          ...defaultRules,
          ...prev.combinedRules,
        },
      };
    });

    setEditingSubject(null);
    setIsNewSubject(false);
  };

  const handleDeleteSubject = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== id),
    }));
  };

  const handleToggleCombinedMode = (
    groupId: string,
    mode: CombinedPassMode,
  ) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) =>
        s.combinedGroupId === groupId ? {...s, combinedPassMode: mode} : s,
      ),
    }));
  };

  const handleUpdateCombinedRule = (
    groupId: string,
    field: keyof CombinedGroupPassRule,
    value: number,
  ) => {
    onUpdateWorkspace((prev) => {
      const defaults = buildDefaultCombinedRules(prev.subjects)[groupId] || {
        cqPass: 0,
        mcqPass: 0,
        practicalPass: 0,
        totalPass: 0,
      };
      const existing = prev.combinedRules?.[groupId] || defaults;
      return {
        ...prev,
        combinedRules: {
          ...prev.combinedRules,
          [groupId]: {
            ...existing,
            [field]: Math.max(0, value),
          },
        },
      };
    });
  };

  const handleToggleOptional = (id: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      subjects: prev.subjects.map((s) =>
        s.id === id ? {...s, isOptional: !s.isOptional} : s,
      ),
    }));
  };

  const handleGradeDisplayModeChange = (mode: GradeDisplayMode) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      gradeDisplayMode: mode,
      showGpaAndGrade: mode === 'all',
    }));
  };

  const combinedGroups = Array.from(
    new Map(
      workspace.subjects
        .filter((s) => s.combinedGroupId)
        .map((s) => {
          const gid = s.combinedGroupId as string;
          const members = workspace.subjects.filter(
            (x) => x.combinedGroupId === gid,
          );
          const sumCqMax = members.reduce((a, x) => a + x.cqMax, 0);
          const sumMcqMax = members.reduce((a, x) => a + x.mcqMax, 0);
          const sumPracMax = members.reduce((a, x) => a + x.practicalMax, 0);
          const sumFull = members.reduce((a, x) => a + x.fullMarks, 0);
          const defaultRule = {
            cqPass: members.reduce((a, x) => a + x.cqPass, 0),
            mcqPass: members.reduce((a, x) => a + x.mcqPass, 0),
            practicalPass: members.reduce((a, x) => a + x.practicalPass, 0),
            totalPass: members.reduce((a, x) => a + x.totalPass, 0),
          };
          return [
            gid,
            {
              id: gid,
              name: s.combinedGroupName || gid,
              mode: s.combinedPassMode || 'combined',
              count: members.length,
              sumCqMax,
              sumMcqMax,
              sumPracMax,
              sumFull,
              rule: workspace.combinedRules?.[gid] || defaultRule,
            },
          ];
        }),
    ).values(),
  ).filter((g) => g.count >= 2);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h2 className="text-lg font-semibold text-[var(--text-strong)]">
                {CLASS_LABELS[workspace.classId]} — প্রতিষ্ঠান ও পরীক্ষার তথ্য
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                প্রতিটি শ্রেণির জন্য আলাদা স্কুল, পরীক্ষা, শাখা ও বিষয় কনফিগারেশন অফলাইনে সংরক্ষিত থাকে
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenBackupModal && (
                <button
                  type="button"
                  onClick={onOpenBackupModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-3 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>ফোন ↔ পিসি রিজিউম</span>
                </button>
              )}
              <button
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>ব্যাকআপ সেভ</span>
              </button>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] cursor-pointer whitespace-nowrap">
                <Upload className="h-3.5 w-3.5" />
                <span>মার্জ / রিস্টোর</span>
                <input
                  type="file"
                  accept=".json,application/json,text/plain,*/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportBackup(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                বিদ্যালয়ের নাম
              </label>
              <input
                type="text"
                value={workspace.schoolName}
                onChange={(e) =>
                  onUpdateWorkspace((prev) => ({
                    ...prev,
                    schoolName: e.target.value,
                  }))
                }
                placeholder="যেমন: প্রগতি আদর্শ উচ্চ বিদ্যালয়"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                বিদ্যালয়ের ঠিকানা (ঐচ্ছিক)
              </label>
              <input
                type="text"
                value={workspace.schoolAddress}
                onChange={(e) =>
                  onUpdateWorkspace((prev) => ({
                    ...prev,
                    schoolAddress: e.target.value,
                  }))
                }
                placeholder="যেমন: মিরপুর, ঢাকা-১২১৬"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  স্থাপিত সাল (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={workspace.schoolEstablished ?? ''}
                  onChange={(e) =>
                    onUpdateWorkspace((prev) => ({
                      ...prev,
                      schoolEstablished: e.target.value,
                    }))
                  }
                  placeholder="যেমন: ১৯৯৮"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  EIIN নম্বর (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={workspace.schoolEiin ?? ''}
                  onChange={(e) =>
                    onUpdateWorkspace((prev) => ({
                      ...prev,
                      schoolEiin: e.target.value,
                    }))
                  }
                  placeholder="যেমন: 108245"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none font-mono-num"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  ফোন নম্বর (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={workspace.schoolPhone ?? ''}
                  onChange={(e) =>
                    onUpdateWorkspace((prev) => ({
                      ...prev,
                      schoolPhone: e.target.value,
                    }))
                  }
                  placeholder="যেমন: 01700-000000"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none font-mono-num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                পরীক্ষার নাম
              </label>
              <input
                type="text"
                value={workspace.examName}
                onChange={(e) =>
                  onUpdateWorkspace((prev) => ({
                    ...prev,
                    examName: e.target.value,
                  }))
                }
                placeholder="যেমন: বার্ষিক পরীক্ষা ২০২৬"
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  শিক্ষাবর্ষ
                </label>
                <input
                  type="text"
                  value={workspace.academicYear}
                  onChange={(e) =>
                    onUpdateWorkspace((prev) => ({
                      ...prev,
                      academicYear: e.target.value,
                    }))
                  }
                  placeholder="২০২৬"
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  রিপোর্টে সংখ্যা ধরন
                </label>
                <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        useBengaliDigits: false,
                      }))
                    }
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      !workspace.useBengaliDigits
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                    }`}
                  >
                    0-9
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        useBengaliDigits: true,
                      }))
                    }
                    className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      workspace.useBengaliDigits
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                    }`}
                  >
                    ০-৯
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Display Options: Section Toggle & 3-Way Grade Display */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-[var(--border-subtle)] pt-4">
            <label className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-[var(--text-strong)]">
                  শাখা (Section) ব্যবহার করুন
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">
                  বন্ধ করলে শাখা কলাম ও ফিল্টার লুকানো থাকবে
                </div>
              </div>
              <input
                type="checkbox"
                checked={workspace.useSections}
                onChange={(e) =>
                  onUpdateWorkspace((prev) => ({
                    ...prev,
                    useSections: e.target.checked,
                  }))
                }
                className="h-4 w-4 rounded border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--accent-bg)] focus:ring-[var(--accent-bg)]"
              />
            </label>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2">
              <div className="text-xs font-medium text-[var(--text-strong)] mb-1.5">
                রিপোর্টে গ্রেড ও GPA প্রদর্শন
              </div>
              <div className="flex flex-wrap gap-1 rounded-md bg-[var(--bg-surface)] p-1 border border-[var(--border-subtle)]">
                {[
                  {id: 'all' as GradeDisplayMode, label: 'সব গ্রেড'},
                  {
                    id: 'none_all_merit' as GradeDisplayMode,
                    label: 'গ্রেড ছাড়া (সবার মেধাক্রম)',
                  },
                  {id: 'none' as GradeDisplayMode, label: 'গ্রেড ছাড়া'},
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleGradeDisplayModeChange(opt.id)}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      workspace.gradeDisplayMode === opt.id
                        ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {workspace.useSections && (
            <div className="mt-4 border-t border-[var(--border-subtle)] pt-4">
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                শাখা সমূহ (Sections)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {workspace.sections.map((sec) => (
                  <div
                    key={sec}
                    className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-strong)]"
                  >
                    <span>শাখা: {sec}</span>
                    {workspace.sections.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveSection(sec)}
                        className="text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        aria-label={`${sec} শাখা বাদ দিন`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSection();
                      }
                    }}
                    placeholder="নতুন শাখা (যেমন: গ)"
                    className="w-36 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1.5 text-xs text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddSection}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-soft-bg)] border border-[var(--accent-soft-border)] px-3 py-1.5 text-xs font-medium text-[var(--accent-soft-text)] hover:opacity-90 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>যোগ</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Grading Scale Reference */}
        <aside className="lg:col-span-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col justify-between shadow-sm">
          <div>
            <h3 className="text-base font-semibold text-[var(--text-strong)]">
              গ্রেডিং স্কেল ও নিয়মাবলি
            </h3>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              সর্বোচ্চ GPA 5.00 · আবশ্যিক অংশে ফেল করলে মোট GPA 0.00
            </p>
            <div className="mt-3 overflow-hidden rounded-lg border border-[var(--border-subtle)]">
              <table className="w-full text-xs">
                <thead className="bg-[var(--bg-elevated)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">নম্বর (%)</th>
                    <th className="px-3 py-2 text-center font-medium">গ্রেড</th>
                    <th className="px-3 py-2 text-right font-medium">পয়েন্ট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                  {GRADING_SCALE.map((row) => (
                    <tr key={row.grade} className="hover:bg-[var(--bg-elevated)]/50">
                      <td className="px-3 py-1.5 text-[var(--text-secondary)]">{row.range}</td>
                      <td
                        className={`px-3 py-1.5 text-center font-semibold ${
                          row.grade === 'F'
                            ? 'text-rose-600 dark:text-rose-400'
                            : row.grade === 'A+'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-[var(--accent-text)]'
                        }`}
                      >
                        {row.grade}
                      </td>
                      <td className="px-3 py-1.5 text-right text-[var(--text-strong)]">
                        {formatNumber(row.gp.toFixed(2), bn)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
            ৪র্থ (ঐচ্ছিক) বিষয়ের পয়েন্ট থেকে{' '}
            <span className="text-[var(--accent-text)] font-mono-num font-semibold">2.00</span> বাদ দিয়ে
            অতিরিক্ত পয়েন্ট মূল বিষয়ে যোগ হয়। ঐচ্ছিক বিষয়ে ফেল করলেও সার্বিক ফলাফল ফেল হয় না।
          </p>
        </aside>
      </div>

      {/* Combined Subjects Rule Strip with Part-Wise Combined Thresholds */}
      {combinedGroups.length > 0 && (
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-strong)]">
            <Link2 className="h-4 w-4 text-[var(--accent-text)]" />
            <span>যৌথ বিষয়ের পাস-ফেল নিয়ম (১ম ও ২য় পত্র)</span>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            যৌথ বিষয়ে ১ম ও ২য় পত্রের CQ যোগফলে আলাদা পাস নম্বর এবং MCQ যোগফলে আলাদা পাস নম্বর নির্ধারণ করতে পারেন
          </p>
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            {combinedGroups.map((g) => (
              <div
                key={g.id}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-strong)]">
                      {g.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {g.mode === 'combined'
                        ? '১ম ও ২য় পত্রের অংশগুলো যোগ করে নিচের পাস নম্বর যাচাই হবে'
                        : 'প্রতিটি পত্রে আলাদা আলাদা পাস নম্বর পেতে হবে'}
                    </div>
                  </div>
                  <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleCombinedMode(g.id, 'combined')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        g.mode === 'combined'
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                      }`}
                    >
                      একসাথে পাস
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCombinedMode(g.id, 'separate')}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        g.mode === 'separate'
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                      }`}
                    >
                      আলাদা পাস
                    </button>
                  </div>
                </div>

                {g.mode === 'combined' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-t border-[var(--border-subtle)] pt-3">
                    {g.sumCqMax > 0 && (
                      <div>
                        <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                          যৌথ CQ পাস (/{formatNumber(g.sumCqMax, bn)})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={g.sumCqMax}
                          value={g.rule.cqPass}
                          onChange={(e) =>
                            handleUpdateCombinedRule(
                              g.id,
                              'cqPass',
                              Number(e.target.value),
                            )
                          }
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-num text-[var(--accent-text)] focus:border-[var(--accent-bg)] focus:outline-none"
                        />
                      </div>
                    )}
                    {g.sumMcqMax > 0 && (
                      <div>
                        <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                          যৌথ MCQ পাস (/{formatNumber(g.sumMcqMax, bn)})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={g.sumMcqMax}
                          value={g.rule.mcqPass}
                          onChange={(e) =>
                            handleUpdateCombinedRule(
                              g.id,
                              'mcqPass',
                              Number(e.target.value),
                            )
                          }
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-num text-[var(--accent-text)] focus:border-[var(--accent-bg)] focus:outline-none"
                        />
                      </div>
                    )}
                    {g.sumPracMax > 0 && (
                      <div>
                        <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                          যৌথ Prac পাস (/{formatNumber(g.sumPracMax, bn)})
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={g.sumPracMax}
                          value={g.rule.practicalPass}
                          onChange={(e) =>
                            handleUpdateCombinedRule(
                              g.id,
                              'practicalPass',
                              Number(e.target.value),
                            )
                          }
                          className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-num text-[var(--accent-text)] focus:border-[var(--accent-bg)] focus:outline-none"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                        যৌথ মোট পাস (/{formatNumber(g.sumFull, bn)})
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={g.sumFull}
                        value={g.rule.totalPass}
                        onChange={(e) =>
                          handleUpdateCombinedRule(
                            g.id,
                            'totalPass',
                            Number(e.target.value),
                          )
                        }
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-mono-num text-[var(--accent-text)] focus:border-[var(--accent-bg)] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Subject List Table */}
      <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-strong)]">
              বিষয় তালিকা ও নম্বর বিভাজন ({formatNumber(workspace.subjects.length, bn)}টি বিষয়)
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              সৃজনশীল (CQ), বহুনির্বাচনি (MCQ) ও ব্যবহারিক অংশের পূর্ণমান ও আলাদা পাস নম্বর নির্ধারণ করুন
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(workspace.classId === '9' || workspace.classId === '10') && (
              <>
                <button
                  type="button"
                  onClick={() => handleResetPresets('science')}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] cursor-pointer whitespace-nowrap"
                >
                  প্রিসেট: বিজ্ঞান
                </button>
                <button
                  type="button"
                  onClick={() => handleResetPresets('humanities')}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] cursor-pointer whitespace-nowrap"
                >
                  প্রিসেট: মানবিক
                </button>
                <button
                  type="button"
                  onClick={() => handleResetPresets('business')}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] cursor-pointer whitespace-nowrap"
                >
                  প্রিসেট: ব্যবসায়
                </button>
              </>
            )}
            {(workspace.classId === '6' ||
              workspace.classId === '7' ||
              workspace.classId === '8') && (
              <button
                type="button"
                onClick={() => handleResetPresets()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>প্রিসেট রিসেট</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsNewSubject(true);
                setEditingSubject(emptySubjectForm());
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>নতুন বিষয় যোগ</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)]">
              <tr>
                <th className="px-4 py-3 font-medium">কোড</th>
                <th className="px-4 py-3 font-medium">বিষয়ের নাম</th>
                <th className="px-3 py-3 text-right font-medium">পূর্ণমান</th>
                <th className="px-3 py-3 text-right font-medium">CQ (পাস)</th>
                <th className="px-3 py-3 text-right font-medium">MCQ (পাস)</th>
                <th className="px-3 py-3 text-right font-medium">ব্যবহারিক (পাস)</th>
                <th className="px-3 py-3 text-right font-medium">মোট পাস</th>
                <th className="px-4 py-3 font-medium">যৌথ গ্রুপ</th>
                <th className="px-4 py-3 text-center font-medium">ধরন</th>
                <th className="px-4 py-3 text-right font-medium">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {workspace.subjects.map((subj) => (
                <tr
                  key={subj.id}
                  className="hover:bg-[var(--bg-elevated)]/60 transition-colors"
                >
                  <td className="px-4 py-3 font-mono-num text-[var(--text-muted)]">
                    {subj.code || '—'}
                  </td>
                  <td className="px-4 py-3 font-medium text-[var(--text-strong)]">
                    {subj.name}
                  </td>
                  <td className="px-3 py-3 text-right font-mono-num font-semibold text-[var(--accent-text)]">
                    {formatNumber(subj.fullMarks, bn)}
                  </td>
                  <td className="px-3 py-3 text-right font-mono-num text-[var(--text-secondary)]">
                    {subj.cqMax > 0
                      ? `${formatNumber(subj.cqMax, bn)} (${formatNumber(subj.cqPass, bn)})`
                      : '—'}
                  </td>
                  <td className="px-3 py-3 text-right font-mono-num text-[var(--text-secondary)]">
                    {subj.mcqMax > 0
                      ? `${formatNumber(subj.mcqMax, bn)} (${formatNumber(subj.mcqPass, bn)})`
                      : '—'}
                  </td>
                  <td className="px-3 py-3 text-right font-mono-num text-[var(--text-secondary)]">
                    {subj.practicalMax > 0
                      ? `${formatNumber(subj.practicalMax, bn)} (${formatNumber(subj.practicalPass, bn)})`
                      : '—'}
                  </td>
                  <td className="px-3 py-3 text-right font-mono-num text-[var(--text-strong)]">
                    {formatNumber(subj.totalPass, bn)}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-secondary)]">
                    {subj.combinedGroupId ? (
                      <span>
                        {subj.combinedGroupName || subj.combinedGroupId} ·{' '}
                        <span className="text-[var(--accent-text)] font-medium">
                          {subj.combinedPassMode === 'separate'
                            ? 'আলাদা'
                            : 'একসাথে'}
                        </span>
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">একক</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleOptional(subj.id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        subj.isOptional
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/40'
                          : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-strong)] hover:border-[var(--accent-bg)]'
                      }`}
                    >
                      {subj.isOptional ? 'ঐচ্ছিক (৪র্থ)' : 'আবশ্যিক'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewSubject(false);
                          setEditingSubject({...subj});
                        }}
                        className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--accent-text)] cursor-pointer"
                        aria-label={`${subj.name} সম্পাদনা`}
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSubject(subj.id)}
                        className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        aria-label={`${subj.name} মুছুন`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Edit / Add Subject Modal */}
      {editingSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
              <h3 className="text-lg font-semibold text-[var(--text-strong)]">
                {isNewSubject ? 'নতুন বিষয় যুক্ত করুন' : 'বিষয় ও পাস নম্বর সম্পাদনা'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingSubject(null)}
                className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-strong)] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSubject} className="mt-5 space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    বিষয়ের নাম *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingSubject.name}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        name: e.target.value,
                      })
                    }
                    placeholder="যেমন: পদার্থবিজ্ঞান"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-strong)] focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    বিষয় কোড
                  </label>
                  <input
                    type="text"
                    value={editingSubject.code}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        code: e.target.value,
                      })
                    }
                    placeholder="১৩৬"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2.5 text-sm text-[var(--text-strong)] font-mono-num focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[var(--text-muted)]">দ্রুত ফরম্যাট:</span>
                {[
                  {
                    label: '১০০ (৭০+৩০)',
                    cq: 70,
                    cqP: 23,
                    mcq: 30,
                    mcqP: 10,
                    pr: 0,
                    prP: 0,
                    totP: 33,
                  },
                  {
                    label: '১০০ (৫০+২৫+২৫)',
                    cq: 50,
                    cqP: 17,
                    mcq: 25,
                    mcqP: 8,
                    pr: 25,
                    prP: 8,
                    totP: 33,
                  },
                  {
                    label: '১০০ (লিখিত)',
                    cq: 100,
                    cqP: 33,
                    mcq: 0,
                    mcqP: 0,
                    pr: 0,
                    prP: 0,
                    totP: 33,
                  },
                  {
                    label: '৫০ (২৫+১৫+১০)',
                    cq: 25,
                    cqP: 8,
                    mcq: 15,
                    mcqP: 5,
                    pr: 10,
                    prP: 4,
                    totP: 17,
                  },
                  {
                    label: '৫০ (লিখিত)',
                    cq: 50,
                    cqP: 17,
                    mcq: 0,
                    mcqP: 0,
                    pr: 0,
                    prP: 0,
                    totP: 17,
                  },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() =>
                      setEditingSubject({
                        ...editingSubject,
                        cqMax: preset.cq,
                        cqPass: preset.cqP,
                        mcqMax: preset.mcq,
                        mcqPass: preset.mcqP,
                        practicalMax: preset.pr,
                        practicalPass: preset.prP,
                        totalPass: preset.totP,
                        fullMarks: preset.cq + preset.mcq + preset.pr,
                      })
                    }
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--accent-bg)] hover:text-[var(--accent-text)] cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    CQ পূর্ণমান
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingSubject.cqMax}
                    onChange={(e) => {
                      const cqMax = Math.max(0, Number(e.target.value));
                      setEditingSubject({
                        ...editingSubject,
                        cqMax,
                        fullMarks:
                          cqMax +
                          editingSubject.mcqMax +
                          editingSubject.practicalMax,
                      });
                    }}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-strong)] font-mono-num focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                  <label className="block text-xs text-[var(--text-muted)] mt-2 mb-1">
                    CQ পাস
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={editingSubject.cqMax}
                    value={editingSubject.cqPass}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        cqPass: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--accent-text)] font-mono-num focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    MCQ পূর্ণমান
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingSubject.mcqMax}
                    onChange={(e) => {
                      const mcqMax = Math.max(0, Number(e.target.value));
                      setEditingSubject({
                        ...editingSubject,
                        mcqMax,
                        fullMarks:
                          editingSubject.cqMax +
                          mcqMax +
                          editingSubject.practicalMax,
                      });
                    }}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-strong)] font-mono-num focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                  <label className="block text-xs text-[var(--text-muted)] mt-2 mb-1">
                    MCQ পাস
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={editingSubject.mcqMax}
                    value={editingSubject.mcqPass}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        mcqPass: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--accent-text)] font-mono-num focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    ব্যবহারিক পূর্ণমান
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingSubject.practicalMax}
                    onChange={(e) => {
                      const practicalMax = Math.max(0, Number(e.target.value));
                      setEditingSubject({
                        ...editingSubject,
                        practicalMax,
                        fullMarks:
                          editingSubject.cqMax +
                          editingSubject.mcqMax +
                          practicalMax,
                      });
                    }}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-strong)] font-mono-num focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                  <label className="block text-xs text-[var(--text-muted)] mt-2 mb-1">
                    ব্যবহারিক পাস
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={editingSubject.practicalMax}
                    value={editingSubject.practicalPass}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        practicalPass: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--accent-text)] font-mono-num focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    মোট পূর্ণমান
                  </label>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-sm font-semibold text-[var(--text-strong)] font-mono-num">
                    {editingSubject.cqMax +
                      editingSubject.mcqMax +
                      editingSubject.practicalMax}
                  </div>
                  <label className="block text-xs text-[var(--text-muted)] mt-2 mb-1">
                    মোট পাস নম্বর
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingSubject.totalPass}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        totalPass: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--accent-text)] font-mono-num focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    যৌথ বিষয় গ্রুপ আইডি (যেমন: bangla বা english)
                  </label>
                  <input
                    type="text"
                    value={editingSubject.combinedGroupId || ''}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        combinedGroupId: e.target.value,
                      })
                    }
                    placeholder="একক বিষয় হলে খালি রাখুন"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2 text-sm text-[var(--text-strong)] focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                    যৌথ বিষয়ের প্রদর্শিত নাম
                  </label>
                  <input
                    type="text"
                    value={editingSubject.combinedGroupName || ''}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        combinedGroupName: e.target.value,
                      })
                    }
                    placeholder="যেমন: বাংলা (১ম ও ২য় পত্র)"
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3.5 py-2 text-sm text-[var(--text-strong)] focus:border-[var(--accent-bg)] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-4">
                <label className="inline-flex items-center gap-2.5 text-sm text-[var(--text-strong)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingSubject.isOptional}
                    onChange={(e) =>
                      setEditingSubject({
                        ...editingSubject,
                        isOptional: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--accent-bg)] focus:ring-[var(--accent-bg)]"
                  />
                  <span>এটি ৪র্থ / ঐচ্ছিক বিষয় হিসেবে গণ্য হবে</span>
                </label>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingSubject(null)}
                    className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-5 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                    <span>সংরক্ষণ করুন</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
