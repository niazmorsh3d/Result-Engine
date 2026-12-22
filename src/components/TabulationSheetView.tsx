import React, {useMemo, useState} from 'react';
import {
  ArrowUpDown,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
} from 'lucide-react';
import type {
  ClassWorkspace,
  GradeDisplayMode,
  StudentComputedResult,
} from '../types/result';
import {exportTabulationDocx} from '../utils/docxExport';
import {exportTabulationExcelOrCsv} from '../utils/excelCsv';
import {
  CLASS_LABELS,
  formatNumber,
  formatOrdinalBn,
} from '../utils/gradingEngine';
import {printDocument, savePdfDocument} from '../utils/printHelper';
import {buildTabulationBlocks} from '../utils/tabulationColumns';

interface TabulationSheetViewProps {
  workspace: ClassWorkspace;
  results: StudentComputedResult[];
  sectionFilter: string;
  onSectionFilterChange: (sec: string) => void;
  onUpdateWorkspace: (updater: (prev: ClassWorkspace) => ClassWorkspace) => void;
  onOpenReport: (studentId: string) => void;
}

export const TabulationSheetView: React.FC<TabulationSheetViewProps> = ({
  workspace,
  results,
  sectionFilter,
  onSectionFilterChange,
  onUpdateWorkspace,
  onOpenReport,
}) => {
  const [sortBy, setSortBy] = useState<'roll' | 'merit'>('roll');
  const [searchQuery, setSearchQuery] = useState('');

  const bn = workspace.useBengaliDigits;
  const mode = workspace.gradeDisplayMode;
  const showAllGrades = mode === 'all';
  const showSec = workspace.useSections;

  const blocks = useMemo(
    () => buildTabulationBlocks(workspace.subjects),
    [workspace.subjects],
  );

  const handleGradeDisplayModeChange = (nextMode: GradeDisplayMode) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      gradeDisplayMode: nextMode,
      showGpaAndGrade: nextMode === 'all',
    }));
  };

  const stats = useMemo(() => {
    const total = results.length;
    const passed = results.filter((r) => r.passed).length;
    const failed = total - passed;
    const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;
    const aPlus = results.filter((r) => r.finalGrade === 'A+').length;
    const topResult = results
      .filter((r) => r.passed)
      .sort((a, b) =>
        showAllGrades && b.finalGpa !== a.finalGpa
          ? b.finalGpa - a.finalGpa
          : b.totalObtainedMarks - a.totalObtainedMarks,
      )[0];
    return {total, passed, failed, passRate, aPlus, topResult};
  }, [results, showAllGrades]);

  const sortedResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = results.filter((r) => {
      if (!q) return true;
      return (
        r.student.name.toLowerCase().includes(q) ||
        String(r.student.roll).includes(q)
      );
    });

    if (sortBy === 'merit') {
      return [...filtered].sort((a, b) => {
        const posA = a.meritPosition ?? Number.MAX_SAFE_INTEGER;
        const posB = b.meritPosition ?? Number.MAX_SAFE_INTEGER;
        if (posA !== posB) return posA - posB;
        if (a.passed !== b.passed) return a.passed ? -1 : 1;
        if (
          !a.passed &&
          !b.passed &&
          a.failedUnitsCount !== b.failedUnitsCount
        ) {
          return a.failedUnitsCount - b.failedUnitsCount;
        }
        if (showAllGrades && b.finalGpa !== a.finalGpa) {
          return b.finalGpa - a.finalGpa;
        }
        if (b.totalObtainedMarks !== a.totalObtainedMarks) {
          return b.totalObtainedMarks - a.totalObtainedMarks;
        }
        return a.student.roll - b.student.roll;
      });
    }
    return [...filtered].sort((a, b) => a.student.roll - b.student.roll);
  }, [results, sortBy, searchQuery, showAllGrades]);

  const handleSavePdfTabulation = () => {
    savePdfDocument(`Tabulation_Class_${workspace.classId}`, true);
  };

  const handlePrintTabulation = () => {
    printDocument(`Tabulation_Class_${workspace.classId}`, true);
  };

  return (
    <div className="space-y-6">
      <style>{`@media print { @page { size: A4 landscape; margin: 6mm; } }`}</style>

      {/* Screen-only Summary & Controls */}
      <div className="no-print space-y-5">
        {/* 4-column Summary KPI Row */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm">
            <div className="text-xs text-[var(--text-muted)]">মোট পরীক্ষার্থী</div>
            <div className="mt-1 text-2xl font-bold text-[var(--text-strong)] font-mono-num">
              {formatNumber(stats.total, bn)}
            </div>
            <div className="mt-1 text-xs text-[var(--text-muted)]">
              {!showSec || sectionFilter === 'ALL'
                ? 'সকল পরীক্ষার্থী'
                : `শাখা ${sectionFilter}`}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm">
            <div className="text-xs text-[var(--text-muted)]">উত্তীর্ণ ও পাসের হার</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 font-mono-num">
                {formatNumber(stats.passed, bn)}
              </span>
              <span className="text-sm font-semibold text-[var(--accent-text)] font-mono-num">
                ({formatNumber(stats.passRate, bn)}%)
              </span>
            </div>
            <div className="mt-1 text-xs text-[var(--text-muted)]">
              অকৃতকার্য: {formatNumber(stats.failed, bn)} জন
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm">
            <div className="text-xs text-[var(--text-muted)]">
              {showAllGrades ? 'সর্বোচ্চ GPA (A+)' : 'সর্বোচ্চ মোট নম্বর'}
            </div>
            <div className="mt-1 text-2xl font-bold text-[var(--accent-text)] font-mono-num">
              {showAllGrades
                ? `${formatNumber(stats.aPlus, bn)} জন`
                : formatNumber(
                    stats.topResult ? stats.topResult.totalObtainedMarks : 0,
                    bn,
                  )}
            </div>
            <div className="mt-1 text-xs text-[var(--text-muted)]">
              {showAllGrades
                ? `সর্বোচ্চ: GPA ${formatNumber(
                    stats.topResult
                      ? stats.topResult.finalGpa.toFixed(2)
                      : '0.00',
                    bn,
                  )}`
                : stats.topResult
                  ? `রোল ${formatNumber(stats.topResult.student.roll, bn)}`
                  : '—'}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm">
            <div className="text-xs text-[var(--text-muted)]">মেধাতালিকায় ১ম স্থান</div>
            <div className="mt-1 truncate text-base font-semibold text-[var(--text-strong)]">
              {stats.topResult ? stats.topResult.student.name : '—'}
            </div>
            <div className="mt-1 text-xs text-[var(--text-muted)] font-mono-num">
              {stats.topResult
                ? `রোল ${formatNumber(stats.topResult.student.roll, bn)} · মোট ${formatNumber(stats.topResult.totalObtainedMarks, bn)}`
                : 'ফলাফল পাওয়া যায়নি'}
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            {showSec && (
              <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1">
                <button
                  type="button"
                  onClick={() => onSectionFilterChange('ALL')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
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
                    className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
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

            <button
              type="button"
              onClick={() =>
                setSortBy((prev) => (prev === 'roll' ? 'merit' : 'roll'))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] cursor-pointer whitespace-nowrap"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>ক্রম: {sortBy === 'roll' ? 'রোল নং' : 'মেধাক্রম'}</span>
            </button>

            <div
              role="group"
              aria-label="গ্রেড প্রদর্শন ধরন"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-1"
            >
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
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    mode === opt.id
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-strong)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="নাম বা রোল..."
                className="w-40 sm:w-44 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] pl-8 pr-3 py-2 text-xs text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportTabulationExcelOrCsv(workspace, sortedResults, 'csv')
              }
              disabled={sortedResults.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={() =>
                exportTabulationExcelOrCsv(workspace, sortedResults, 'xlsx')
              }
              disabled={sortedResults.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Excel</span>
            </button>

            <button
              type="button"
              onClick={() =>
                exportTabulationDocx(workspace, sortedResults, sectionFilter)
              }
              disabled={sortedResults.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-3 py-2 text-xs font-medium text-[var(--accent-soft-text)] hover:opacity-90 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Word (.docx)</span>
            </button>

            <button
              type="button"
              onClick={handleSavePdfTabulation}
              disabled={sortedResults.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>PDF সেভ</span>
            </button>

            <button
              type="button"
              onClick={handlePrintTabulation}
              disabled={sortedResults.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>প্রিন্ট</span>
            </button>
          </div>
        </div>

        {/* Interactive Dual-Theme Tabulation Grid */}
        {sortedResults.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center text-sm text-[var(--text-muted)] shadow-sm">
            ট্যাবুলেশন শিট দেখার জন্য প্রথমে <strong>নম্বর ইনপুট</strong> ট্যাব থেকে শিক্ষার্থী ও নম্বর যুক্ত করুন।
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] text-[var(--text-secondary)]">
                    <th
                      rowSpan={2}
                      className="sticky left-0 z-20 bg-[var(--bg-inset)] px-3 py-2.5 text-left font-medium border-r border-[var(--border-subtle)] min-w-[58px]"
                    >
                      রোল
                    </th>
                    <th
                      rowSpan={2}
                      className="sticky left-[58px] z-20 bg-[var(--bg-inset)] px-3 py-2.5 text-left font-medium border-r border-[var(--border-subtle)] min-w-[155px]"
                    >
                      {showSec ? 'নাম ও শাখা' : 'শিক্ষার্থীর নাম'}
                    </th>

                    {blocks.map((block) => {
                      const subj = block.subject;
                      const subjSpan = block.showPaperTotalCol
                        ? (subj.cqMax > 0 ? 1 : 0) +
                          (subj.mcqMax > 0 ? 1 : 0) +
                          (subj.practicalMax > 0 ? 1 : 0) +
                          1 +
                          (showAllGrades && !subj.combinedGroupId ? 1 : 0)
                        : 1 + (showAllGrades && !subj.combinedGroupId ? 1 : 0);

                      return (
                        <React.Fragment key={subj.id}>
                          <th
                            colSpan={subjSpan}
                            className="border-r border-[var(--border-subtle)] px-2 py-2 text-center font-semibold text-[var(--text-strong)]"
                          >
                            <div className="whitespace-nowrap">
                              {subj.name}{' '}
                              <span className="text-[10px] font-normal text-[var(--text-muted)] font-mono-num">
                                ({formatNumber(subj.fullMarks, bn)})
                                {subj.isOptional ? ' · ৪র্থ' : ''}
                              </span>
                            </div>
                          </th>
                          {block.trailingCombinedGroup && (
                            <th
                              colSpan={showAllGrades ? 2 : 1}
                              className="border-r border-[var(--border-subtle)] bg-[var(--bg-combined)] px-2 py-2 text-center font-semibold text-[var(--accent-soft-text)]"
                            >
                              <div className="whitespace-nowrap">
                                {block.trailingCombinedGroup.groupName}{' '}
                                <span className="text-[10px] font-normal text-[var(--accent-text)] font-mono-num">
                                  ({formatNumber(block.trailingCombinedGroup.fullMarks, bn)})
                                </span>
                              </div>
                            </th>
                          )}
                        </React.Fragment>
                      );
                    })}

                    <th
                      rowSpan={2}
                      className="px-3 py-2.5 text-right font-semibold text-[var(--accent-text)] border-r border-[var(--border-subtle)]"
                    >
                      মোট
                    </th>
                    {showAllGrades && (
                      <>
                        <th
                          rowSpan={2}
                          className="px-3 py-2.5 text-center font-semibold text-[var(--accent-text)] border-r border-[var(--border-subtle)]"
                        >
                          GPA
                        </th>
                        <th
                          rowSpan={2}
                          className="px-3 py-2.5 text-center font-medium border-r border-[var(--border-subtle)]"
                        >
                          গ্রেড
                        </th>
                      </>
                    )}
                    <th
                      rowSpan={2}
                      className="px-3 py-2.5 text-center font-medium border-r border-[var(--border-subtle)]"
                    >
                      ফলাফল
                    </th>
                    <th
                      rowSpan={2}
                      className="px-3 py-2.5 text-center font-medium border-r border-[var(--border-subtle)]"
                    >
                      মেধাক্রম
                    </th>
                    <th
                      rowSpan={2}
                      className="px-3 py-2.5 text-center font-medium"
                    >
                      রিপোর্ট
                    </th>
                  </tr>

                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subhead)] text-[11px] text-[var(--text-muted)]">
                    {blocks.map((block) => {
                      const subj = block.subject;
                      return (
                        <React.Fragment key={subj.id}>
                          {block.showPaperTotalCol ? (
                            <>
                              {subj.cqMax > 0 && (
                                <th className="px-2 py-1.5 text-center font-normal border-r border-[var(--border-grid)]">
                                  CQ
                                </th>
                              )}
                              {subj.mcqMax > 0 && (
                                <th className="px-2 py-1.5 text-center font-normal border-r border-[var(--border-grid)]">
                                  MCQ
                                </th>
                              )}
                              {subj.practicalMax > 0 && (
                                <th className="px-2 py-1.5 text-center font-normal border-r border-[var(--border-grid)]">
                                  Prac
                                </th>
                              )}
                              <th className="px-2 py-1.5 text-center font-medium text-[var(--text-primary)] border-r border-[var(--border-subtle)]">
                                মোট
                              </th>
                            </>
                          ) : (
                            <th className="px-2 py-1.5 text-center font-medium text-[var(--text-primary)] border-r border-[var(--border-subtle)]">
                              নম্বর
                            </th>
                          )}

                          {showAllGrades && !subj.combinedGroupId && (
                            <th className="px-2 py-1.5 text-center font-medium text-[var(--accent-text)] border-r border-[var(--border-subtle)]">
                              গ্রেড
                            </th>
                          )}

                          {block.trailingCombinedGroup && (
                            <>
                              <th className="bg-[var(--bg-combined-sub)] px-2 py-1.5 text-center font-semibold text-[var(--accent-soft-text)] border-r border-[var(--border-subtle)]">
                                যৌথ মোট
                              </th>
                              {showAllGrades && (
                                <th className="bg-[var(--bg-combined-sub)] px-2 py-1.5 text-center font-semibold text-[var(--accent-soft-text)] border-r border-[var(--border-subtle)]">
                                  গ্রেড
                                </th>
                              )}
                            </>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {sortedResults.map((res) => (
                    <tr
                      key={res.student.id}
                      className="hover:bg-[var(--bg-elevated)]/45 transition-colors"
                    >
                      <td className="sticky left-0 z-10 bg-[var(--bg-surface)] px-3 py-2.5 font-mono-num font-semibold text-[var(--accent-text)] border-r border-[var(--border-subtle)]">
                        {formatNumber(res.student.roll, bn)}
                      </td>
                      <td className="sticky left-[58px] z-10 bg-[var(--bg-surface)] px-3 py-2.5 border-r border-[var(--border-subtle)]">
                        <div className="font-medium text-[var(--text-strong)]">
                          {res.student.name}
                        </div>
                        {showSec && (
                          <div className="text-[11px] text-[var(--text-muted)]">
                            শাখা: {res.student.section}
                          </div>
                        )}
                      </td>

                      {blocks.map((block) => {
                        const subj = block.subject;
                        const p = res.paperMap[subj.id];
                        const combinedUnit = block.trailingCombinedGroup
                          ? res.units.find(
                              (u) =>
                                u.unitId ===
                                `group:${block.trailingCombinedGroup?.groupId}`,
                            )
                          : undefined;

                        return (
                          <React.Fragment key={subj.id}>
                            {!p || p.excluded ? (
                              <>
                                {block.showPaperTotalCol ? (
                                  <>
                                    {subj.cqMax > 0 && (
                                      <td className="px-2 py-2 text-center text-[var(--text-muted)] border-r border-[var(--border-grid)]">
                                        —
                                      </td>
                                    )}
                                    {subj.mcqMax > 0 && (
                                      <td className="px-2 py-2 text-center text-[var(--text-muted)] border-r border-[var(--border-grid)]">
                                        —
                                      </td>
                                    )}
                                    {subj.practicalMax > 0 && (
                                      <td className="px-2 py-2 text-center text-[var(--text-muted)] border-r border-[var(--border-grid)]">
                                        —
                                      </td>
                                    )}
                                    <td className="px-2 py-2 text-center text-[var(--text-muted)] border-r border-[var(--border-subtle)]">
                                      —
                                    </td>
                                  </>
                                ) : (
                                  <td className="px-2 py-2 text-center text-[var(--text-muted)] border-r border-[var(--border-subtle)]">
                                    —
                                  </td>
                                )}
                                {showAllGrades && !subj.combinedGroupId && (
                                  <td className="px-2 py-2 text-center text-[var(--text-muted)] border-r border-[var(--border-subtle)]">
                                    —
                                  </td>
                                )}
                              </>
                            ) : (
                              <>
                                {block.showPaperTotalCol ? (
                                  <>
                                    {subj.cqMax > 0 && (
                                      <td
                                        className={`px-2 py-2 text-center font-mono-num border-r border-[var(--border-grid)] ${
                                          !p.effectiveCqPassed
                                            ? 'text-rose-700 dark:text-rose-300 font-semibold'
                                            : 'text-[var(--text-secondary)]'
                                        }`}
                                      >
                                        {formatNumber(p.cq, bn)}
                                      </td>
                                    )}
                                    {subj.mcqMax > 0 && (
                                      <td
                                        className={`px-2 py-2 text-center font-mono-num border-r border-[var(--border-grid)] ${
                                          !p.effectiveMcqPassed
                                            ? 'text-rose-700 dark:text-rose-300 font-semibold'
                                            : 'text-[var(--text-secondary)]'
                                        }`}
                                      >
                                        {formatNumber(p.mcq, bn)}
                                      </td>
                                    )}
                                    {subj.practicalMax > 0 && (
                                      <td
                                        className={`px-2 py-2 text-center font-mono-num border-r border-[var(--border-grid)] ${
                                          !p.effectivePracticalPassed
                                            ? 'text-rose-700 dark:text-rose-300 font-semibold'
                                            : 'text-[var(--text-secondary)]'
                                        }`}
                                      >
                                        {formatNumber(p.practical, bn)}
                                      </td>
                                    )}
                                    <td
                                      className={`px-2 py-2 text-center font-mono-num font-semibold border-r border-[var(--border-subtle)] whitespace-nowrap ${
                                        !p.effectivePassed
                                          ? 'text-rose-700 dark:text-rose-400'
                                          : 'text-[var(--text-strong)]'
                                      }`}
                                    >
                                      {formatNumber(p.total, bn)}
                                      {!p.effectivePassed && (
                                        <span className="ml-1 font-bold text-rose-700 dark:text-rose-400">
                                          F
                                        </span>
                                      )}
                                    </td>
                                  </>
                                ) : (
                                  <td
                                    className={`px-2 py-2 text-center font-mono-num font-semibold border-r border-[var(--border-subtle)] whitespace-nowrap ${
                                      !p.effectivePassed
                                        ? 'text-rose-700 dark:text-rose-400'
                                        : 'text-[var(--text-strong)]'
                                    }`}
                                  >
                                    {formatNumber(p.total, bn)}
                                    {!p.effectivePassed && (
                                      <span className="ml-1 font-bold text-rose-700 dark:text-rose-400">
                                        F
                                      </span>
                                    )}
                                  </td>
                                )}

                                {showAllGrades && !subj.combinedGroupId && (
                                  <td
                                    className={`px-2 py-2 text-center font-mono-num font-semibold border-r border-[var(--border-subtle)] ${
                                      !p.effectivePassed
                                        ? 'text-rose-700 dark:text-rose-400'
                                        : p.grade === 'A+'
                                          ? 'text-emerald-700 dark:text-emerald-400'
                                          : 'text-[var(--accent-text)]'
                                    }`}
                                  >
                                    {p.grade}
                                  </td>
                                )}
                              </>
                            )}

                            {block.trailingCombinedGroup && (
                              <>
                                <td
                                  className={`bg-[var(--bg-combined-sub)] px-2.5 py-2 text-center font-mono-num font-bold border-r border-[var(--border-subtle)] whitespace-nowrap ${
                                    combinedUnit && !combinedUnit.passed
                                      ? 'text-rose-700 dark:text-rose-400'
                                      : 'text-[var(--accent-soft-text)]'
                                  }`}
                                >
                                  {combinedUnit ? (
                                    <>
                                      {formatNumber(
                                        combinedUnit.obtainedMarks,
                                        bn,
                                      )}
                                      {!combinedUnit.passed && (
                                        <span className="ml-1 font-bold text-rose-700 dark:text-rose-400">
                                          F
                                        </span>
                                      )}
                                    </>
                                  ) : (
                                    '—'
                                  )}
                                </td>
                                {showAllGrades && (
                                  <td
                                    className={`bg-[var(--bg-combined-sub)] px-2 py-2 text-center font-mono-num font-bold border-r border-[var(--border-subtle)] ${
                                      combinedUnit && !combinedUnit.passed
                                        ? 'text-rose-700 dark:text-rose-300'
                                        : combinedUnit?.grade === 'A+'
                                          ? 'text-emerald-700 dark:text-emerald-400'
                                          : 'text-[var(--accent-text)]'
                                    }`}
                                  >
                                    {combinedUnit ? combinedUnit.grade : '—'}
                                  </td>
                                )}
                              </>
                            )}
                          </React.Fragment>
                        );
                      })}

                      <td className="px-3 py-2.5 text-right font-mono-num font-semibold text-[var(--text-strong)] border-r border-[var(--border-subtle)]">
                        {formatNumber(res.totalObtainedMarks, bn)}
                      </td>
                      {showAllGrades && (
                        <>
                          <td className="px-3 py-2.5 text-center font-mono-num font-bold text-[var(--accent-text)] border-r border-[var(--border-subtle)]">
                            {formatNumber(res.finalGpa.toFixed(2), bn)}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-center font-mono-num font-bold border-r border-[var(--border-subtle)] ${
                              res.finalGrade === 'F'
                                ? 'text-rose-700 dark:text-rose-300'
                                : res.finalGrade === 'A+'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-[var(--text-strong)]'
                            }`}
                          >
                            {res.finalGrade}
                          </td>
                        </>
                      )}
                      <td className="px-3 py-2.5 text-center border-r border-[var(--border-subtle)] whitespace-nowrap">
                        {res.passed ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                            উত্তীর্ণ
                          </span>
                        ) : (
                          <span className="font-mono-num text-rose-700 dark:text-rose-400 font-bold">
                            F{Math.max(1, res.failedUnitsCount)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono-num font-semibold text-amber-700 dark:text-amber-300 border-r border-[var(--border-subtle)] whitespace-nowrap">
                        {formatOrdinalBn(res.meritPosition, bn)}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => onOpenReport(res.student.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-text)] hover:border-[var(--accent-bg)] cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="h-3 w-3" />
                          <span>দেখুন</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Print-Only Formal Black-on-White A4 Landscape Tabulation Sheet */}
      <div className="hidden print:block text-slate-900 bg-white">
        <div className="text-center border-b-2 border-slate-900 pb-2 mb-2.5">
          <h1 className="text-base font-bold text-slate-900">
            {workspace.schoolName}
          </h1>
          {workspace.schoolAddress && (
            <p className="text-[11px] text-slate-700">
              {workspace.schoolAddress}
            </p>
          )}
          {(workspace.schoolEstablished ||
            workspace.schoolEiin ||
            workspace.schoolPhone) && (
            <p className="text-[10px] text-slate-700">
              {[
                workspace.schoolEstablished
                  ? `স্থাপিত: ${workspace.schoolEstablished}`
                  : '',
                workspace.schoolEiin ? `EIIN: ${workspace.schoolEiin}` : '',
                workspace.schoolPhone ? `ফোন: ${workspace.schoolPhone}` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
          <p className="text-xs font-semibold mt-0.5">
            ট্যাবুলেশন শিট — {CLASS_LABELS[workspace.classId]} ·{' '}
            {workspace.examName} · শিক্ষাবর্ষ: {workspace.academicYear}
            {showSec && sectionFilter !== 'ALL'
              ? ` · শাখা: ${sectionFilter}`
              : ''}
          </p>
        </div>

        <table className="w-full border-collapse border border-slate-800 text-[9px]">
          <thead>
            <tr className="bg-slate-100">
              <th rowSpan={2} className="border border-slate-800 px-1 py-1">
                রোল
              </th>
              <th
                rowSpan={2}
                className="border border-slate-800 px-1.5 py-1 text-left"
              >
                {showSec ? 'নাম (শাখা)' : 'শিক্ষার্থীর নাম'}
              </th>
              {blocks.map((block) => {
                const subj = block.subject;
                const subjSpan = block.showPaperTotalCol
                  ? (subj.cqMax > 0 ? 1 : 0) +
                    (subj.mcqMax > 0 ? 1 : 0) +
                    (subj.practicalMax > 0 ? 1 : 0) +
                    1 +
                    (showAllGrades && !subj.combinedGroupId ? 1 : 0)
                  : 1 + (showAllGrades && !subj.combinedGroupId ? 1 : 0);
                return (
                  <React.Fragment key={subj.id}>
                    <th
                      colSpan={subjSpan}
                      className="border border-slate-800 px-1 py-0.5 text-center"
                    >
                      {subj.name} ({formatNumber(subj.fullMarks, bn)})
                    </th>
                    {block.trailingCombinedGroup && (
                      <th
                        colSpan={showAllGrades ? 2 : 1}
                        className="border border-slate-800 bg-slate-200 px-1 py-0.5 text-center"
                      >
                        {block.trailingCombinedGroup.groupName}
                      </th>
                    )}
                  </React.Fragment>
                );
              })}
              <th rowSpan={2} className="border border-slate-800 px-1 py-1">
                মোট
              </th>
              {showAllGrades && (
                <>
                  <th rowSpan={2} className="border border-slate-800 px-1 py-1">
                    GPA
                  </th>
                  <th rowSpan={2} className="border border-slate-800 px-1 py-1">
                    গ্রেড
                  </th>
                </>
              )}
              <th rowSpan={2} className="border border-slate-800 px-1 py-1">
                ফলাফল
              </th>
              <th rowSpan={2} className="border border-slate-800 px-1 py-1">
                মেধাক্রম
              </th>
            </tr>
            <tr className="bg-slate-50 text-[8px]">
              {blocks.map((block) => {
                const subj = block.subject;
                return (
                  <React.Fragment key={subj.id}>
                    {block.showPaperTotalCol ? (
                      <>
                        {subj.cqMax > 0 && (
                          <th className="border border-slate-800 px-0.5 py-0.5">
                            CQ
                          </th>
                        )}
                        {subj.mcqMax > 0 && (
                          <th className="border border-slate-800 px-0.5 py-0.5">
                            MCQ
                          </th>
                        )}
                        {subj.practicalMax > 0 && (
                          <th className="border border-slate-800 px-0.5 py-0.5">
                            Pr
                          </th>
                        )}
                        <th className="border border-slate-800 px-0.5 py-0.5">
                          মোট
                        </th>
                      </>
                    ) : (
                      <th className="border border-slate-800 px-0.5 py-0.5">
                        নম্বর
                      </th>
                    )}
                    {showAllGrades && !subj.combinedGroupId && (
                      <th className="border border-slate-800 px-0.5 py-0.5">
                        গ্রেড
                      </th>
                    )}
                    {block.trailingCombinedGroup && (
                      <>
                        <th className="border border-slate-800 bg-slate-200 px-0.5 py-0.5">
                          যৌথ
                        </th>
                        {showAllGrades && (
                          <th className="border border-slate-800 bg-slate-200 px-0.5 py-0.5">
                            গ্রেড
                          </th>
                        )}
                      </>
                    )}
                  </React.Fragment>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedResults.map((res) => (
              <tr key={res.student.id}>
                <td className="border border-slate-800 px-1 py-1 text-center font-mono-num">
                  {formatNumber(res.student.roll, bn)}
                </td>
                <td className="border border-slate-800 px-1.5 py-1">
                  {res.student.name}
                  {showSec ? ` (${res.student.section})` : ''}
                </td>
                {blocks.map((block) => {
                  const subj = block.subject;
                  const p = res.paperMap[subj.id];
                  const combinedUnit = block.trailingCombinedGroup
                    ? res.units.find(
                        (u) =>
                          u.unitId ===
                          `group:${block.trailingCombinedGroup?.groupId}`,
                      )
                    : undefined;
                  return (
                    <React.Fragment key={subj.id}>
                      {block.showPaperTotalCol ? (
                        <>
                          {subj.cqMax > 0 && (
                            <td
                              className={`border border-slate-800 px-0.5 py-1 text-center font-mono-num ${
                                p && !p.effectiveCqPassed
                                  ? 'text-rose-700 font-bold'
                                  : ''
                              }`}
                            >
                              {p && !p.excluded ? formatNumber(p.cq, bn) : '—'}
                            </td>
                          )}
                          {subj.mcqMax > 0 && (
                            <td
                              className={`border border-slate-800 px-0.5 py-1 text-center font-mono-num ${
                                p && !p.effectiveMcqPassed
                                  ? 'text-rose-700 font-bold'
                                  : ''
                              }`}
                            >
                              {p && !p.excluded ? formatNumber(p.mcq, bn) : '—'}
                            </td>
                          )}
                          {subj.practicalMax > 0 && (
                            <td
                              className={`border border-slate-800 px-0.5 py-1 text-center font-mono-num ${
                                p && !p.effectivePracticalPassed
                                  ? 'text-rose-700 font-bold'
                                  : ''
                              }`}
                            >
                              {p && !p.excluded
                                ? formatNumber(p.practical, bn)
                                : '—'}
                            </td>
                          )}
                          <td
                            className={`border border-slate-800 px-0.5 py-1 text-center font-mono-num font-semibold whitespace-nowrap ${
                              p && !p.effectivePassed ? 'text-rose-700 font-bold' : ''
                            }`}
                          >
                            {p && !p.excluded ? (
                              <>
                                {formatNumber(p.total, bn)}
                                {!p.effectivePassed ? ' F' : ''}
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                        </>
                      ) : (
                        <td
                          className={`border border-slate-800 px-0.5 py-1 text-center font-mono-num font-semibold whitespace-nowrap ${
                            p && !p.effectivePassed ? 'text-rose-700 font-bold' : ''
                          }`}
                        >
                          {p && !p.excluded ? (
                            <>
                              {formatNumber(p.total, bn)}
                              {!p.effectivePassed ? ' F' : ''}
                            </>
                          ) : (
                            '—'
                          )}
                        </td>
                      )}

                      {showAllGrades && !subj.combinedGroupId && (
                        <td
                          className={`border border-slate-800 px-0.5 py-1 text-center font-bold ${
                            p && !p.effectivePassed ? 'text-rose-700' : ''
                          }`}
                        >
                          {p && !p.excluded ? p.grade : '—'}
                        </td>
                      )}
                      {block.trailingCombinedGroup && (
                        <>
                          <td
                            className={`border border-slate-800 bg-slate-100 px-0.5 py-1 text-center font-mono-num font-bold whitespace-nowrap ${
                              combinedUnit && !combinedUnit.passed
                                ? 'text-rose-700'
                                : ''
                            }`}
                          >
                            {combinedUnit ? (
                              <>
                                {formatNumber(combinedUnit.obtainedMarks, bn)}
                                {!combinedUnit.passed ? ' F' : ''}
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          {showAllGrades && (
                            <td
                              className={`border border-slate-800 bg-slate-100 px-0.5 py-1 text-center font-bold ${
                                combinedUnit && !combinedUnit.passed
                                  ? 'text-rose-700'
                                  : ''
                              }`}
                            >
                              {combinedUnit ? combinedUnit.grade : '—'}
                            </td>
                          )}
                        </>
                      )}
                    </React.Fragment>
                  );
                })}
                <td className="border border-slate-800 px-1 py-1 text-right font-mono-num font-bold">
                  {formatNumber(res.totalObtainedMarks, bn)}
                </td>
                {showAllGrades && (
                  <>
                    <td className="border border-slate-800 px-1 py-1 text-center font-mono-num font-bold">
                      {formatNumber(res.finalGpa.toFixed(2), bn)}
                    </td>
                    <td className="border border-slate-800 px-1 py-1 text-center font-bold">
                      {res.finalGrade}
                    </td>
                  </>
                )}
                <td
                  className={`border border-slate-800 px-1 py-1 text-center font-mono-num ${
                    !res.passed ? 'text-rose-700 font-bold' : ''
                  }`}
                >
                  {res.passed
                    ? 'উত্তীর্ণ'
                    : `F${Math.max(1, res.failedUnitsCount)}`}
                </td>
                <td className="border border-slate-800 px-1 py-1 text-center font-mono-num">
                  {formatOrdinalBn(res.meritPosition, bn)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-8 grid grid-cols-2 gap-16 text-center text-xs">
          <div className="border-t border-slate-800 pt-1">শ্রেণিশিক্ষকের স্বাক্ষর</div>
          <div className="border-t border-slate-800 pt-1">প্রধান শিক্ষকের স্বাক্ষর</div>
        </div>
      </div>
    </div>
  );
};
