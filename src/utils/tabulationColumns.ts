import type {SubjectConfig} from '../types/result';

export interface CombinedGroupColumnInfo {
  groupId: string;
  groupName: string;
  subjectIds: string[];
  fullMarks: number;
}

export interface TabulationSubjectBlock {
  subject: SubjectConfig;
  /** True when the subject has 2+ active parts (CQ, MCQ, Practical) and needs a paper-level total column */
  showPaperTotalCol: boolean;
  /** If this subject is the final paper of a combined group, attach the combined summary column immediately after it */
  trailingCombinedGroup?: CombinedGroupColumnInfo;
}

export function hasMultipleMarkParts(subj: SubjectConfig): boolean {
  const parts =
    (subj.cqMax > 0 ? 1 : 0) +
    (subj.mcqMax > 0 ? 1 : 0) +
    (subj.practicalMax > 0 ? 1 : 0);
  return parts > 1;
}

export function buildTabulationBlocks(
  subjects: SubjectConfig[],
): TabulationSubjectBlock[] {
  const groupMap = new Map<string, SubjectConfig[]>();
  for (const s of subjects) {
    const gid = s.combinedGroupId?.trim();
    if (!gid) continue;
    const list = groupMap.get(gid) || [];
    list.push(s);
    groupMap.set(gid, list);
  }

  return subjects.map((subj) => {
    const showPaperTotalCol = hasMultipleMarkParts(subj);
    const gid = subj.combinedGroupId?.trim();
    if (!gid) return {subject: subj, showPaperTotalCol};

    const groupSubjects = groupMap.get(gid) || [];
    if (groupSubjects.length < 2) return {subject: subj, showPaperTotalCol};

    const isLastInGroup = groupSubjects[groupSubjects.length - 1]?.id === subj.id;
    if (!isLastInGroup) return {subject: subj, showPaperTotalCol};

    const groupName =
      groupSubjects.find((s) => s.combinedGroupName?.trim())?.combinedGroupName?.trim() ||
      groupSubjects.map((s) => s.name).join(' + ');

    return {
      subject: subj,
      showPaperTotalCol,
      trailingCombinedGroup: {
        groupId: gid,
        groupName,
        subjectIds: groupSubjects.map((s) => s.id),
        fullMarks: groupSubjects.reduce((acc, s) => acc + s.fullMarks, 0),
      },
    };
  });
}
