import type {
  ClassWorkspace,
  CombinedGroupPassRule,
  CombinedPassMode,
  EvaluationUnit,
  LetterGrade,
  PaperEvaluation,
  StudentComputedResult,
  StudentRecord,
  SubjectConfig,
} from '../types/result';

export const CLASS_LABELS: Record<string, string> = {
  '6': '৬ষ্ঠ শ্রেণি',
  '7': '৭ম শ্রেণি',
  '8': '৮ম শ্রেণি',
  '9': '৯ম শ্রেণি',
  '10': '১০ম শ্রেণি',
};

export const GRADING_SCALE: Array<{
  range: string;
  min: number;
  max: number;
  grade: LetterGrade;
  gp: number;
}> = [
  {range: '৮০ – ১০০', min: 80, max: 100, grade: 'A+', gp: 5.0},
  {range: '৭০ – ৭৯', min: 70, max: 79.99, grade: 'A', gp: 4.0},
  {range: '৬০ – ৬৯', min: 60, max: 69.99, grade: 'A-', gp: 3.5},
  {range: '৫০ – ৫৯', min: 50, max: 59.99, grade: 'B', gp: 3.0},
  {range: '৪০ – ৪৯', min: 40, max: 49.99, grade: 'C', gp: 2.0},
  {range: '৩৩ – ৩৯', min: 33, max: 39.99, grade: 'D', gp: 1.0},
  {range: '০ – ৩২', min: 0, max: 32.99, grade: 'F', gp: 0.0},
];

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function formatNumber(
  value: number | string,
  useBengaliDigits = false,
): string {
  const str = String(value);
  if (!useBengaliDigits) return str;
  return str.replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

export function formatOrdinalBn(
  rank: number | null,
  useBengaliDigits = false,
): string {
  if (rank === null) return '—';
  const numStr = formatNumber(rank, useBengaliDigits);
  if (rank === 1) return `${numStr}ম`;
  if (rank === 2 || rank === 3) return `${numStr}য়`;
  if (rank === 4) return `${numStr}র্থ`;
  if (rank === 5) return `${numStr}ম`;
  if (rank === 6) return `${numStr}ষ্ঠ`;
  if (rank === 7 || rank === 8) return `${numStr}ম`;
  if (rank === 9) return `${numStr}ম`;
  if (rank === 10) return `${numStr}ম`;
  return `${numStr}তম`;
}

export function getGradeFromPercentage(
  percentage: number,
  passed = true,
): {grade: LetterGrade; gp: number} {
  if (!passed || Number.isNaN(percentage)) {
    return {grade: 'F', gp: 0.0};
  }
  if (percentage >= 80) return {grade: 'A+', gp: 5.0};
  if (percentage >= 70) return {grade: 'A', gp: 4.0};
  if (percentage >= 60) return {grade: 'A-', gp: 3.5};
  if (percentage >= 50) return {grade: 'B', gp: 3.0};
  if (percentage >= 40) return {grade: 'C', gp: 2.0};
  return {grade: 'D', gp: 1.0};
}

export function getGradeFromGpa(gpa: number, passed = true): LetterGrade {
  if (!passed || gpa < 1.0) return 'F';
  if (gpa >= 5.0) return 'A+';
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.0) return 'C';
  if (gpa >= 1.0) return 'D';
  return 'F';
}

function evaluateSinglePaper(
  subject: SubjectConfig,
  student: StudentRecord,
): PaperEvaluation {
  const mark = student.marks[subject.id];
  const excluded = Boolean(mark?.excluded);

  const cq = subject.cqMax > 0 ? Number(mark?.cq ?? 0) : 0;
  const mcq = subject.mcqMax > 0 ? Number(mark?.mcq ?? 0) : 0;
  const practical = subject.practicalMax > 0 ? Number(mark?.practical ?? 0) : 0;
  const total = cq + mcq + practical;

  const cqPassed =
    subject.cqMax <= 0 || subject.cqPass <= 0 || cq >= subject.cqPass;
  const mcqPassed =
    subject.mcqMax <= 0 || subject.mcqPass <= 0 || mcq >= subject.mcqPass;
  const practicalPassed =
    subject.practicalMax <= 0 ||
    subject.practicalPass <= 0 ||
    practical >= subject.practicalPass;

  const percentage = subject.fullMarks > 0 ? (total / subject.fullMarks) * 100 : 0;
  const totalPassed = subject.totalPass <= 0 || total >= subject.totalPass;

  const individualPassed =
    !excluded && cqPassed && mcqPassed && practicalPassed && totalPassed;
  const {grade, gp} = getGradeFromPercentage(percentage, individualPassed);

  return {
    subject,
    cq,
    mcq,
    practical,
    total,
    cqPassed,
    mcqPassed,
    practicalPassed,
    totalPassed,
    individualPassed,
    effectiveCqPassed: cqPassed,
    effectiveMcqPassed: mcqPassed,
    effectivePracticalPassed: practicalPassed,
    effectivePassed: individualPassed,
    percentage,
    grade,
    gp,
    excluded,
  };
}

export function evaluateStudent(
  student: StudentRecord,
  subjects: SubjectConfig[],
  combinedRules?: Record<string, CombinedGroupPassRule>,
): StudentComputedResult {
  const paperMap: Record<string, PaperEvaluation> = {};
  for (const subj of subjects) {
    paperMap[subj.id] = evaluateSinglePaper(subj, student);
  }

  const units: EvaluationUnit[] = [];
  const visitedGroupIds = new Set<string>();

  for (const subj of subjects) {
    const groupId = subj.combinedGroupId?.trim();
    if (groupId) {
      if (visitedGroupIds.has(groupId)) continue;
      visitedGroupIds.add(groupId);

      const groupSubjects = subjects.filter(
        (s) => s.combinedGroupId?.trim() === groupId,
      );
      const activePapers = groupSubjects
        .map((s) => paperMap[s.id])
        .filter((p) => !p.excluded);

      if (activePapers.length === 0) continue;

      if (activePapers.length === 1) {
        const p = activePapers[0];
        const failReasons: string[] = [];
        if (!p.cqPassed) failReasons.push('CQ');
        if (!p.mcqPassed) failReasons.push('MCQ');
        if (!p.practicalPassed) failReasons.push('ব্যবহারিক');
        if (!p.totalPassed && failReasons.length === 0) failReasons.push('মোট');

        units.push({
          unitId: p.subject.id,
          title: p.subject.name,
          isCombined: false,
          combinedPassMode: 'separate',
          isOptional: p.subject.isOptional,
          papers: [p],
          fullMarks: p.subject.fullMarks,
          obtainedMarks: p.total,
          percentage: p.percentage,
          passed: p.individualPassed,
          failReasons,
          grade: p.grade,
          gp: p.gp,
          optionalBonusGp: p.subject.isOptional ? Math.max(0, p.gp - 2.0) : 0,
        });
        continue;
      }

      const mode: CombinedPassMode =
        groupSubjects.find((s) => s.combinedPassMode)?.combinedPassMode ??
        'combined';
      const isOptional = groupSubjects.some((s) => s.isOptional);
      const title =
        groupSubjects.find((s) => s.combinedGroupName?.trim())?.combinedGroupName?.trim() ||
        groupSubjects.map((s) => s.name).join(' + ');

      const sumFullMarks = activePapers.reduce(
        (acc, p) => acc + p.subject.fullMarks,
        0,
      );
      const sumObtained = activePapers.reduce((acc, p) => acc + p.total, 0);
      const sumCq = activePapers.reduce((acc, p) => acc + p.cq, 0);
      const sumMcq = activePapers.reduce((acc, p) => acc + p.mcq, 0);
      const sumPrac = activePapers.reduce((acc, p) => acc + p.practical, 0);

      const sumCqMax = activePapers.reduce((acc, p) => acc + p.subject.cqMax, 0);
      const sumMcqMax = activePapers.reduce((acc, p) => acc + p.subject.mcqMax, 0);
      const sumPracMax = activePapers.reduce(
        (acc, p) => acc + p.subject.practicalMax,
        0,
      );

      const customRule = combinedRules?.[groupId];
      const targetCqPass =
        customRule !== undefined
          ? customRule.cqPass
          : activePapers.reduce((acc, p) => acc + p.subject.cqPass, 0);
      const targetMcqPass =
        customRule !== undefined
          ? customRule.mcqPass
          : activePapers.reduce((acc, p) => acc + p.subject.mcqPass, 0);
      const targetPracPass =
        customRule !== undefined
          ? customRule.practicalPass
          : activePapers.reduce((acc, p) => acc + p.subject.practicalPass, 0);
      const targetTotalPass =
        customRule !== undefined
          ? customRule.totalPass
          : activePapers.reduce((acc, p) => acc + p.subject.totalPass, 0);

      const percentage =
        sumFullMarks > 0 ? (sumObtained / sumFullMarks) * 100 : 0;

      const failReasons: string[] = [];
      let passed = true;

      if (mode === 'combined') {
        const combCqOk =
          sumCqMax <= 0 || targetCqPass <= 0 || sumCq >= targetCqPass;
        const combMcqOk =
          sumMcqMax <= 0 || targetMcqPass <= 0 || sumMcq >= targetMcqPass;
        const combPracOk =
          sumPracMax <= 0 || targetPracPass <= 0 || sumPrac >= targetPracPass;
        const combTotOk =
          targetTotalPass <= 0 || sumObtained >= targetTotalPass;

        if (!combCqOk) {
          passed = false;
          failReasons.push('যৌথ CQ');
        }
        if (!combMcqOk) {
          passed = false;
          failReasons.push('যৌথ MCQ');
        }
        if (!combPracOk) {
          passed = false;
          failReasons.push('যৌথ ব্যবহারিক');
        }
        if (!combTotOk) {
          passed = false;
          if (failReasons.length === 0) failReasons.push('যৌথ মোট');
        }

        const {grade: unitGrade, gp: unitGp} = getGradeFromPercentage(
          percentage,
          passed,
        );

        for (const p of activePapers) {
          p.effectiveCqPassed = combCqOk;
          p.effectiveMcqPassed = combMcqOk;
          p.effectivePracticalPassed = combPracOk;
          p.effectivePassed = passed;
          if (passed) {
            const singleG = getGradeFromPercentage(p.percentage, true);
            p.grade = singleG.grade;
            p.gp = singleG.gp;
          } else {
            p.grade = unitGrade;
            p.gp = unitGp;
          }
        }
      } else {
        for (const p of activePapers) {
          if (!p.individualPassed) {
            passed = false;
            failReasons.push(`${p.subject.name}`);
          }
        }
      }

      const {grade, gp} = getGradeFromPercentage(percentage, passed);
      units.push({
        unitId: `group:${groupId}`,
        title,
        isCombined: true,
        combinedPassMode: mode,
        isOptional,
        papers: activePapers,
        fullMarks: sumFullMarks,
        obtainedMarks: sumObtained,
        percentage,
        passed,
        failReasons,
        grade,
        gp,
        optionalBonusGp: isOptional ? Math.max(0, gp - 2.0) : 0,
      });
    } else {
      const p = paperMap[subj.id];
      if (!p || p.excluded) continue;
      const failReasons: string[] = [];
      if (!p.cqPassed) failReasons.push('CQ');
      if (!p.mcqPassed) failReasons.push('MCQ');
      if (!p.practicalPassed) failReasons.push('ব্যবহারিক');
      if (!p.totalPassed && failReasons.length === 0) failReasons.push('মোট');

      units.push({
        unitId: subj.id,
        title: subj.name,
        isCombined: false,
        combinedPassMode: 'separate',
        isOptional: subj.isOptional,
        papers: [p],
        fullMarks: subj.fullMarks,
        obtainedMarks: p.total,
        percentage: p.percentage,
        passed: p.individualPassed,
        failReasons,
        grade: p.grade,
        gp: p.gp,
        optionalBonusGp: subj.isOptional ? Math.max(0, p.gp - 2.0) : 0,
      });
    }
  }

  const compulsoryUnits = units.filter((u) => !u.isOptional);
  const optionalUnits = units.filter((u) => u.isOptional);

  const totalFullMarks = units.reduce((acc, u) => acc + u.fullMarks, 0);
  const totalObtainedMarks = units.reduce((acc, u) => acc + u.obtainedMarks, 0);

  const failedCompulsory = compulsoryUnits.filter((u) => !u.passed);
  const passed = compulsoryUnits.length > 0 && failedCompulsory.length === 0;

  const compulsoryGpSum = compulsoryUnits.reduce((acc, u) => acc + u.gp, 0);
  const optionalBonusGp = optionalUnits.reduce(
    (acc, u) => acc + u.optionalBonusGp,
    0,
  );

  const compulsoryCount = compulsoryUnits.length;
  const gpaWithoutOptional =
    passed && compulsoryCount > 0
      ? Math.min(5.0, Number((compulsoryGpSum / compulsoryCount).toFixed(2)))
      : 0.0;

  const rawFinalGpa =
    passed && compulsoryCount > 0
      ? (compulsoryGpSum + optionalBonusGp) / compulsoryCount
      : 0.0;

  const finalGpa = passed
    ? Math.min(5.0, Number(rawFinalGpa.toFixed(2)))
    : 0.0;

  const finalGrade = getGradeFromGpa(finalGpa, passed);

  return {
    student,
    units,
    paperMap,
    totalFullMarks,
    totalObtainedMarks,
    compulsoryCount,
    compulsoryGpSum,
    optionalBonusGp,
    gpaWithoutOptional,
    finalGpa,
    finalGrade,
    passed,
    failedUnitsCount: failedCompulsory.length,
    failedSubjectNames: failedCompulsory.map((u) => u.title),
    meritPosition: null,
  };
}

export function evaluateWorkspaceResults(
  workspace: ClassWorkspace,
  sectionFilter?: string,
): StudentComputedResult[] {
  const filteredStudents =
    workspace.useSections && sectionFilter && sectionFilter !== 'ALL'
      ? workspace.students.filter((s) => s.section === sectionFilter)
      : workspace.students;

  const evaluated = filteredStudents.map((s) =>
    evaluateStudent(s, workspace.subjects, workspace.combinedRules),
  );

  const useGpaRank = workspace.gradeDisplayMode === 'all';
  const allMeritMode = workspace.gradeDisplayMode === 'none_all_merit';

  const getFailTier = (r: StudentComputedResult): number =>
    r.passed ? 0 : Math.max(1, r.failedUnitsCount);

  const rankable = allMeritMode
    ? [...evaluated]
    : evaluated.filter((r) => r.passed);

  rankable.sort((a, b) => {
    if (allMeritMode) {
      const failA = getFailTier(a);
      const failB = getFailTier(b);
      if (failA !== failB) {
        return failA - failB;
      }
    }
    if (useGpaRank && b.finalGpa !== a.finalGpa) {
      return b.finalGpa - a.finalGpa;
    }
    if (b.totalObtainedMarks !== a.totalObtainedMarks) {
      return b.totalObtainedMarks - a.totalObtainedMarks;
    }
    return a.student.roll - b.student.roll;
  });

  let currentRank = 0;
  let prevFailTier = -1;
  let prevGpa = -1;
  let prevTotal = -1;

  rankable.forEach((res, idx) => {
    const failTierKey = allMeritMode ? getFailTier(res) : 0;
    const gpaKey = useGpaRank ? res.finalGpa : 0;
    if (
      failTierKey !== prevFailTier ||
      gpaKey !== prevGpa ||
      res.totalObtainedMarks !== prevTotal
    ) {
      currentRank = idx + 1;
      prevFailTier = failTierKey;
      prevGpa = gpaKey;
      prevTotal = res.totalObtainedMarks;
    }
    res.meritPosition = currentRank;
  });

  return evaluated.sort((a, b) => a.student.roll - b.student.roll);
}
