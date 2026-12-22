import type {
  AppStoreData,
  ClassLevel,
  ClassWorkspace,
  StudentRecord,
  SubjectConfig,
} from '../types/result';

function makeJuniorSubjects(classId: ClassLevel): SubjectConfig[] {
  const prefix = `c${classId}`;
  return [
    {
      id: `${prefix}_ban1`,
      code: '101',
      name: 'বাংলা ১ম পত্র',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
      combinedGroupId: 'bangla',
      combinedGroupName: 'বাংলা (১ম ও ২য় পত্র)',
      combinedPassMode: 'combined',
    },
    {
      id: `${prefix}_ban2`,
      code: '102',
      name: 'বাংলা ২য় পত্র',
      fullMarks: 50,
      cqMax: 35,
      cqPass: 12,
      mcqMax: 15,
      mcqPass: 5,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 17,
      isOptional: false,
      combinedGroupId: 'bangla',
      combinedGroupName: 'বাংলা (১ম ও ২য় পত্র)',
      combinedPassMode: 'combined',
    },
    {
      id: `${prefix}_eng1`,
      code: '107',
      name: 'ইংরেজি ১ম পত্র',
      fullMarks: 100,
      cqMax: 100,
      cqPass: 33,
      mcqMax: 0,
      mcqPass: 0,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
      combinedGroupId: 'english',
      combinedGroupName: 'ইংরেজি (১ম ও ২য় পত্র)',
      combinedPassMode: 'combined',
    },
    {
      id: `${prefix}_eng2`,
      code: '108',
      name: 'ইংরেজি ২য় পত্র',
      fullMarks: 50,
      cqMax: 50,
      cqPass: 17,
      mcqMax: 0,
      mcqPass: 0,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 17,
      isOptional: false,
      combinedGroupId: 'english',
      combinedGroupName: 'ইংরেজি (১ম ও ২য় পত্র)',
      combinedPassMode: 'combined',
    },
    {
      id: `${prefix}_math`,
      code: '109',
      name: 'গণিত',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
    {
      id: `${prefix}_sci`,
      code: '127',
      name: 'বিজ্ঞান',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
    {
      id: `${prefix}_bgs`,
      code: '150',
      name: 'বাংলাদেশ ও বিশ্বপরিচয়',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
    {
      id: `${prefix}_ict`,
      code: '154',
      name: 'তথ্য ও যোগাযোগ প্রযুক্তি',
      fullMarks: 50,
      cqMax: 25,
      cqPass: 8,
      mcqMax: 15,
      mcqPass: 5,
      practicalMax: 10,
      practicalPass: 4,
      totalPass: 17,
      isOptional: false,
    },
    {
      id: `${prefix}_rel`,
      code: '111',
      name: 'ধর্ম ও নৈতিক শিক্ষা',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
    {
      id: `${prefix}_agri`,
      code: '134',
      name: 'কৃষি শিক্ষা (ঐচ্ছিক)',
      fullMarks: 100,
      cqMax: 50,
      cqPass: 17,
      mcqMax: 25,
      mcqPass: 8,
      practicalMax: 25,
      practicalPass: 8,
      totalPass: 33,
      isOptional: true,
    },
  ];
}

export type SeniorGroupPreset = 'science' | 'humanities' | 'business';

export function makeSeniorSubjects(
  classId: ClassLevel,
  group: SeniorGroupPreset = 'science',
): SubjectConfig[] {
  const prefix = `c${classId}`;
  const common: SubjectConfig[] = [
    {
      id: `${prefix}_ban1`,
      code: '101',
      name: 'বাংলা ১ম পত্র',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
      combinedGroupId: 'bangla',
      combinedGroupName: 'বাংলা (১ম ও ২য় পত্র)',
      combinedPassMode: 'combined',
    },
    {
      id: `${prefix}_ban2`,
      code: '102',
      name: 'বাংলা ২য় পত্র',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
      combinedGroupId: 'bangla',
      combinedGroupName: 'বাংলা (১ম ও ২য় পত্র)',
      combinedPassMode: 'combined',
    },
    {
      id: `${prefix}_eng1`,
      code: '107',
      name: 'ইংরেজি ১ম পত্র',
      fullMarks: 100,
      cqMax: 100,
      cqPass: 33,
      mcqMax: 0,
      mcqPass: 0,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
      combinedGroupId: 'english',
      combinedGroupName: 'ইংরেজি (১ম ও ২য় পত্র)',
      combinedPassMode: 'combined',
    },
    {
      id: `${prefix}_eng2`,
      code: '108',
      name: 'ইংরেজি ২য় পত্র',
      fullMarks: 100,
      cqMax: 100,
      cqPass: 33,
      mcqMax: 0,
      mcqPass: 0,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
      combinedGroupId: 'english',
      combinedGroupName: 'ইংরেজি (১ম ও ২য় পত্র)',
      combinedPassMode: 'combined',
    },
    {
      id: `${prefix}_math`,
      code: '109',
      name: 'গণিত',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
    {
      id: `${prefix}_ict`,
      code: '154',
      name: 'তথ্য ও যোগাযোগ প্রযুক্তি',
      fullMarks: 50,
      cqMax: 0,
      cqPass: 0,
      mcqMax: 25,
      mcqPass: 8,
      practicalMax: 25,
      practicalPass: 9,
      totalPass: 17,
      isOptional: false,
    },
    {
      id: `${prefix}_rel`,
      code: '111',
      name: 'ধর্ম ও নৈতিক শিক্ষা',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
  ];

  if (group === 'science') {
    return [
      ...common,
      {
        id: `${prefix}_bgs`,
        code: '150',
        name: 'বাংলাদেশ ও বিশ্বপরিচয়',
        fullMarks: 100,
        cqMax: 70,
        cqPass: 23,
        mcqMax: 30,
        mcqPass: 10,
        practicalMax: 0,
        practicalPass: 0,
        totalPass: 33,
        isOptional: false,
      },
      {
        id: `${prefix}_phy`,
        code: '136',
        name: 'পদার্থবিজ্ঞান',
        fullMarks: 100,
        cqMax: 50,
        cqPass: 17,
        mcqMax: 25,
        mcqPass: 8,
        practicalMax: 25,
        practicalPass: 8,
        totalPass: 33,
        isOptional: false,
      },
      {
        id: `${prefix}_chem`,
        code: '137',
        name: 'রসায়ন',
        fullMarks: 100,
        cqMax: 50,
        cqPass: 17,
        mcqMax: 25,
        mcqPass: 8,
        practicalMax: 25,
        practicalPass: 8,
        totalPass: 33,
        isOptional: false,
      },
      {
        id: `${prefix}_bio`,
        code: '138',
        name: 'জীববিজ্ঞান',
        fullMarks: 100,
        cqMax: 50,
        cqPass: 17,
        mcqMax: 25,
        mcqPass: 8,
        practicalMax: 25,
        practicalPass: 8,
        totalPass: 33,
        isOptional: false,
      },
      {
        id: `${prefix}_hmath`,
        code: '126',
        name: 'উচ্চতর গণিত (৪র্থ বিষয়)',
        fullMarks: 100,
        cqMax: 50,
        cqPass: 17,
        mcqMax: 25,
        mcqPass: 8,
        practicalMax: 25,
        practicalPass: 8,
        totalPass: 33,
        isOptional: true,
      },
    ];
  }

  if (group === 'humanities') {
    return [
      ...common,
      {
        id: `${prefix}_gsci`,
        code: '127',
        name: 'বিজ্ঞান',
        fullMarks: 100,
        cqMax: 70,
        cqPass: 23,
        mcqMax: 30,
        mcqPass: 10,
        practicalMax: 0,
        practicalPass: 0,
        totalPass: 33,
        isOptional: false,
      },
      {
        id: `${prefix}_hist`,
        code: '153',
        name: 'বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা',
        fullMarks: 100,
        cqMax: 70,
        cqPass: 23,
        mcqMax: 30,
        mcqPass: 10,
        practicalMax: 0,
        practicalPass: 0,
        totalPass: 33,
        isOptional: false,
      },
      {
        id: `${prefix}_geo`,
        code: '110',
        name: 'ভূগোল ও পরিবেশ',
        fullMarks: 100,
        cqMax: 70,
        cqPass: 23,
        mcqMax: 30,
        mcqPass: 10,
        practicalMax: 0,
        practicalPass: 0,
        totalPass: 33,
        isOptional: false,
      },
      {
        id: `${prefix}_civ`,
        code: '140',
        name: 'পৌরনীতি ও নাগরিকতা',
        fullMarks: 100,
        cqMax: 70,
        cqPass: 23,
        mcqMax: 30,
        mcqPass: 10,
        practicalMax: 0,
        practicalPass: 0,
        totalPass: 33,
        isOptional: false,
      },
      {
        id: `${prefix}_agri`,
        code: '134',
        name: 'কৃষি শিক্ষা (৪র্থ বিষয়)',
        fullMarks: 100,
        cqMax: 50,
        cqPass: 17,
        mcqMax: 25,
        mcqPass: 8,
        practicalMax: 25,
        practicalPass: 8,
        totalPass: 33,
        isOptional: true,
      },
    ];
  }

  // business
  return [
    ...common,
    {
      id: `${prefix}_gsci`,
      code: '127',
      name: 'বিজ্ঞান',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
    {
      id: `${prefix}_acc`,
      code: '146',
      name: 'হিসাববিজ্ঞান',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
    {
      id: `${prefix}_fin`,
      code: '152',
      name: 'ফিন্যান্স ও ব্যাংকিং',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
    {
      id: `${prefix}_bus`,
      code: '143',
      name: 'ব্যবসায় উদ্যোগ',
      fullMarks: 100,
      cqMax: 70,
      cqPass: 23,
      mcqMax: 30,
      mcqPass: 10,
      practicalMax: 0,
      practicalPass: 0,
      totalPass: 33,
      isOptional: false,
    },
    {
      id: `${prefix}_agri`,
      code: '134',
      name: 'কৃষি শিক্ষা (৪র্থ বিষয়)',
      fullMarks: 100,
      cqMax: 50,
      cqPass: 17,
      mcqMax: 25,
      mcqPass: 8,
      practicalMax: 25,
      practicalPass: 8,
      totalPass: 33,
      isOptional: true,
    },
  ];
}

export function getPresetSubjects(classId: ClassLevel): SubjectConfig[] {
  if (classId === '6' || classId === '7' || classId === '8') {
    return makeJuniorSubjects(classId);
  }
  return makeSeniorSubjects(classId, 'science');
}

export function buildDefaultCombinedRules(
  subjects: SubjectConfig[],
): Record<string, {cqPass: number; mcqPass: number; practicalPass: number; totalPass: number}> {
  const rules: Record<
    string,
    {cqPass: number; mcqPass: number; practicalPass: number; totalPass: number}
  > = {};
  for (const s of subjects) {
    const gid = s.combinedGroupId?.trim();
    if (!gid) continue;
    if (!rules[gid]) {
      rules[gid] = {cqPass: 0, mcqPass: 0, practicalPass: 0, totalPass: 0};
    }
    rules[gid].cqPass += s.cqPass || 0;
    rules[gid].mcqPass += s.mcqPass || 0;
    rules[gid].practicalPass += s.practicalPass || 0;
    rules[gid].totalPass += s.totalPass || 0;
  }
  return rules;
}

export function createDefaultWorkspace(classId: ClassLevel): ClassWorkspace {
  const subjects = getPresetSubjects(classId);
  return {
    classId,
    schoolName: 'প্রগতি আদর্শ উচ্চ বিদ্যালয়',
    schoolAddress: 'ঢাকা, বাংলাদেশ',
    schoolEstablished: '১৯৯৮',
    schoolEiin: '108245',
    schoolPhone: '01700-000000',
    examName: 'বার্ষিক পরীক্ষা ২০২৬',
    academicYear: '২০২৬',
    sections: ['ক', 'খ'],
    useSections: true,
    showGpaAndGrade: true,
    gradeDisplayMode: 'all',
    combinedRules: buildDefaultCombinedRules(subjects),
    subjects,
    students: [],
    useBengaliDigits: false,
    updatedAt: Date.now(),
  };
}

export function createInitialStore(): AppStoreData {
  return {
    '6': createDefaultWorkspace('6'),
    '7': createDefaultWorkspace('7'),
    '8': createDefaultWorkspace('8'),
    '9': createDefaultWorkspace('9'),
    '10': createDefaultWorkspace('10'),
  };
}

const SAMPLE_PROFILES = [
  {roll: 1, name: 'তানভীর আহমেদ', section: 'ক', ratio: 0.88, failMcq: false},
  {roll: 2, name: 'নুসরাত জাহান মিম', section: 'ক', ratio: 0.83, failMcq: false},
  {roll: 3, name: 'রাফিউজ্জামান চৌধুরী', section: 'ক', ratio: 0.75, failMcq: false},
  {roll: 4, name: 'সাদিয়া আফরিন', section: 'ক', ratio: 0.67, failMcq: false},
  {roll: 5, name: 'মেহেদী হাসান', section: 'ক', ratio: 0.56, failMcq: true},
  {roll: 6, name: 'ফারহানা ইয়াসমিন', section: 'খ', ratio: 0.91, failMcq: false},
  {roll: 7, name: 'আরিফুল ইসলাম', section: 'খ', ratio: 0.62, failMcq: false},
  {roll: 8, name: 'সুমাইয়া আক্তার', section: 'খ', ratio: 0.79, failMcq: false},
];

export function generateSampleStudents(
  subjects: SubjectConfig[],
  sections: string[],
): StudentRecord[] {
  const secA = sections[0] || 'ক';
  const secB = sections[1] || secA;

  return SAMPLE_PROFILES.map((profile, idx) => {
    const marks: StudentRecord['marks'] = {};
    subjects.forEach((subj, sIdx) => {
      const jitter = ((idx + sIdx) % 5) * 0.02 - 0.03;
      const effRatio = Math.min(0.96, Math.max(0.38, profile.ratio + jitter));

      let cq = subj.cqMax > 0 ? Math.round(subj.cqMax * effRatio) : null;
      let mcq = subj.mcqMax > 0 ? Math.round(subj.mcqMax * effRatio) : null;
      let practical =
        subj.practicalMax > 0
          ? Math.min(subj.practicalMax, Math.round(subj.practicalMax * Math.min(0.96, effRatio + 0.08)))
          : null;

      // Make student #5 realistically fail MCQ in 1 compulsory subject to demonstrate pass/fail rule
      if (profile.failMcq && !subj.isOptional && sIdx === 4 && subj.mcqMax > 0) {
        mcq = Math.max(0, subj.mcqPass - 3);
      }

      // Make student #4 fail optional 4th subject to prove overall result stays PASS
      if (profile.roll === 4 && subj.isOptional && subj.cqMax > 0) {
        cq = Math.max(0, subj.cqPass - 5);
      }

      marks[subj.id] = {cq, mcq, practical};
    });

    return {
      id: `stu_${Date.now()}_${profile.roll}`,
      roll: profile.roll,
      name: profile.name,
      section: profile.section === 'খ' ? secB : secA,
      marks,
      remarks: profile.failMcq ? 'অধ্যয়নে আরও মনোযোগী হওয়া প্রয়োজন' : 'সন্তোষজনক অগ্রগতি',
    };
  });
}
