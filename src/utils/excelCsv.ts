import type {
  ClassWorkspace,
  StudentComputedResult,
  StudentRecord,
  SubjectConfig,
} from '../types/result';
import {saveBlobFile} from './fileDownload';
import {CLASS_LABELS, formatNumber, formatOrdinalBn} from './gradingEngine';
import {buildTabulationBlocks} from './tabulationColumns';

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet1';
}

export async function downloadTemplateWorkbook(
  workspace: ClassWorkspace,
  format: 'xlsx' | 'csv',
): Promise<void> {
  const XLSX = await import('xlsx');
  const headers: string[] = workspace.useSections
    ? ['Roll', 'Name', 'Section']
    : ['Roll', 'Name'];
  const sampleRow: (string | number)[] = workspace.useSections
    ? [1, 'নমুনা শিক্ষার্থী', workspace.sections[0] || 'ক']
    : [1, 'নমুনা শিক্ষার্থী'];

  for (const subj of workspace.subjects) {
    if (subj.cqMax > 0) {
      headers.push(`${subj.name} [CQ]`);
      sampleRow.push(Math.round(subj.cqMax * 0.75));
    }
    if (subj.mcqMax > 0) {
      headers.push(`${subj.name} [MCQ]`);
      sampleRow.push(Math.round(subj.mcqMax * 0.75));
    }
    if (subj.practicalMax > 0) {
      headers.push(`${subj.name} [Practical]`);
      sampleRow.push(Math.round(subj.practicalMax * 0.8));
    }
  }

  const ws = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    await saveBlobFile(
      blob,
      `template_class_${workspace.classId}.csv`,
      'text/csv',
    );
  } else {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      ws,
      sanitizeSheetName(CLASS_LABELS[workspace.classId] || 'Template'),
    );
    const out = XLSX.write(wb, {bookType: 'xlsx', type: 'array'});
    const blob = new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await saveBlobFile(
      blob,
      `template_class_${workspace.classId}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  }
}

export async function exportTabulationExcelOrCsv(
  workspace: ClassWorkspace,
  results: StudentComputedResult[],
  format: 'xlsx' | 'csv',
): Promise<void> {
  const XLSX = await import('xlsx');
  const bn = workspace.useBengaliDigits;
  const mode = workspace.gradeDisplayMode;
  const showAllGrades = mode === 'all';
  const showSec = workspace.useSections;
  const blocks = buildTabulationBlocks(workspace.subjects);

  const headers: string[] = showSec
    ? ['রোল', 'শিক্ষার্থীর নাম', 'শাখা']
    : ['রোল', 'শিক্ষার্থীর নাম'];

  for (const block of blocks) {
    const subj = block.subject;
    if (block.showPaperTotalCol) {
      if (subj.cqMax > 0) headers.push(`${subj.name} (CQ)`);
      if (subj.mcqMax > 0) headers.push(`${subj.name} (MCQ)`);
      if (subj.practicalMax > 0) headers.push(`${subj.name} (Prac)`);
      headers.push(`${subj.name} (মোট)`);
    } else {
      headers.push(subj.name);
    }
    if (showAllGrades && !subj.combinedGroupId) {
      headers.push(`${subj.name} (গ্রেড)`);
    }
    if (block.trailingCombinedGroup) {
      headers.push(`${block.trailingCombinedGroup.groupName} (যৌথ মোট)`);
      if (showAllGrades) {
        headers.push(`${block.trailingCombinedGroup.groupName} (গ্রেড)`);
      }
    }
  }

  headers.push('সর্বমোট নম্বর');
  if (showAllGrades) {
    headers.push('৪র্থ বিষয় বোনাস', 'GPA', 'লেটার গ্রেড');
  }
  headers.push('ফলাফল', 'মেধাক্রম');

  const rows = results.map((res) => {
    const row: (string | number)[] = showSec
      ? [
          formatNumber(res.student.roll, bn),
          res.student.name,
          res.student.section,
        ]
      : [formatNumber(res.student.roll, bn), res.student.name];

    for (const block of blocks) {
      const subj = block.subject;
      const p = res.paperMap[subj.id];
      if (!p || p.excluded) {
        if (block.showPaperTotalCol) {
          if (subj.cqMax > 0) row.push('—');
          if (subj.mcqMax > 0) row.push('—');
          if (subj.practicalMax > 0) row.push('—');
          row.push('—');
        } else {
          row.push('—');
        }
        if (showAllGrades && !subj.combinedGroupId) row.push('—');
      } else {
        if (block.showPaperTotalCol) {
          if (subj.cqMax > 0) row.push(formatNumber(p.cq, bn));
          if (subj.mcqMax > 0) row.push(formatNumber(p.mcq, bn));
          if (subj.practicalMax > 0) row.push(formatNumber(p.practical, bn));
          row.push(
            `${formatNumber(p.total, bn)}${!p.effectivePassed ? ' F' : ''}`,
          );
        } else {
          row.push(
            `${formatNumber(p.total, bn)}${!p.effectivePassed ? ' F' : ''}`,
          );
        }
        if (showAllGrades && !subj.combinedGroupId) {
          row.push(p.grade);
        }
      }

      if (block.trailingCombinedGroup) {
        const unit = res.units.find(
          (u) => u.unitId === `group:${block.trailingCombinedGroup?.groupId}`,
        );
        if (unit) {
          row.push(
            `${formatNumber(unit.obtainedMarks, bn)}${!unit.passed ? ' F' : ''}`,
          );
          if (showAllGrades) {
            row.push(unit.grade);
          }
        } else {
          row.push('—');
          if (showAllGrades) row.push('—');
        }
      }
    }

    row.push(formatNumber(res.totalObtainedMarks, bn));
    if (showAllGrades) {
      row.push(
        formatNumber(res.optionalBonusGp.toFixed(2), bn),
        formatNumber(res.finalGpa.toFixed(2), bn),
        res.finalGrade,
      );
    }
    row.push(
      res.passed ? 'উত্তীর্ণ' : `F${Math.max(1, res.failedUnitsCount)}`,
      formatOrdinalBn(res.meritPosition, bn),
    );
    return row;
  });

  const metaRows: (string | number)[][] = [
    [workspace.schoolName],
    [
      `${CLASS_LABELS[workspace.classId]} · ${workspace.examName} · শিক্ষাবর্ষ: ${workspace.academicYear}`,
    ],
    [],
    headers,
    ...rows,
  ];

  const ws = XLSX.utils.aoa_to_sheet(metaRows);
  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    await saveBlobFile(
      blob,
      `tabulation_class_${workspace.classId}_${workspace.academicYear}.csv`,
      'text/csv',
    );
  } else {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      ws,
      sanitizeSheetName(`${CLASS_LABELS[workspace.classId]} ট্যাবুলেশন`),
    );
    const out = XLSX.write(wb, {bookType: 'xlsx', type: 'array'});
    const blob = new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    await saveBlobFile(
      blob,
      `tabulation_class_${workspace.classId}_${workspace.academicYear}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  }
}

function normalizeCol(col: string): string {
  return col.trim().toLowerCase().replace(/\s+/g, ' ');
}

function parseOptionalNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const bnMap: Record<string, string> = {
    '০': '0',
    '১': '1',
    '২': '2',
    '৩': '3',
    '৪': '4',
    '৫': '5',
    '৬': '6',
    '৭': '7',
    '৮': '8',
    '৯': '9',
  };
  const str = String(val)
    .trim()
    .replace(/[০-৯]/g, (d) => bnMap[d] ?? d);
  const num = Number(str);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export interface ImportSummary {
  students: StudentRecord[];
  matchedColumns: number;
  skippedRows: number;
}

export async function parseStudentsFromSpreadsheet(
  file: File,
  subjects: SubjectConfig[],
  defaultSection: string,
): Promise<ImportSummary> {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, {type: 'array'});
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    return {students: [], matchedColumns: 0, skippedRows: 0};
  }
  const sheet = wb.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
  });

  if (rawRows.length === 0) {
    return {students: [], matchedColumns: 0, skippedRows: 0};
  }

  const allHeaders = Object.keys(rawRows[0]);
  const rollKey =
    allHeaders.find((h) => /^(roll|রোল|রোল নং|roll no)$/i.test(h.trim())) ??
    allHeaders.find((h) => /roll|রোল/i.test(h)) ??
    allHeaders[0];
  const nameKey =
    allHeaders.find((h) =>
      /^(name|student name|নাম|শিক্ষার্থীর নাম)$/i.test(h.trim()),
    ) ??
    allHeaders.find((h) => /name|নাম/i.test(h)) ??
    allHeaders[1];
  const sectionKey = allHeaders.find((h) =>
    /^(section|sec|শাখা)$/i.test(h.trim()),
  );

  const colMapping: Array<{
    header: string;
    subjectId: string;
    part: 'cq' | 'mcq' | 'practical';
    max: number;
  }> = [];

  for (const header of allHeaders) {
    if (header === rollKey || header === nameKey || header === sectionKey) {
      continue;
    }
    const norm = normalizeCol(header);

    for (const subj of subjects) {
      const subjNorm = normalizeCol(subj.name);
      const codeMatch = subj.code && norm.includes(subj.code.toLowerCase());
      if (!norm.includes(subjNorm) && !codeMatch) continue;

      if (
        subj.mcqMax > 0 &&
        (norm.includes('[mcq]') || norm.includes('mcq') || norm.includes('বহুনির্বাচনি'))
      ) {
        colMapping.push({
          header,
          subjectId: subj.id,
          part: 'mcq',
          max: subj.mcqMax,
        });
      } else if (
        subj.practicalMax > 0 &&
        (norm.includes('[practical]') ||
          norm.includes('practical') ||
          norm.includes('prac') ||
          norm.includes('ব্যবহারিক'))
      ) {
        colMapping.push({
          header,
          subjectId: subj.id,
          part: 'practical',
          max: subj.practicalMax,
        });
      } else if (subj.cqMax > 0) {
        colMapping.push({
          header,
          subjectId: subj.id,
          part: 'cq',
          max: subj.cqMax,
        });
      } else if (subj.mcqMax > 0) {
        colMapping.push({
          header,
          subjectId: subj.id,
          part: 'mcq',
          max: subj.mcqMax,
        });
      }
      break;
    }
  }

  const students: StudentRecord[] = [];
  let skippedRows = 0;

  rawRows.forEach((row, idx) => {
    const rawName = String(row[nameKey] ?? '').trim();
    const parsedRoll = parseOptionalNumber(row[rollKey]);
    if (!rawName && parsedRoll === null) {
      skippedRows++;
      return;
    }

    const roll =
      parsedRoll !== null ? Math.max(1, Math.round(parsedRoll)) : idx + 1;
    const name = rawName || `শিক্ষার্থী ${roll}`;
    const section = sectionKey
      ? String(row[sectionKey] ?? '').trim() || defaultSection
      : defaultSection;

    const marks: StudentRecord['marks'] = {};
    for (const subj of subjects) {
      marks[subj.id] = {cq: null, mcq: null, practical: null};
    }

    for (const map of colMapping) {
      const num = parseOptionalNumber(row[map.header]);
      if (num !== null) {
        marks[map.subjectId][map.part] = Math.min(map.max, num);
      }
    }

    students.push({
      id: `stu_imp_${Date.now()}_${idx}_${roll}`,
      roll,
      name,
      section,
      marks,
    });
  });

  return {
    students,
    matchedColumns: colMapping.length,
    skippedRows,
  };
}
