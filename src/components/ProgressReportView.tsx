import React, {useEffect, useMemo, useState} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileText,
  Layers,
  Printer,
  Share2,
} from 'lucide-react';
import type {
  ClassWorkspace,
  GradeDisplayMode,
  StudentComputedResult,
} from '../types/result';
import {exportProgressReportsDocx} from '../utils/docxExport';
import {
  CLASS_LABELS,
  GRADING_SCALE,
  formatNumber,
  formatOrdinalBn,
} from '../utils/gradingEngine';
import {printDocument, savePdfDocument} from '../utils/printHelper';

interface ProgressReportViewProps {
  workspace: ClassWorkspace;
  results: StudentComputedResult[];
  selectedStudentId: string | null;
  onSelectStudent: (studentId: string) => void;
  onUpdateWorkspace: (updater: (prev: ClassWorkspace) => ClassWorkspace) => void;
  onUpdateRemarks: (studentId: string, remarks: string) => void;
}

const SingleA4ProgressSheet: React.FC<{
  workspace: ClassWorkspace;
  res: StudentComputedResult;
}> = ({workspace, res}) => {
  const bn = workspace.useBengaliDigits;
  const mode = workspace.gradeDisplayMode;
  const showAllGrades = mode === 'all';
  const showSec = workspace.useSections;
  const compulsoryUnits = res.units.filter((u) => !u.isOptional);
  const optionalUnits = res.units.filter((u) => u.isOptional);

  const schoolMetaParts = [
    workspace.schoolEstablished?.trim()
      ? `স্থাপিত: ${workspace.schoolEstablished.trim()}`
      : '',
    workspace.schoolEiin?.trim()
      ? `EIIN: ${workspace.schoolEiin.trim()}`
      : '',
    workspace.schoolPhone?.trim()
      ? `ফোন: ${workspace.schoolPhone.trim()}`
      : '',
  ].filter(Boolean);

  let serial = 1;

  return (
    <article className="mx-auto w-full max-w-[794px] bg-white text-slate-900 p-6 sm:p-8 shadow-xl print:shadow-none print:p-0 border border-slate-300 print:border-0">
      {/* Centered Full-Width School Header */}
      <div className="text-center border-b-2 border-slate-900 pb-3.5">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
          {workspace.schoolName}
        </h1>
        {workspace.schoolAddress && (
          <p className="mt-0.5 text-xs text-slate-700">
            {workspace.schoolAddress}
          </p>
        )}
        {schoolMetaParts.length > 0 && (
          <p className="mt-0.5 text-xs font-medium text-slate-800 font-mono-num">
            {schoolMetaParts.join(' · ')}
          </p>
        )}
        <div className="mt-2 inline-block border border-slate-900 px-3.5 py-1 text-xs font-bold uppercase tracking-wide text-slate-950">
          একাডেমিক ট্রান্সক্রিপ্ট / প্রগতিপত্র
        </div>
        <p className="mt-1.5 text-xs font-medium text-slate-700">
          {workspace.examName} · শিক্ষাবর্ষ: {workspace.academicYear}
        </p>
      </div>

      {/* Student Identity & Optional Grading Scale Row */}
      <div className="mt-4 flex flex-col sm:flex-row items-stretch justify-between gap-3">
        <div className="flex-1 grid grid-cols-2 gap-x-4 gap-y-2 border border-slate-800 bg-slate-50/70 p-3.5 text-xs content-center">
          <div className="col-span-2">
            <span className="text-slate-600">শিক্ষার্থীর নাম: </span>
            <strong className="text-sm text-slate-950">{res.student.name}</strong>
          </div>
          <div>
            <span className="text-slate-600">শ্রেণি: </span>
            <strong className="text-slate-950">
              {CLASS_LABELS[workspace.classId]}
            </strong>
          </div>
          {showSec ? (
            <div>
              <span className="text-slate-600">শাখা: </span>
              <strong className="text-slate-950">{res.student.section}</strong>
            </div>
          ) : (
            <div>
              <span className="text-slate-600">শিক্ষাবর্ষ: </span>
              <strong className="text-slate-950">{workspace.academicYear}</strong>
            </div>
          )}

          <div>
            <span className="text-slate-600">রোল নং: </span>
            <strong className="font-mono-num text-sm text-slate-950">
              {formatNumber(res.student.roll, bn)}
            </strong>
          </div>
          <div>
            <span className="text-slate-600">মোট প্রাপ্ত নম্বর: </span>
            <strong className="font-mono-num text-slate-950">
              {formatNumber(res.totalObtainedMarks, bn)} /{' '}
              {formatNumber(res.totalFullMarks, bn)}
            </strong>
          </div>
          {showAllGrades ? (
            <div>
              <span className="text-slate-600">চূড়ান্ত GPA: </span>
              <strong className="font-mono-num text-sm text-slate-950">
                {formatNumber(res.finalGpa.toFixed(2), bn)} ({res.finalGrade})
              </strong>
            </div>
          ) : (
            <div>
              <span className="text-slate-600">ফলাফল: </span>
              <strong
                className={res.passed ? 'text-emerald-700' : 'text-rose-700'}
              >
                {res.passed
                  ? 'উত্তীর্ণ'
                  : `F${Math.max(1, res.failedUnitsCount)} (অকৃতকার্য)`}
              </strong>
            </div>
          )}
          <div>
            <span className="text-slate-600">মেধাক্রম: </span>
            <strong className="font-mono-num text-slate-950">
              {formatOrdinalBn(res.meritPosition, bn)}
            </strong>
          </div>
        </div>

        {showAllGrades && (
          <table className="border-collapse border border-slate-800 text-[10px] shrink-0">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-800 px-2 py-0.5 text-left">
                  নম্বর (%)
                </th>
                <th className="border border-slate-800 px-2 py-0.5 text-center">
                  গ্রেড
                </th>
                <th className="border border-slate-800 px-2 py-0.5 text-right">
                  পয়েন্ট
                </th>
              </tr>
            </thead>
            <tbody className="font-mono-num">
              {GRADING_SCALE.map((row) => (
                <tr key={row.grade}>
                  <td className="border border-slate-800 px-2 py-0.5">
                    {row.range}
                  </td>
                  <td className="border border-slate-800 px-2 py-0.5 text-center font-semibold">
                    {row.grade}
                  </td>
                  <td className="border border-slate-800 px-2 py-0.5 text-right">
                    {formatNumber(row.gp.toFixed(2), bn)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Subject-wise Marks Table */}
      <table className="mt-4 w-full border-collapse border border-slate-800 text-xs">
        <thead>
          <tr className="bg-slate-100 text-slate-900">
            <th className="border border-slate-800 px-2 py-2 text-center w-9">
              ক্র.
            </th>
            <th className="border border-slate-800 px-2.5 py-2 text-left">
              বিষয়ের নাম
            </th>
            <th className="border border-slate-800 px-2 py-2 text-center">
              পূর্ণমান
            </th>
            <th className="border border-slate-800 px-2 py-2 text-center">CQ</th>
            <th className="border border-slate-800 px-2 py-2 text-center">
              MCQ
            </th>
            <th className="border border-slate-800 px-2 py-2 text-center">
              ব্যবহারিক
            </th>
            <th className="border border-slate-800 px-2 py-2 text-center">
              প্রাপ্ত নম্বর
            </th>
            <th className="border border-slate-800 px-2 py-2 text-center">
              যৌথ / নির্ণীত
            </th>
            {showAllGrades && (
              <>
                <th className="border border-slate-800 px-2 py-2 text-center">
                  গ্রেড
                </th>
                <th className="border border-slate-800 px-2 py-2 text-center">
                  পয়েন্ট
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {compulsoryUnits.map((unit) => {
            const rowCount = unit.papers.length;
            const currentSerial = serial++;
            return unit.papers.map((paper, idx) => (
              <tr key={paper.subject.id}>
                {idx === 0 && (
                  <td
                    rowSpan={rowCount}
                    className="border border-slate-800 px-2 py-1.5 text-center font-mono-num align-middle"
                  >
                    {formatNumber(currentSerial, bn)}
                  </td>
                )}
                <td className="border border-slate-800 px-2.5 py-1.5 font-medium text-slate-900">
                  {paper.subject.name}
                </td>
                <td className="border border-slate-800 px-2 py-1.5 text-center font-mono-num">
                  {formatNumber(paper.subject.fullMarks, bn)}
                </td>
                <td
                  className={`border border-slate-800 px-2 py-1.5 text-center font-mono-num ${
                    !paper.effectiveCqPassed ? 'text-rose-700 font-bold' : ''
                  }`}
                >
                  {paper.subject.cqMax > 0 ? formatNumber(paper.cq, bn) : '—'}
                </td>
                <td
                  className={`border border-slate-800 px-2 py-1.5 text-center font-mono-num ${
                    !paper.effectiveMcqPassed ? 'text-rose-700 font-bold' : ''
                  }`}
                >
                  {paper.subject.mcqMax > 0 ? formatNumber(paper.mcq, bn) : '—'}
                </td>
                <td
                  className={`border border-slate-800 px-2 py-1.5 text-center font-mono-num ${
                    !paper.effectivePracticalPassed
                      ? 'text-rose-700 font-bold'
                      : ''
                  }`}
                >
                  {paper.subject.practicalMax > 0
                    ? formatNumber(paper.practical, bn)
                    : '—'}
                </td>
                <td
                  className={`border border-slate-800 px-2 py-1.5 text-center font-mono-num font-semibold ${
                    !paper.effectivePassed ? 'text-rose-700' : ''
                  }`}
                >
                  {formatNumber(paper.total, bn)}
                </td>
                {idx === 0 && (
                  <>
                    <td
                      rowSpan={rowCount}
                      className={`border border-slate-800 px-2 py-1.5 text-center font-mono-num align-middle font-semibold ${
                        !unit.passed ? 'text-rose-700' : ''
                      }`}
                    >
                      {unit.isCombined ? (
                        <div>
                          <div>
                            {formatNumber(unit.obtainedMarks, bn)} /{' '}
                            {formatNumber(unit.fullMarks, bn)}
                          </div>
                          <div className="text-[9px] font-normal text-slate-600">
                            {unit.combinedPassMode === 'combined'
                              ? 'যৌথ পাস'
                              : 'আলাদা পাস'}
                          </div>
                        </div>
                      ) : (
                        formatNumber(unit.obtainedMarks, bn)
                      )}
                    </td>
                    {showAllGrades && (
                      <>
                        <td
                          rowSpan={rowCount}
                          className={`border border-slate-800 px-2 py-1.5 text-center font-bold align-middle ${
                            !unit.passed ? 'text-rose-700' : 'text-slate-950'
                          }`}
                        >
                          {unit.grade}
                        </td>
                        <td
                          rowSpan={rowCount}
                          className="border border-slate-800 px-2 py-1.5 text-center font-mono-num font-semibold align-middle"
                        >
                          {formatNumber(unit.gp.toFixed(2), bn)}
                        </td>
                      </>
                    )}
                  </>
                )}
              </tr>
            ));
          })}

          {optionalUnits.length > 0 && (
            <>
              <tr className="bg-slate-100">
                <td
                  colSpan={showAllGrades ? 10 : 8}
                  className="border border-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-800"
                >
                  ঐচ্ছিক বিষয় (৪র্থ বিষয়
                  {showAllGrades
                    ? ' — ২.০০-এর অতিরিক্ত পয়েন্ট মূল GPA-তে যোগ হয়'
                    : ''}
                  )
                </td>
              </tr>
              {optionalUnits.map((unit) => {
                const paper = unit.papers[0];
                const currentSerial = serial++;
                return (
                  <tr key={unit.unitId}>
                    <td className="border border-slate-800 px-2 py-1.5 text-center font-mono-num">
                      {formatNumber(currentSerial, bn)}
                    </td>
                    <td className="border border-slate-800 px-2.5 py-1.5 font-medium">
                      {unit.title}
                    </td>
                    <td className="border border-slate-800 px-2 py-1.5 text-center font-mono-num">
                      {formatNumber(unit.fullMarks, bn)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1.5 text-center font-mono-num">
                      {paper && paper.subject.cqMax > 0
                        ? formatNumber(paper.cq, bn)
                        : '—'}
                    </td>
                    <td className="border border-slate-800 px-2 py-1.5 text-center font-mono-num">
                      {paper && paper.subject.mcqMax > 0
                        ? formatNumber(paper.mcq, bn)
                        : '—'}
                    </td>
                    <td className="border border-slate-800 px-2 py-1.5 text-center font-mono-num">
                      {paper && paper.subject.practicalMax > 0
                        ? formatNumber(paper.practical, bn)
                        : '—'}
                    </td>
                    <td className="border border-slate-800 px-2 py-1.5 text-center font-mono-num font-semibold">
                      {formatNumber(unit.obtainedMarks, bn)}
                    </td>
                    <td className="border border-slate-800 px-2 py-1.5 text-center font-mono-num text-[11px]">
                      {showAllGrades
                        ? `বোনাস: +${formatNumber(unit.optionalBonusGp.toFixed(2), bn)}`
                        : formatNumber(unit.obtainedMarks, bn)}
                    </td>
                    {showAllGrades && (
                      <>
                        <td
                          className={`border border-slate-800 px-2 py-1.5 text-center font-bold ${
                            !unit.passed ? 'text-rose-700' : 'text-slate-950'
                          }`}
                        >
                          {unit.grade}
                        </td>
                        <td className="border border-slate-800 px-2 py-1.5 text-center font-mono-num font-semibold">
                          {formatNumber(unit.gp.toFixed(2), bn)}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </>
          )}
        </tbody>
        <tfoot>
          <tr className="bg-slate-100 font-bold text-slate-950">
            <td
              colSpan={6}
              className="border border-slate-800 px-3 py-2 text-right"
            >
              সর্বমোট প্রাপ্ত নম্বর ও চূড়ান্ত ফলাফল:
            </td>
            <td className="border border-slate-800 px-2 py-2 text-center font-mono-num">
              {formatNumber(res.totalObtainedMarks, bn)}
            </td>
            <td
              className={`border border-slate-800 px-2 py-2 text-center font-mono-num ${
                !res.passed ? 'text-rose-700 font-bold' : ''
              }`}
            >
              {res.passed
                ? 'উত্তীর্ণ (PASS)'
                : `F${Math.max(1, res.failedUnitsCount)}`}
            </td>
            {showAllGrades && (
              <>
                <td className="border border-slate-800 px-2 py-2 text-center">
                  {res.finalGrade}
                </td>
                <td className="border border-slate-800 px-2 py-2 text-center font-mono-num">
                  {formatNumber(res.finalGpa.toFixed(2), bn)}
                </td>
              </>
            )}
          </tr>
        </tfoot>
      </table>

      {/* Remarks Box */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-slate-800 px-3.5 py-2.5 text-xs">
        <div>
          <span className="font-semibold text-slate-700">মন্তব্য: </span>
          <span className="text-slate-900">
            {res.student.remarks?.trim() ||
              (res.passed
                ? 'ফলাফল সন্তোষজনক। পরবর্তী শ্রেণিতে আরও ভালো করার জন্য শুভকামনা।'
                : `আবশ্যিক বিষয়ে (${res.failedSubjectNames.join(', ')}) উন্নতি প্রয়োজন।`)}
          </span>
        </div>
        {showAllGrades && (
          <div className="text-[11px] text-slate-600 font-mono-num">
            ৪র্থ বিষয় ছাড়া GPA:{' '}
            {formatNumber(res.gpaWithoutOptional.toFixed(2), bn)}
          </div>
        )}
      </div>

      {/* Three Signature Boxes */}
      <div className="mt-14 grid grid-cols-3 gap-8 pt-2 text-center text-xs font-medium text-slate-900">
        <div className="border-t border-slate-900 pt-1.5">
          শ্রেণিশিক্ষকের স্বাক্ষর
        </div>
        <div className="border-t border-slate-900 pt-1.5">
          অভিভাবকের স্বাক্ষর
        </div>
        <div className="border-t border-slate-900 pt-1.5">
          প্রধান শিক্ষকের স্বাক্ষর
        </div>
      </div>
    </article>
  );
};

export const ProgressReportView: React.FC<ProgressReportViewProps> = ({
  workspace,
  results,
  selectedStudentId,
  onSelectStudent,
  onUpdateWorkspace,
  onUpdateRemarks,
}) => {
  const [printAllMode, setPrintAllMode] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const bn = workspace.useBengaliDigits;
  const mode = workspace.gradeDisplayMode;
  const showAllGrades = mode === 'all';

  const handleGradeDisplayModeChange = (nextMode: GradeDisplayMode) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      gradeDisplayMode: nextMode,
      showGpaAndGrade: nextMode === 'all',
    }));
  };

  const activeIndex = useMemo(() => {
    if (results.length === 0) return -1;
    const idx = results.findIndex((r) => r.student.id === selectedStudentId);
    return idx >= 0 ? idx : 0;
  }, [results, selectedStudentId]);

  const activeResult = activeIndex >= 0 ? results[activeIndex] : null;

  useEffect(() => {
    if (activeResult && activeResult.student.id !== selectedStudentId) {
      onSelectStudent(activeResult.student.id);
    }
  }, [activeResult, selectedStudentId, onSelectStudent]);

  const handleSavePdfSingle = () => {
    setPrintAllMode(false);
    setTimeout(() => {
      savePdfDocument(
        activeResult
          ? `Progress_Report_Roll_${activeResult.student.roll}`
          : 'Progress_Report',
        false,
      );
    }, 50);
  };

  const handlePrintSingle = () => {
    setPrintAllMode(false);
    setTimeout(() => {
      printDocument(
        activeResult
          ? `Progress_Report_Roll_${activeResult.student.roll}`
          : 'Progress_Report',
        false,
      );
    }, 50);
  };

  const handleSavePdfAll = () => {
    setPrintAllMode(true);
    setTimeout(() => {
      savePdfDocument(`Progress_Reports_Class_${workspace.classId}`, false);
    }, 80);
  };

  const handleShare = async () => {
    if (!activeResult) return;
    const gpaLine = showAllGrades
      ? `\nGPA: ${formatNumber(activeResult.finalGpa.toFixed(2), bn)} (${activeResult.finalGrade})`
      : '';
    const secLabel = workspace.useSections
      ? `, শাখা: ${activeResult.student.section}`
      : '';
    const resultStatus = activeResult.passed
      ? 'উত্তীর্ণ'
      : `F${Math.max(1, activeResult.failedUnitsCount)} (অকৃতকার্য)`;
    const summaryText = `${workspace.schoolName}
${CLASS_LABELS[workspace.classId]} · ${workspace.examName} (${workspace.academicYear})
নাম: ${activeResult.student.name} (রোল: ${formatNumber(activeResult.student.roll, bn)}${secLabel})
মোট নম্বর: ${formatNumber(activeResult.totalObtainedMarks, bn)} / ${formatNumber(activeResult.totalFullMarks, bn)}${gpaLine}
ফলাফল: ${resultStatus} | মেধাক্রম: ${formatOrdinalBn(activeResult.meritPosition, bn)}`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${activeResult.student.name} - প্রগতিপত্র`,
          text: summaryText,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // ignore
    }
  };

  if (results.length === 0 || !activeResult) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-12 text-center text-sm text-[var(--text-muted)] shadow-sm">
        প্রগতিপত্র তৈরি করার জন্য প্রথমে <strong>নম্বর ইনপুট</strong> ট্যাব থেকে শিক্ষার্থী ও নম্বর যুক্ত করুন।
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <style>{`@media print { @page { size: A4 portrait; margin: 9mm; } }`}</style>

      {/* Screen-only Controls Bar */}
      <div className="no-print rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={() =>
                onSelectStudent(results[activeIndex - 1].student.id)
              }
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-2 text-[var(--text-primary)] hover:border-[var(--accent-bg)] disabled:opacity-40 cursor-pointer"
              aria-label="পূর্ববর্তী শিক্ষার্থী"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <select
              value={activeResult.student.id}
              onChange={(e) => onSelectStudent(e.target.value)}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2 text-xs font-medium text-[var(--text-strong)] focus:border-[var(--accent-bg)] focus:outline-none min-w-[210px]"
            >
              {results.map((r) => (
                <option key={r.student.id} value={r.student.id}>
                  রোল {formatNumber(r.student.roll, bn)} — {r.student.name} (
                  {showAllGrades
                    ? r.passed
                      ? `GPA ${r.finalGpa.toFixed(2)}`
                      : 'ফেল'
                    : `মোট ${formatNumber(r.totalObtainedMarks, bn)}${!r.passed ? ` · F${Math.max(1, r.failedUnitsCount)}` : ''}${r.meritPosition !== null ? ` · ${formatOrdinalBn(r.meritPosition, bn)}` : ''}`}
                  )
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={activeIndex >= results.length - 1}
              onClick={() =>
                onSelectStudent(results[activeIndex + 1].student.id)
              }
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-2 text-[var(--text-primary)] hover:border-[var(--accent-bg)] disabled:opacity-40 cursor-pointer"
              aria-label="পরবর্তী শিক্ষার্থী"
            >
              <ChevronRight className="h-4 w-4" />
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
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] cursor-pointer whitespace-nowrap"
            >
              {copiedShare ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>কপি হয়েছে</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5" />
                  <span>শেয়ার / কপি</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                exportProgressReportsDocx(
                  workspace,
                  [activeResult],
                  `progress_report_roll_${activeResult.student.roll}.docx`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-3 py-2 text-xs font-medium text-[var(--accent-soft-text)] hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Word (.docx)</span>
            </button>

            <button
              type="button"
              onClick={() =>
                exportProgressReportsDocx(
                  workspace,
                  results,
                  `all_progress_reports_class_${workspace.classId}.docx`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] px-3 py-2 text-xs font-medium text-[var(--accent-soft-text)] hover:opacity-90 cursor-pointer whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>সব (.docx)</span>
            </button>

            <button
              type="button"
              onClick={handleSavePdfAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] cursor-pointer whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5" />
              <span>সব PDF সেভ ({formatNumber(results.length, bn)})</span>
            </button>

            <button
              type="button"
              onClick={handleSavePdfSingle}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>PDF সেভ</span>
            </button>

            <button
              type="button"
              onClick={handlePrintSingle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-bg)] cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>প্রিন্ট</span>
            </button>
          </div>
        </div>

        {/* Custom Teacher Remarks Editor */}
        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3">
          <label className="text-xs font-medium text-[var(--text-secondary)] shrink-0">
            শিক্ষকের মন্তব্য (ঐচ্ছিক):
          </label>
          <input
            type="text"
            value={activeResult.student.remarks ?? ''}
            onChange={(e) =>
              onUpdateRemarks(activeResult.student.id, e.target.value)
            }
            placeholder="স্বয়ংক্রিয় মন্তব্য পরিবর্তন করতে এখানে লিখুন..."
            className="flex-1 min-w-[240px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1.5 text-xs text-[var(--text-strong)] placeholder-[var(--text-placeholder)] focus:border-[var(--accent-bg)] focus:outline-none"
          />
        </div>
      </div>

      {/* Screen Preview */}
      <div className={printAllMode ? 'no-print' : ''}>
        <SingleA4ProgressSheet workspace={workspace} res={activeResult} />
      </div>

      {/* Print-Only Batch Container */}
      {printAllMode && (
        <div className="hidden print:block">
          {results.map((r) => (
            <div key={r.student.id} className="print-page-break">
              <SingleA4ProgressSheet workspace={workspace} res={r} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
