import type * as DocxTypes from 'docx';
import type {ClassWorkspace, StudentComputedResult} from '../types/result';
import {saveBlobFile} from './fileDownload';
import {
  CLASS_LABELS,
  formatNumber,
  formatOrdinalBn,
} from './gradingEngine';
import {buildTabulationBlocks} from './tabulationColumns';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export async function exportTabulationDocx(
  workspace: ClassWorkspace,
  results: StudentComputedResult[],
  sectionFilter: string,
): Promise<void> {
  const docx = await import('docx');
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Packer,
    PageOrientation,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = docx;

  const CELL_BORDERS = {
    top: {style: BorderStyle.SINGLE, size: 4, color: '334155'},
    bottom: {style: BorderStyle.SINGLE, size: 4, color: '334155'},
    left: {style: BorderStyle.SINGLE, size: 4, color: '334155'},
    right: {style: BorderStyle.SINGLE, size: 4, color: '334155'},
  };

  const txt = (
    text: string,
    opts?: {bold?: boolean; size?: number; color?: string},
  ) =>
    new TextRun({
      text,
      bold: opts?.bold ?? false,
      size: opts?.size ?? 18,
      color: opts?.color ?? '0F172A',
      font: 'Nikosh',
    });

  const cell = (
    text: string,
    opts?: {
      bold?: boolean;
      size?: number;
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
      colSpan?: number;
      rowSpan?: number;
      shading?: string;
      color?: string;
    },
  ): DocxTypes.TableCell =>
    new TableCell({
      columnSpan: opts?.colSpan,
      rowSpan: opts?.rowSpan,
      shading: opts?.shading ? {fill: opts.shading} : undefined,
      borders: CELL_BORDERS,
      margins: {top: 60, bottom: 60, left: 70, right: 70},
      children: [
        new Paragraph({
          alignment: opts?.align ?? AlignmentType.CENTER,
          spacing: {before: 0, after: 0},
          children: [
            txt(text, {
              bold: opts?.bold,
              size: opts?.size ?? 16,
              color: opts?.color,
            }),
          ],
        }),
      ],
    });

  const bn = workspace.useBengaliDigits;
  const mode = workspace.gradeDisplayMode;
  const showAllGrades = mode === 'all';
  const showSec = workspace.useSections;
  const blocks = buildTabulationBlocks(workspace.subjects);

  const groupRowCells: DocxTypes.TableCell[] = [
    cell('রোল', {bold: true, rowSpan: 2, shading: 'E2E8F0', size: 15}),
    cell('শিক্ষার্থীর নাম', {
      bold: true,
      rowSpan: 2,
      shading: 'E2E8F0',
      align: AlignmentType.LEFT,
      size: 15,
    }),
  ];
  if (showSec) {
    groupRowCells.push(
      cell('শাখা', {bold: true, rowSpan: 2, shading: 'E2E8F0', size: 15}),
    );
  }

  const subRowCells: DocxTypes.TableCell[] = [];

  for (const block of blocks) {
    const subj = block.subject;
    const span = block.showPaperTotalCol
      ? (subj.cqMax > 0 ? 1 : 0) +
        (subj.mcqMax > 0 ? 1 : 0) +
        (subj.practicalMax > 0 ? 1 : 0) +
        1 +
        (showAllGrades && !subj.combinedGroupId ? 1 : 0)
      : 1 + (showAllGrades && !subj.combinedGroupId ? 1 : 0);

    groupRowCells.push(
      cell(`${subj.name} (${formatNumber(subj.fullMarks, bn)})`, {
        bold: true,
        colSpan: span,
        shading: 'E2E8F0',
        size: 14,
      }),
    );

    if (block.showPaperTotalCol) {
      if (subj.cqMax > 0)
        subRowCells.push(cell('CQ', {bold: true, shading: 'F1F5F9', size: 13}));
      if (subj.mcqMax > 0)
        subRowCells.push(cell('MCQ', {bold: true, shading: 'F1F5F9', size: 13}));
      if (subj.practicalMax > 0)
        subRowCells.push(cell('Prac', {bold: true, shading: 'F1F5F9', size: 13}));
      subRowCells.push(cell('মোট', {bold: true, shading: 'F1F5F9', size: 13}));
    } else {
      subRowCells.push(cell('নম্বর', {bold: true, shading: 'F1F5F9', size: 13}));
    }
    if (showAllGrades && !subj.combinedGroupId) {
      subRowCells.push(
        cell('গ্রেড', {
          bold: true,
          shading: 'F1F5F9',
          size: 13,
        }),
      );
    }

    if (block.trailingCombinedGroup) {
      const cSpan = showAllGrades ? 2 : 1;
      groupRowCells.push(
        cell(
          `${block.trailingCombinedGroup.groupName} (${formatNumber(block.trailingCombinedGroup.fullMarks, bn)})`,
          {bold: true, colSpan: cSpan, shading: 'CFFAFE', size: 14},
        ),
      );
      subRowCells.push(
        cell('যৌথ মোট', {bold: true, shading: 'ECFEFF', size: 13}),
      );
      if (showAllGrades) {
        subRowCells.push(
          cell('গ্রেড', {
            bold: true,
            shading: 'ECFEFF',
            size: 13,
          }),
        );
      }
    }
  }

  groupRowCells.push(
    cell('সর্বমোট', {bold: true, rowSpan: 2, shading: 'E2E8F0', size: 15}),
  );
  if (showAllGrades) {
    groupRowCells.push(
      cell('GPA', {bold: true, rowSpan: 2, shading: 'E2E8F0', size: 15}),
    );
    groupRowCells.push(
      cell('গ্রেড', {bold: true, rowSpan: 2, shading: 'E2E8F0', size: 15}),
    );
  }
  groupRowCells.push(
    cell('ফলাফল', {bold: true, rowSpan: 2, shading: 'E2E8F0', size: 15}),
  );
  groupRowCells.push(
    cell('মেধাক্রম', {bold: true, rowSpan: 2, shading: 'E2E8F0', size: 15}),
  );

  const dataRows = results.map((res) => {
    const rowCells: DocxTypes.TableCell[] = [
      cell(formatNumber(res.student.roll, bn), {bold: true, size: 14}),
      cell(res.student.name, {align: AlignmentType.LEFT, size: 14}),
    ];
    if (showSec) {
      rowCells.push(cell(res.student.section, {size: 14}));
    }

    for (const block of blocks) {
      const subj = block.subject;
      const p = res.paperMap[subj.id];
      if (!p || p.excluded) {
        if (block.showPaperTotalCol) {
          if (subj.cqMax > 0) rowCells.push(cell('—', {size: 14}));
          if (subj.mcqMax > 0) rowCells.push(cell('—', {size: 14}));
          if (subj.practicalMax > 0) rowCells.push(cell('—', {size: 14}));
          rowCells.push(cell('—', {size: 14}));
        } else {
          rowCells.push(cell('—', {size: 14}));
        }
        if (showAllGrades && !subj.combinedGroupId)
          rowCells.push(cell('—', {size: 14}));
      } else {
        if (block.showPaperTotalCol) {
          if (subj.cqMax > 0) {
            rowCells.push(
              cell(formatNumber(p.cq, bn), {
                size: 14,
                color: !p.effectiveCqPassed ? 'BE123C' : '0F172A',
              }),
            );
          }
          if (subj.mcqMax > 0) {
            rowCells.push(
              cell(formatNumber(p.mcq, bn), {
                size: 14,
                color: !p.effectiveMcqPassed ? 'BE123C' : '0F172A',
              }),
            );
          }
          if (subj.practicalMax > 0) {
            rowCells.push(
              cell(formatNumber(p.practical, bn), {
                size: 14,
                color: !p.effectivePracticalPassed ? 'BE123C' : '0F172A',
              }),
            );
          }
          rowCells.push(
            cell(
              `${formatNumber(p.total, bn)}${!p.effectivePassed ? ' F' : ''}`,
              {
                bold: true,
                size: 14,
                color: !p.effectivePassed ? 'BE123C' : '0F172A',
              },
            ),
          );
        } else {
          rowCells.push(
            cell(
              `${formatNumber(p.total, bn)}${!p.effectivePassed ? ' F' : ''}`,
              {
                bold: true,
                size: 14,
                color: !p.effectivePassed ? 'BE123C' : '0F172A',
              },
            ),
          );
        }
        if (showAllGrades && !subj.combinedGroupId) {
          rowCells.push(
            cell(p.grade, {
              bold: true,
              size: 14,
              color: !p.effectivePassed ? 'BE123C' : '0F172A',
            }),
          );
        }
      }

      if (block.trailingCombinedGroup) {
        const unit = res.units.find(
          (u) => u.unitId === `group:${block.trailingCombinedGroup?.groupId}`,
        );
        if (unit) {
          rowCells.push(
            cell(
              `${formatNumber(unit.obtainedMarks, bn)}${!unit.passed ? ' F' : ''}`,
              {
                bold: true,
                shading: 'F0FDFA',
                size: 14,
                color: !unit.passed ? 'BE123C' : '0F172A',
              },
            ),
          );
          if (showAllGrades) {
            rowCells.push(
              cell(unit.grade, {
                bold: true,
                shading: 'F0FDFA',
                size: 14,
                color: !unit.passed ? 'BE123C' : '0F172A',
              }),
            );
          }
        } else {
          rowCells.push(cell('—', {size: 14}));
          if (showAllGrades) rowCells.push(cell('—', {size: 14}));
        }
      }
    }

    rowCells.push(
      cell(formatNumber(res.totalObtainedMarks, bn), {bold: true, size: 14}),
    );
    if (showAllGrades) {
      rowCells.push(
        cell(formatNumber(res.finalGpa.toFixed(2), bn), {bold: true, size: 14}),
      );
      rowCells.push(
        cell(res.finalGrade, {
          bold: true,
          size: 14,
          color: res.finalGrade === 'F' ? 'BE123C' : '0F172A',
        }),
      );
    }
    rowCells.push(
      cell(
        res.passed ? 'উত্তীর্ণ' : `F${Math.max(1, res.failedUnitsCount)}`,
        {
          bold: true,
          size: 14,
          color: res.passed ? '047857' : 'BE123C',
        },
      ),
    );
    rowCells.push(
      cell(formatOrdinalBn(res.meritPosition, bn), {bold: true, size: 14}),
    );

    return new TableRow({children: rowCells});
  });

  const secSubtitle =
    showSec && sectionFilter !== 'ALL' ? ` · শাখা: ${sectionFilter}` : '';
  const schoolMetaLine = [
    workspace.schoolEstablished?.trim()
      ? `স্থাপিত: ${workspace.schoolEstablished.trim()}`
      : '',
    workspace.schoolEiin?.trim()
      ? `EIIN: ${workspace.schoolEiin.trim()}`
      : '',
    workspace.schoolPhone?.trim()
      ? `ফোন: ${workspace.schoolPhone.trim()}`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {orientation: PageOrientation.LANDSCAPE},
            margin: {top: 450, right: 450, bottom: 450, left: 450},
          },
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: {after: 40},
            children: [txt(workspace.schoolName, {bold: true, size: 28})],
          }),
          ...(workspace.schoolAddress
            ? [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: {after: 40},
                  children: [
                    txt(workspace.schoolAddress, {size: 18, color: '475569'}),
                  ],
                }),
              ]
            : []),
          ...(schoolMetaLine
            ? [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: {after: 60},
                  children: [
                    txt(schoolMetaLine, {size: 18, color: '334155'}),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: {after: 180},
            children: [
              txt(
                `ট্যাবুলেশন শিট — ${CLASS_LABELS[workspace.classId]} · ${workspace.examName} · শিক্ষাবর্ষ: ${workspace.academicYear}${secSubtitle}`,
                {bold: true, size: 20},
              ),
            ],
          }),
          new Table({
            width: {size: 100, type: WidthType.PERCENTAGE},
            rows: [
              new TableRow({tableHeader: true, children: groupRowCells}),
              new TableRow({tableHeader: true, children: subRowCells}),
              ...dataRows,
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  await saveBlobFile(
    blob,
    `tabulation_class_${workspace.classId}_${workspace.academicYear}.docx`,
    DOCX_MIME,
  );
}

export async function exportProgressReportsDocx(
  workspace: ClassWorkspace,
  results: StudentComputedResult[],
  filename: string,
): Promise<void> {
  const docx = await import('docx');
  const {
    AlignmentType,
    BorderStyle,
    Document,
    Packer,
    PageBreak,
    PageOrientation,
    Paragraph,
    Table,
    TableCell,
    TableRow,
    TextRun,
    WidthType,
  } = docx;

  const CELL_BORDERS = {
    top: {style: BorderStyle.SINGLE, size: 4, color: '334155'},
    bottom: {style: BorderStyle.SINGLE, size: 4, color: '334155'},
    left: {style: BorderStyle.SINGLE, size: 4, color: '334155'},
    right: {style: BorderStyle.SINGLE, size: 4, color: '334155'},
  };

  const txt = (
    text: string,
    opts?: {bold?: boolean; size?: number; color?: string},
  ) =>
    new TextRun({
      text,
      bold: opts?.bold ?? false,
      size: opts?.size ?? 18,
      color: opts?.color ?? '0F172A',
      font: 'Nikosh',
    });

  const cell = (
    text: string,
    opts?: {
      bold?: boolean;
      size?: number;
      align?: (typeof AlignmentType)[keyof typeof AlignmentType];
      colSpan?: number;
      rowSpan?: number;
      shading?: string;
      color?: string;
    },
  ): DocxTypes.TableCell =>
    new TableCell({
      columnSpan: opts?.colSpan,
      rowSpan: opts?.rowSpan,
      shading: opts?.shading ? {fill: opts.shading} : undefined,
      borders: CELL_BORDERS,
      margins: {top: 60, bottom: 60, left: 70, right: 70},
      children: [
        new Paragraph({
          alignment: opts?.align ?? AlignmentType.CENTER,
          spacing: {before: 0, after: 0},
          children: [
            txt(text, {
              bold: opts?.bold,
              size: opts?.size ?? 16,
              color: opts?.color,
            }),
          ],
        }),
      ],
    });

  const bn = workspace.useBengaliDigits;
  const mode = workspace.gradeDisplayMode;
  const showAllGrades = mode === 'all';
  const showSec = workspace.useSections;

  const schoolMetaLine = [
    workspace.schoolEstablished?.trim()
      ? `স্থাপিত: ${workspace.schoolEstablished.trim()}`
      : '',
    workspace.schoolEiin?.trim()
      ? `EIIN: ${workspace.schoolEiin.trim()}`
      : '',
    workspace.schoolPhone?.trim()
      ? `ফোন: ${workspace.schoolPhone.trim()}`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const allChildren: Array<DocxTypes.Paragraph | DocxTypes.Table> = [];

  results.forEach((res, resIdx) => {
    const compulsoryUnits = res.units.filter((u) => !u.isOptional);
    const optionalUnits = res.units.filter((u) => u.isOptional);

    allChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: {after: 40},
        children: [txt(workspace.schoolName, {bold: true, size: 30})],
      }),
    );

    if (workspace.schoolAddress) {
      allChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: {after: 40},
          children: [txt(workspace.schoolAddress, {size: 18, color: '475569'})],
        }),
      );
    }

    if (schoolMetaLine) {
      allChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: {after: 60},
          children: [txt(schoolMetaLine, {size: 18, color: '334155'})],
        }),
      );
    }

    allChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: {after: 140},
        children: [
          txt(
            `প্রগতিপত্র / একাডেমিক ট্রান্সক্রিপ্ট — ${workspace.examName} (${workspace.academicYear})`,
            {bold: true, size: 22},
          ),
        ],
      }),
    );

    allChildren.push(
      new Table({
        width: {size: 100, type: WidthType.PERCENTAGE},
        rows: [
          new TableRow({
            children: [
              cell(`শিক্ষার্থীর নাম: ${res.student.name}`, {
                bold: true,
                align: AlignmentType.LEFT,
                colSpan: 2,
                shading: 'F8FAFC',
                size: 18,
              }),
              cell(`শ্রেণি: ${CLASS_LABELS[workspace.classId]}`, {
                align: AlignmentType.LEFT,
                shading: 'F8FAFC',
                size: 18,
              }),
              cell(
                showSec
                  ? `শাখা: ${res.student.section}`
                  : `শিক্ষাবর্ষ: ${workspace.academicYear}`,
                {
                  align: AlignmentType.LEFT,
                  shading: 'F8FAFC',
                  size: 18,
                },
              ),
            ],
          }),
          new TableRow({
            children: [
              cell(`রোল নং: ${formatNumber(res.student.roll, bn)}`, {
                bold: true,
                align: AlignmentType.LEFT,
                size: 18,
              }),
              cell(
                `মোট নম্বর: ${formatNumber(res.totalObtainedMarks, bn)} / ${formatNumber(res.totalFullMarks, bn)}`,
                {bold: true, align: AlignmentType.LEFT, size: 18},
              ),
              cell(
                showAllGrades
                  ? `চূড়ান্ত GPA: ${formatNumber(res.finalGpa.toFixed(2), bn)} (${res.finalGrade})`
                  : `ফলাফল: ${res.passed ? 'উত্তীর্ণ' : `F${Math.max(1, res.failedUnitsCount)}`}`,
                {bold: true, align: AlignmentType.LEFT, size: 18},
              ),
              cell(`মেধাক্রম: ${formatOrdinalBn(res.meritPosition, bn)}`, {
                bold: true,
                align: AlignmentType.LEFT,
                size: 18,
              }),
            ],
          }),
        ],
      }),
      new Paragraph({spacing: {after: 140}, children: []}),
    );

    const headerCells: DocxTypes.TableCell[] = [
      cell('ক্র.', {bold: true, shading: 'E2E8F0', size: 16}),
      cell('বিষয়ের নাম', {
        bold: true,
        shading: 'E2E8F0',
        align: AlignmentType.LEFT,
        size: 16,
      }),
      cell('পূর্ণমান', {bold: true, shading: 'E2E8F0', size: 16}),
      cell('CQ', {bold: true, shading: 'E2E8F0', size: 16}),
      cell('MCQ', {bold: true, shading: 'E2E8F0', size: 16}),
      cell('ব্যবহারিক', {bold: true, shading: 'E2E8F0', size: 16}),
      cell('প্রাপ্ত নম্বর', {bold: true, shading: 'E2E8F0', size: 16}),
      cell('যৌথ / নির্ণীত', {bold: true, shading: 'E2E8F0', size: 16}),
    ];
    if (showAllGrades) {
      headerCells.push(cell('গ্রেড', {bold: true, shading: 'E2E8F0', size: 16}));
      headerCells.push(cell('পয়েন্ট', {bold: true, shading: 'E2E8F0', size: 16}));
    }

    const bodyRows: DocxTypes.TableRow[] = [
      new TableRow({tableHeader: true, children: headerCells}),
    ];
    let serial = 1;

    for (const unit of compulsoryUnits) {
      const rowCount = unit.papers.length;
      const currentSerial = serial++;
      unit.papers.forEach((paper, idx) => {
        const rowCells: DocxTypes.TableCell[] = [];
        if (idx === 0) {
          rowCells.push(
            cell(formatNumber(currentSerial, bn), {rowSpan: rowCount, size: 16}),
          );
        }
        rowCells.push(
          cell(paper.subject.name, {align: AlignmentType.LEFT, size: 16}),
          cell(formatNumber(paper.subject.fullMarks, bn), {size: 16}),
          cell(paper.subject.cqMax > 0 ? formatNumber(paper.cq, bn) : '—', {
            size: 16,
            color: !paper.effectiveCqPassed ? 'BE123C' : '0F172A',
          }),
          cell(paper.subject.mcqMax > 0 ? formatNumber(paper.mcq, bn) : '—', {
            size: 16,
            color: !paper.effectiveMcqPassed ? 'BE123C' : '0F172A',
          }),
          cell(
            paper.subject.practicalMax > 0
              ? formatNumber(paper.practical, bn)
              : '—',
            {
              size: 16,
              color: !paper.effectivePracticalPassed ? 'BE123C' : '0F172A',
            },
          ),
          cell(formatNumber(paper.total, bn), {bold: true, size: 16}),
        );
        if (idx === 0) {
          rowCells.push(
            cell(
              unit.isCombined
                ? `${formatNumber(unit.obtainedMarks, bn)} / ${formatNumber(unit.fullMarks, bn)}`
                : formatNumber(unit.obtainedMarks, bn),
              {rowSpan: rowCount, bold: true, size: 16},
            ),
          );
          if (showAllGrades) {
            rowCells.push(
              cell(unit.grade, {
                rowSpan: rowCount,
                bold: true,
                size: 16,
                color: !unit.passed ? 'BE123C' : '0F172A',
              }),
              cell(formatNumber(unit.gp.toFixed(2), bn), {
                rowSpan: rowCount,
                bold: true,
                size: 16,
              }),
            );
          }
        }
        bodyRows.push(new TableRow({children: rowCells}));
      });
    }

    if (optionalUnits.length > 0) {
      const colSpanCount = showAllGrades ? 10 : 8;
      bodyRows.push(
        new TableRow({
          children: [
            cell('ঐচ্ছিক বিষয় (৪র্থ বিষয়)', {
              bold: true,
              colSpan: colSpanCount,
              shading: 'F1F5F9',
              align: AlignmentType.LEFT,
              size: 16,
            }),
          ],
        }),
      );

      for (const unit of optionalUnits) {
        const paper = unit.papers[0];
        const currentSerial = serial++;
        const optCells: DocxTypes.TableCell[] = [
          cell(formatNumber(currentSerial, bn), {size: 16}),
          cell(unit.title, {align: AlignmentType.LEFT, size: 16}),
          cell(formatNumber(unit.fullMarks, bn), {size: 16}),
          cell(
            paper && paper.subject.cqMax > 0
              ? formatNumber(paper.cq, bn)
              : '—',
            {size: 16},
          ),
          cell(
            paper && paper.subject.mcqMax > 0
              ? formatNumber(paper.mcq, bn)
              : '—',
            {size: 16},
          ),
          cell(
            paper && paper.subject.practicalMax > 0
              ? formatNumber(paper.practical, bn)
              : '—',
            {size: 16},
          ),
          cell(formatNumber(unit.obtainedMarks, bn), {bold: true, size: 16}),
          cell(
            showAllGrades
              ? `বোনাস: +${formatNumber(unit.optionalBonusGp.toFixed(2), bn)}`
              : formatNumber(unit.obtainedMarks, bn),
            {size: 15},
          ),
        ];
        if (showAllGrades) {
          optCells.push(
            cell(unit.grade, {bold: true, size: 16}),
            cell(formatNumber(unit.gp.toFixed(2), bn), {bold: true, size: 16}),
          );
        }
        bodyRows.push(new TableRow({children: optCells}));
      }
    }

    const footCells: DocxTypes.TableCell[] = [
      cell('সর্বমোট প্রাপ্ত নম্বর ও ফলাফল:', {
        bold: true,
        colSpan: 6,
        align: AlignmentType.RIGHT,
        shading: 'E2E8F0',
        size: 16,
      }),
      cell(formatNumber(res.totalObtainedMarks, bn), {
        bold: true,
        shading: 'E2E8F0',
        size: 16,
      }),
      cell(
        res.passed
          ? 'উত্তীর্ণ (PASS)'
          : `F${Math.max(1, res.failedUnitsCount)}`,
        {
          bold: true,
          shading: 'E2E8F0',
          size: 16,
          color: res.passed ? '047857' : 'BE123C',
        },
      ),
    ];
    if (showAllGrades) {
      footCells.push(
        cell(res.finalGrade, {bold: true, shading: 'E2E8F0', size: 16}),
        cell(formatNumber(res.finalGpa.toFixed(2), bn), {
          bold: true,
          shading: 'E2E8F0',
          size: 16,
        }),
      );
    }
    bodyRows.push(new TableRow({children: footCells}));

    allChildren.push(
      new Table({
        width: {size: 100, type: WidthType.PERCENTAGE},
        rows: bodyRows,
      }),
      new Paragraph({
        spacing: {before: 160, after: 400},
        children: [
          txt('মন্তব্য: ', {bold: true, size: 18}),
          txt(
            res.student.remarks?.trim() ||
              (res.passed
                ? 'ফলাফল সন্তোষজনক। পরবর্তী শ্রেণিতে আরও ভালো করার জন্য শুভকামনা।'
                : `আবশ্যিক বিষয়ে (${res.failedSubjectNames.join(', ')}) উন্নতি প্রয়োজন।`),
            {size: 18},
          ),
        ],
      }),
      new Table({
        width: {size: 100, type: WidthType.PERCENTAGE},
        borders: {
          top: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          bottom: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          left: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          right: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          insideHorizontal: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
          insideVertical: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
        },
        rows: [
          new TableRow({
            children: [
              'শ্রেণিশিক্ষকের স্বাক্ষর',
              'অভিভাবকের স্বাক্ষর',
              'প্রধান শিক্ষকের স্বাক্ষর',
            ].map(
              (sig) =>
                new TableCell({
                  borders: {
                    top: {style: BorderStyle.SINGLE, size: 6, color: '0F172A'},
                    bottom: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
                    left: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
                    right: {style: BorderStyle.NONE, size: 0, color: 'FFFFFF'},
                  },
                  margins: {top: 60, bottom: 0, left: 80, right: 80},
                  children: [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [txt(sig, {bold: true, size: 17})],
                    }),
                  ],
                }),
            ),
          }),
        ],
      }),
    );

    if (resIdx < results.length - 1) {
      allChildren.push(new Paragraph({children: [new PageBreak()]}));
    }
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {orientation: PageOrientation.PORTRAIT},
            margin: {top: 600, right: 600, bottom: 600, left: 600},
          },
        },
        children: allChildren,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  await saveBlobFile(blob, filename, DOCX_MIME);
}
