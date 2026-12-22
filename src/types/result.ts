export type ClassLevel = '6' | '7' | '8' | '9' | '10';

export type CombinedPassMode = 'combined' | 'separate';

export type GradeDisplayMode = 'all' | 'none_all_merit' | 'none';

export type LetterGrade = 'A+' | 'A' | 'A-' | 'B' | 'C' | 'D' | 'F';

export interface CombinedGroupPassRule {
  cqPass: number;
  mcqPass: number;
  practicalPass: number;
  totalPass: number;
}

export interface SubjectConfig {
  id: string;
  code: string;
  name: string;
  fullMarks: number;
  cqMax: number;
  cqPass: number;
  mcqMax: number;
  mcqPass: number;
  practicalMax: number;
  practicalPass: number;
  totalPass: number;
  isOptional: boolean;
  combinedGroupId?: string;
  combinedGroupName?: string;
  combinedPassMode?: CombinedPassMode;
}

export interface StudentMark {
  cq: number | null;
  mcq: number | null;
  practical: number | null;
  excluded?: boolean;
}

export interface StudentRecord {
  id: string;
  roll: number;
  name: string;
  section: string;
  marks: Record<string, StudentMark>;
  remarks?: string;
}

export interface ClassWorkspace {
  classId: ClassLevel;
  schoolName: string;
  schoolAddress: string;
  schoolEstablished: string;
  schoolEiin: string;
  schoolPhone: string;
  examName: string;
  academicYear: string;
  sections: string[];
  useSections: boolean;
  showGpaAndGrade: boolean;
  gradeDisplayMode: GradeDisplayMode;
  combinedRules: Record<string, CombinedGroupPassRule>;
  subjects: SubjectConfig[];
  students: StudentRecord[];
  useBengaliDigits: boolean;
  updatedAt: number;
}

export interface PaperEvaluation {
  subject: SubjectConfig;
  cq: number;
  mcq: number;
  practical: number;
  total: number;
  cqPassed: boolean;
  mcqPassed: boolean;
  practicalPassed: boolean;
  totalPassed: boolean;
  individualPassed: boolean;
  effectiveCqPassed: boolean;
  effectiveMcqPassed: boolean;
  effectivePracticalPassed: boolean;
  effectivePassed: boolean;
  percentage: number;
  grade: LetterGrade;
  gp: number;
  excluded: boolean;
}

export interface EvaluationUnit {
  unitId: string;
  title: string;
  isCombined: boolean;
  combinedPassMode: CombinedPassMode;
  isOptional: boolean;
  papers: PaperEvaluation[];
  fullMarks: number;
  obtainedMarks: number;
  percentage: number;
  passed: boolean;
  failReasons: string[];
  grade: LetterGrade;
  gp: number;
  optionalBonusGp: number;
}

export interface StudentComputedResult {
  student: StudentRecord;
  units: EvaluationUnit[];
  paperMap: Record<string, PaperEvaluation>;
  totalFullMarks: number;
  totalObtainedMarks: number;
  compulsoryCount: number;
  compulsoryGpSum: number;
  optionalBonusGp: number;
  gpaWithoutOptional: number;
  finalGpa: number;
  finalGrade: LetterGrade;
  passed: boolean;
  failedUnitsCount: number;
  failedSubjectNames: string[];
  meritPosition: number | null;
}

export type AppStoreData = Record<ClassLevel, ClassWorkspace>;
