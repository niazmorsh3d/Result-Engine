import {createDefaultWorkspace, createInitialStore} from '../data/presets';
import type {
  AppStoreData,
  ClassLevel,
  ClassWorkspace,
  GradeDisplayMode,
  StudentMark,
  StudentRecord,
} from '../types/result';

const CLASS_ORDER: ClassLevel[] = ['6', '7', '8', '9', '10'];

export interface BackupPreviewInfo {
  isSingleClass: boolean;
  singleClassId?: ClassLevel;
  exportedAt?: number;
  classes: Array<{
    classId: ClassLevel;
    schoolName: string;
    examName: string;
    studentsCount: number;
    subjectsCount: number;
    updatedAt: number;
  }>;
  parsedStore: Partial<AppStoreData>;
}

function normalizeGradeMode(
  rawMode: unknown,
  legacyShow: boolean,
): GradeDisplayMode {
  if (rawMode === 'all' || rawMode === 'none_all_merit' || rawMode === 'none') {
    return rawMode;
  }
  if (rawMode === 'only_f') {
    return 'none';
  }
  return legacyShow ? 'all' : 'none';
}

function normalizeWorkspacePartial(
  c: ClassLevel,
  rawWs: Partial<ClassWorkspace>,
): ClassWorkspace {
  const defaultsWs = createDefaultWorkspace(c);
  const legacyShow = rawWs.showGpaAndGrade ?? defaultsWs.showGpaAndGrade;
  const mode = normalizeGradeMode(rawWs.gradeDisplayMode, legacyShow);

  return {
    ...defaultsWs,
    ...rawWs,
    schoolEstablished: rawWs.schoolEstablished ?? defaultsWs.schoolEstablished,
    schoolEiin: rawWs.schoolEiin ?? defaultsWs.schoolEiin,
    schoolPhone: rawWs.schoolPhone ?? defaultsWs.schoolPhone,
    useSections: rawWs.useSections ?? defaultsWs.useSections,
    showGpaAndGrade: mode === 'all',
    gradeDisplayMode: mode,
    combinedRules: {
      ...defaultsWs.combinedRules,
      ...(rawWs.combinedRules || {}),
    },
    subjects: Array.isArray(rawWs.subjects) ? rawWs.subjects : defaultsWs.subjects,
    students: Array.isArray(rawWs.students) ? rawWs.students : [],
    sections:
      Array.isArray(rawWs.sections) && rawWs.sections.length > 0
        ? rawWs.sections
        : defaultsWs.sections,
    classId: c,
  };
}

export function parseBackupFileText(text: string): BackupPreviewInfo | null {
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    if (!raw || typeof raw !== 'object') return null;

    // Format 1: Single-class sync package { format: 'result-engine-class-v1', classId, workspace, exportedAt }
    if (
      raw.workspace &&
      typeof raw.workspace === 'object' &&
      typeof raw.classId === 'string' &&
      CLASS_ORDER.includes(raw.classId as ClassLevel)
    ) {
      const c = raw.classId as ClassLevel;
      const ws = normalizeWorkspacePartial(
        c,
        raw.workspace as Partial<ClassWorkspace>,
      );
      return {
        isSingleClass: true,
        singleClassId: c,
        exportedAt: typeof raw.exportedAt === 'number' ? raw.exportedAt : ws.updatedAt,
        classes: [
          {
            classId: c,
            schoolName: ws.schoolName,
            examName: ws.examName,
            studentsCount: ws.students.length,
            subjectsCount: ws.subjects.length,
            updatedAt: ws.updatedAt,
          },
        ],
        parsedStore: {[c]: ws},
      };
    }

    // Format 2: Full store backup (wrapped { store, exportedAt } or direct { '6': ..., '7': ... })
    const storeSource = (
      raw.store && typeof raw.store === 'object' ? raw.store : raw
    ) as Partial<AppStoreData>;

    const matchedClasses: BackupPreviewInfo['classes'] = [];
    const parsedStore: Partial<AppStoreData> = {};

    for (const c of CLASS_ORDER) {
      const candidate = storeSource[c];
      if (candidate && Array.isArray(candidate.subjects)) {
        const ws = normalizeWorkspacePartial(c, candidate);
        parsedStore[c] = ws;
        matchedClasses.push({
          classId: c,
          schoolName: ws.schoolName,
          examName: ws.examName,
          studentsCount: ws.students.length,
          subjectsCount: ws.subjects.length,
          updatedAt: ws.updatedAt,
        });
      }
    }

    if (matchedClasses.length === 0) return null;

    return {
      isSingleClass: false,
      exportedAt:
        typeof raw.exportedAt === 'number'
          ? raw.exportedAt
          : Math.max(...matchedClasses.map((x) => x.updatedAt || 0)),
      classes: matchedClasses,
      parsedStore,
    };
  } catch {
    return null;
  }
}

function mergeMark(
  localMark: StudentMark | undefined,
  incomingMark: StudentMark | undefined,
  preferIncomingOnConflict: boolean,
): StudentMark | undefined {
  if (!localMark) return incomingMark ? {...incomingMark} : undefined;
  if (!incomingMark) return {...localMark};

  const pickVal = (
    a: number | null | undefined,
    b: number | null | undefined,
  ): number | null => {
    const hasA = a !== null && a !== undefined;
    const hasB = b !== null && b !== undefined;
    if (hasA && !hasB) return a;
    if (!hasA && hasB) return b;
    if (hasA && hasB) return preferIncomingOnConflict ? b : a;
    return null;
  };

  return {
    cq: pickVal(localMark.cq, incomingMark.cq),
    mcq: pickVal(localMark.mcq, incomingMark.mcq),
    practical: pickVal(localMark.practical, incomingMark.practical),
    excluded: preferIncomingOnConflict
      ? (incomingMark.excluded ?? localMark.excluded)
      : (localMark.excluded ?? incomingMark.excluded),
  };
}

function mergeStudents(
  localStudents: StudentRecord[],
  incomingStudents: StudentRecord[],
  useSections: boolean,
  preferIncomingOnConflict: boolean,
): {merged: StudentRecord[]; addedCount: number; updatedCount: number} {
  const result = localStudents.map((s) => ({
    ...s,
    marks: {...s.marks},
  }));
  let addedCount = 0;
  let updatedCount = 0;

  for (const inc of incomingStudents) {
    let idx = result.findIndex((s) => s.id === inc.id);
    if (idx < 0) {
      idx = result.findIndex((s) =>
        useSections
          ? s.roll === inc.roll && s.section === inc.section
          : s.roll === inc.roll,
      );
    }

    if (idx < 0) {
      result.push({
        ...inc,
        marks: {...inc.marks},
      });
      addedCount++;
      continue;
    }

    const existing = result[idx];
    const allSubjIds = new Set([
      ...Object.keys(existing.marks || {}),
      ...Object.keys(inc.marks || {}),
    ]);
    const mergedMarks: Record<string, StudentMark> = {};
    for (const sid of allSubjIds) {
      const m = mergeMark(
        existing.marks?.[sid],
        inc.marks?.[sid],
        preferIncomingOnConflict,
      );
      if (m) mergedMarks[sid] = m;
    }

    result[idx] = {
      ...existing,
      name: preferIncomingOnConflict
        ? inc.name || existing.name
        : existing.name || inc.name,
      section: preferIncomingOnConflict
        ? inc.section || existing.section
        : existing.section || inc.section,
      remarks: preferIncomingOnConflict
        ? inc.remarks || existing.remarks
        : existing.remarks || inc.remarks,
      marks: mergedMarks,
    };
    updatedCount++;
  }

  return {
    merged: result.sort((a, b) => a.roll - b.roll),
    addedCount,
    updatedCount,
  };
}

export function mergeWorkspace(
  localWs: ClassWorkspace,
  incomingWs: ClassWorkspace,
): {
  workspace: ClassWorkspace;
  addedStudents: number;
  updatedStudents: number;
} {
  const incomingIsNewer = (incomingWs.updatedAt || 0) >= (localWs.updatedAt || 0);

  // Merge subjects cleanly (preserving local + adding missing from incoming, updating rules if newer)
  const subjectMap = new Map(localWs.subjects.map((s) => [s.id, s]));
  for (const s of incomingWs.subjects) {
    if (!subjectMap.has(s.id) || incomingIsNewer) {
      subjectMap.set(s.id, s);
    }
  }

  // Merge sections cleanly
  const sectionSet = new Set([...localWs.sections, ...incomingWs.sections]);

  // Merge students and per-subject marks
  const {merged, addedCount, updatedCount} = mergeStudents(
    localWs.students,
    incomingWs.students,
    localWs.useSections || incomingWs.useSections,
    incomingIsNewer,
  );

  // Keep current device data if incoming class had 0 students while local already has students
  const shouldAdoptMeta =
    incomingWs.students.length > 0 &&
    (localWs.students.length === 0 || incomingIsNewer);

  const baseMeta = shouldAdoptMeta ? incomingWs : localWs;

  return {
    workspace: {
      ...baseMeta,
      classId: localWs.classId,
      sections: Array.from(sectionSet),
      subjects: Array.from(subjectMap.values()),
      students: merged,
      combinedRules: {
        ...localWs.combinedRules,
        ...incomingWs.combinedRules,
      },
      updatedAt: Date.now(),
    },
    addedStudents: addedCount,
    updatedStudents: updatedCount,
  };
}

export function applyBackupImport(
  currentStore: AppStoreData,
  preview: BackupPreviewInfo,
  mode: 'merge' | 'replace',
): {
  nextStore: AppStoreData;
  classesTouched: number;
  addedStudents: number;
  updatedStudents: number;
} {
  const baseDefaults = createInitialStore();
  const nextStore: AppStoreData = {...currentStore};
  let classesTouched = 0;
  let addedStudents = 0;
  let updatedStudents = 0;

  for (const c of CLASS_ORDER) {
    const incomingWs = preview.parsedStore[c];
    if (!incomingWs) continue;
    classesTouched++;

    if (mode === 'replace') {
      nextStore[c] = {
        ...baseDefaults[c],
        ...incomingWs,
        classId: c,
        updatedAt: Date.now(),
      };
      addedStudents += incomingWs.students.length;
    } else {
      const merged = mergeWorkspace(currentStore[c], incomingWs);
      nextStore[c] = merged.workspace;
      addedStudents += merged.addedStudents;
      updatedStudents += merged.updatedStudents;
    }
  }

  return {nextStore, classesTouched, addedStudents, updatedStudents};
}
