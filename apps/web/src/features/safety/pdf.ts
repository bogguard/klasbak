import { formatAccessCode, type SafetyClass } from '@klasbak/shared';
import type { jsPDF } from 'jspdf';
import { ACCENT, drawQr, fit, MUTED, newDocument, pdfText, PT, type PdfLogo } from '../labels/pdf';

/*
 * The paper for an evacuation, made in the browser like the other PDFs. Paper is the fallback:
 * everything on it works without a phone, so every sheet can be filled in with a pen.
 */

const MARGIN = 15;
const WIDTH = 210 - 2 * MARGIN;
const BOTTOM = 297 - 12;
const DANGER: [number, number, number] = [185, 28, 28];
const LINE: [number, number, number] = [190, 190, 190];

/** Where the QR code leads: the code after "#" never reaches a server log. */
export function sheetUrl(origin: string, code: string): string {
  return `${origin}/evacuatie#${code}`;
}

function drawLogo(doc: jsPDF, logo: PdfLogo | undefined, maxHeight: number): number {
  if (!logo) return 0;
  const height = Math.min(maxHeight, (logo.height / logo.width) * 30);
  const width = (logo.width / logo.height) * height;
  const format = logo.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
  doc.addImage(logo.dataUrl, format, 210 - MARGIN - width, MARGIN - 5, width, height);
  return width + 4;
}

/** Wrapped text; returns the y below it. */
function paragraph(doc: jsPDF, text: string, x: number, y: number, width: number, size: number) {
  doc.setFontSize(size);
  const lines = doc.splitTextToSize(pdfText(text), width) as string[];
  doc.text(lines, x, y);
  return y + lines.length * size * PT * 1.25;
}

function box(doc: jsPDF, x: number, y: number, size: number) {
  doc.setDrawColor(60, 60, 60).setLineWidth(0.3).rect(x, y, size, size);
}

export type ClassSheet = SafetyClass & { code: string; assemblyPoint?: string };

export type ClassSheetTexts = {
  heading: string;
  className: (group: string) => string;
  assemblyPoint: string;
  steps: string[];
  scan: string;
  pupil: string;
  present: string;
  missing: string;
  absent: string;
  total: string;
  printed: string;
  overviewPrinted: string;
  overviewHeading: string;
  overviewIntro: string;
  alarmAt: string;
  clearedAt: string;
  endedAt: string;
  class: string;
  pupils: string;
  complete: string;
  time: string;
  missingNames: string;
};

type SheetOptions = {
  school: string;
  origin: string;
  texts: ClassSheetTexts;
  overview: boolean;
  logo?: PdfLogo;
};

const QR_SIZE = 38;
const COLUMN = 20;

/**
 * One page per class (a large class takes two), starting with the coordinator's sheet when all
 * classes are printed.
 */
export async function classSheetsPdf(sheets: ClassSheet[], options: SheetOptions): Promise<jsPDF> {
  const doc = await newDocument();
  let first = true;
  const page = () => {
    if (!first) doc.addPage();
    first = false;
  };
  if (options.overview) drawOverview(doc, sheets, options, page);
  for (const sheet of sheets) drawClassSheet(doc, sheet, options, page);
  return doc;
}

function header(doc: jsPDF, school: string, heading: string, logo: PdfLogo | undefined): void {
  const logoWidth = drawLogo(doc, logo, 12);
  doc
    .setFont('helvetica', 'bold')
    .setFontSize(10)
    .setTextColor(...ACCENT);
  doc.text(fit(doc, `${school}  ·  ${heading}`, WIDTH - logoWidth), MARGIN, MARGIN);
}

function drawClassSheet(
  doc: jsPDF,
  sheet: ClassSheet,
  { school, origin, texts, logo }: SheetOptions,
  page: () => void,
) {
  page();
  header(doc, school, texts.heading, logo);
  const textWidth = WIDTH - QR_SIZE - 8;
  let y = MARGIN + 13;
  const className = texts.className(sheet.group);
  doc.setFontSize(28).setTextColor(0, 0, 0);
  const tooWide = doc.getTextWidth(pdfText(className)) / textWidth;
  if (tooWide > 1) doc.setFontSize(Math.max(14, Math.floor(28 / tooWide)));
  doc.text(fit(doc, className, textWidth), MARGIN, y);
  y += 8;
  if (sheet.assemblyPoint) {
    doc.setTextColor(...DANGER);
    const where = `${texts.assemblyPoint}: ${sheet.assemblyPoint}`;
    y = paragraph(doc, where, MARGIN, y, textWidth, 13) + 1.3;
  }
  doc.setFont('helvetica', 'normal').setTextColor(0, 0, 0);
  texts.steps.forEach((step, i) => {
    doc.setFontSize(10).text(`${i + 1}.`, MARGIN, y);
    y = paragraph(doc, step, MARGIN + 6, y, textWidth - 6, 10) + 0.8;
  });

  const qrX = 210 - MARGIN - QR_SIZE;
  const qrY = MARGIN + 10;
  drawQr(doc, sheetUrl(origin, sheet.code), qrX, qrY, QR_SIZE);
  doc.setFont('courier', 'bold').setFontSize(10).setTextColor(0, 0, 0);
  doc.text(formatAccessCode(sheet.code), qrX + QR_SIZE / 2, qrY + QR_SIZE + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal').setTextColor(...MUTED);
  const scanEnd = paragraph(doc, texts.scan, qrX, qrY + QR_SIZE + 9.5, QR_SIZE, 8);

  y = Math.max(y, scanEnd) + 5;
  const columns = [texts.present, texts.missing, texts.absent];
  const columnX = (i: number) => 210 - MARGIN - (columns.length - i) * COLUMN;
  const tableHead = () => {
    doc
      .setFont('helvetica', 'bold')
      .setFontSize(9)
      .setTextColor(...MUTED);
    doc.text(pdfText(texts.pupil), MARGIN + 8, y);
    columns.forEach((label, i) =>
      doc.text(fit(doc, label, COLUMN - 1), columnX(i) + COLUMN / 2, y, { align: 'center' }),
    );
    y += 2;
  };
  tableHead();

  // As tall as fits on one page, between what a pen needs and what still looks like a list.
  const room = BOTTOM - 14 - y;
  const row = Math.max(5.6, Math.min(8.5, room / Math.max(1, sheet.pupils.length)));
  sheet.pupils.forEach((pupil, i) => {
    if (y + row > BOTTOM - 10) {
      footer(doc, texts.printed);
      page();
      header(doc, school, `${texts.heading}  ·  ${texts.className(sheet.group)}`, logo);
      y = MARGIN + 10;
      tableHead();
    }
    doc.setDrawColor(...LINE).setLineWidth(0.15);
    doc.line(MARGIN, y, 210 - MARGIN, y);
    const middle = y + row / 2;
    doc
      .setFont('helvetica', 'normal')
      .setFontSize(8)
      .setTextColor(...MUTED);
    doc.text(String(i + 1), MARGIN + 5, middle + 1, { align: 'right' });
    doc.setFontSize(11.5).setTextColor(0, 0, 0);
    doc.text(fit(doc, pupil.name, columnX(0) - MARGIN - 10), MARGIN + 8, middle + 1.4);
    columns.forEach((_, c) => box(doc, columnX(c) + COLUMN / 2 - 2, middle - 2, 4));
    y += row;
  });
  doc.setDrawColor(...LINE).line(MARGIN, y, 210 - MARGIN, y);
  y += 7;
  doc.setFont('helvetica', 'bold').setFontSize(11).setTextColor(0, 0, 0);
  doc.text(pdfText(`${texts.total} (${sheet.pupils.length})`), MARGIN + 8, y);
  doc.setDrawColor(60, 60, 60).setLineWidth(0.3);
  columns.forEach((_, c) => doc.line(columnX(c) + 3, y + 0.5, columnX(c) + COLUMN - 3, y + 0.5));
  footer(doc, texts.printed);
}

function footer(doc: jsPDF, text: string) {
  doc
    .setFont('helvetica', 'normal')
    .setFontSize(8)
    .setTextColor(...MUTED);
  doc.text(pdfText(text), MARGIN, 297 - 8);
}

/** For the coordinator without a screen: tick off every class and write down who is missing. */
function drawOverview(
  doc: jsPDF,
  sheets: ClassSheet[],
  { school, texts, logo }: SheetOptions,
  page: () => void,
) {
  const ROW = 9.5;
  const columns = { class: MARGIN, pupils: 48, complete: 66, time: 86, names: 108 };
  let y = 0;
  const startPage = () => {
    page();
    header(doc, school, texts.heading, logo);
    y = MARGIN + 11;
    doc.setFontSize(22).setTextColor(0, 0, 0);
    doc.text(fit(doc, texts.overviewHeading, WIDTH - 40), MARGIN, y);
    y += 8;
    doc.setFont('helvetica', 'normal');
    y = paragraph(doc, texts.overviewIntro, MARGIN, y, WIDTH, 10) + 5;
    doc.setFontSize(11);
    [texts.alarmAt, texts.clearedAt, texts.endedAt].forEach((label, i) => {
      const x = MARGIN + i * 60;
      doc.text(fit(doc, `${label}:`, 38), x, y);
      doc
        .setDrawColor(60, 60, 60)
        .setLineWidth(0.3)
        .line(x + 39, y + 0.5, x + 55, y + 0.5);
    });
    y += 10;
    doc
      .setFont('helvetica', 'bold')
      .setFontSize(9)
      .setTextColor(...MUTED);
    doc.text(pdfText(texts.class), columns.class, y);
    doc.text(pdfText(texts.pupils), columns.pupils, y, { align: 'center' });
    doc.text(pdfText(texts.complete), columns.complete, y, { align: 'center' });
    doc.text(pdfText(texts.time), columns.time, y, { align: 'center' });
    doc.text(pdfText(texts.missingNames), columns.names, y);
    y += 2.5;
  };
  startPage();
  for (const { group, pupils } of sheets) {
    if (y + ROW > BOTTOM) {
      footer(doc, texts.overviewPrinted);
      startPage();
    }
    doc
      .setDrawColor(...LINE)
      .setLineWidth(0.15)
      .line(MARGIN, y, 210 - MARGIN, y);
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(0, 0, 0);
    doc.text(fit(doc, group, 26), columns.class, y + 6.3);
    doc.setFont('helvetica', 'normal').setFontSize(11);
    doc.text(String(pupils.length), columns.pupils, y + 6.3, { align: 'center' });
    box(doc, columns.complete - 2.2, y + 2.6, 4.4);
    doc.setDrawColor(...LINE);
    doc.line(columns.time - 8, y + 7, columns.time + 8, y + 7);
    doc.line(columns.names, y + 7, 210 - MARGIN, y + 7);
    y += ROW;
  }
  footer(doc, texts.overviewPrinted);
}

export type ActionCard = { title: string; names?: string; tasks: string[] };

/** Two cards per A4, to cut and laminate: who it is for, and boxes to tick while doing it. */
export async function actionCardsPdf(
  cards: ActionCard[],
  options: {
    school: string;
    heading: string;
    assemblyPoints: string[];
    assemblyPointsLabel: string;
    emergency: string;
    check: string;
  },
  logo?: PdfLogo,
): Promise<jsPDF> {
  const doc = await newDocument();
  const HEIGHT = 297 / 2;
  cards.forEach((card, i) => {
    const position = i % 2;
    if (i > 0 && position === 0) doc.addPage();
    if (position === 1) {
      doc.setDrawColor(180, 180, 180).setLineWidth(0.2).setLineDashPattern([2, 2], 0);
      doc.line(6, HEIGHT, 204, HEIGHT);
      doc.setLineDashPattern([], 0);
    }
    const top = position * HEIGHT;
    doc.setFillColor(...DANGER).rect(0, top + (position ? 0.2 : 0), 6, HEIGHT, 'F');
    let y = top + MARGIN;
    if (logo) {
      const height = Math.min(11, (logo.height / logo.width) * 28);
      const width = (logo.width / logo.height) * height;
      const format = logo.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      doc.addImage(logo.dataUrl, format, 210 - MARGIN - width, y - 5, width, height);
    }
    doc
      .setFont('helvetica', 'bold')
      .setFontSize(10)
      .setTextColor(...ACCENT);
    doc.text(fit(doc, `${options.school}  ·  ${options.heading}`, WIDTH - 35), MARGIN, y);
    y += 11;
    doc.setFontSize(22).setTextColor(0, 0, 0);
    doc.text(fit(doc, card.title, WIDTH - 10), MARGIN, y);
    y += 7;
    if (card.names) {
      doc.setFont('helvetica', 'normal').setTextColor(...MUTED);
      y = paragraph(doc, card.names, MARGIN, y, WIDTH, 11);
    }
    y += 4;
    doc.setFont('helvetica', 'normal').setTextColor(0, 0, 0);
    for (const task of card.tasks) {
      box(doc, MARGIN, y - 3.6, 4.2);
      y = paragraph(doc, task, MARGIN + 8, y, WIDTH - 8, 11.5) + 2.6;
    }
    const bottom = top + HEIGHT - 9;
    doc
      .setFont('helvetica', 'bold')
      .setFontSize(10)
      .setTextColor(...DANGER);
    doc.text(pdfText(options.emergency), MARGIN, bottom);
    if (options.assemblyPoints.length > 0) {
      doc.setTextColor(0, 0, 0);
      const points = `${options.assemblyPointsLabel}: ${options.assemblyPoints.join(' / ')}`;
      doc.text(fit(doc, points, WIDTH), MARGIN, bottom - 5.5);
    }
    doc
      .setFont('helvetica', 'normal')
      .setFontSize(8)
      .setTextColor(...MUTED);
    doc.text(pdfText(options.check), 210 - MARGIN, bottom, { align: 'right' });
  });
  return doc;
}

export type ReportContent = {
  school: string;
  title: string;
  date: string;
  facts: Array<[label: string, value: string]>;
  classes: { heading: string; columns: string[]; rows: string[][] };
  evaluation: {
    heading: string;
    answers: Array<[question: string, answer: string]>;
    remarksHeading: string;
    remarks?: string;
  };
  actions: { heading: string; none: string; items: string[] };
  footer: string;
  page: (page: number, pages: number) => string;
};

/** For the school's fire prevention file. Numbers only: no pupil is named in it. */
export async function evacuationReportPdf(content: ReportContent, logo?: PdfLogo): Promise<jsPDF> {
  const doc = await newDocument();
  let y = MARGIN;
  const room = (height: number) => {
    if (y + height <= BOTTOM) return;
    doc.addPage();
    y = MARGIN + 3;
  };
  const heading = (text: string) => {
    room(20);
    y += 8;
    doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(0, 0, 0);
    doc.text(pdfText(text), MARGIN, y);
    y += 7;
  };

  header(doc, content.school, content.date, logo);
  y += 12;
  doc.setFontSize(22).setTextColor(0, 0, 0);
  doc.text(fit(doc, content.title, WIDTH - 35), MARGIN, y);
  y += 10;

  content.facts.forEach(([label, value], i) => {
    const x = MARGIN + (i % 2) * (WIDTH / 2);
    doc
      .setFont('helvetica', 'normal')
      .setFontSize(10.5)
      .setTextColor(...MUTED);
    doc.text(fit(doc, label, 56), x, y);
    doc.setFont('helvetica', 'bold').setTextColor(0, 0, 0);
    doc.text(pdfText(value), x + 58, y);
    if (i % 2 === 1 || i === content.facts.length - 1) y += 6.5;
  });

  heading(content.evaluation.heading);
  for (const [question, answer] of content.evaluation.answers) {
    room(7);
    doc.setFont('helvetica', 'normal').setFontSize(10.5).setTextColor(0, 0, 0);
    doc.text(fit(doc, question, WIDTH - 32), MARGIN, y);
    doc.setFont('helvetica', 'bold').text(pdfText(answer), 210 - MARGIN, y, { align: 'right' });
    doc.setDrawColor(225, 225, 225).setLineWidth(0.15);
    doc.line(MARGIN, y + 2, 210 - MARGIN, y + 2);
    y += 6.5;
  }
  if (content.evaluation.remarks) {
    room(14);
    y += 3;
    doc.setFont('helvetica', 'bold').setFontSize(10.5);
    doc.text(pdfText(content.evaluation.remarksHeading), MARGIN, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    const lines = doc.splitTextToSize(pdfText(content.evaluation.remarks), WIDTH) as string[];
    for (const line of lines) {
      room(5);
      doc.text(line, MARGIN, y);
      y += 5;
    }
  }

  heading(content.actions.heading);
  const items = content.actions.items.length > 0 ? content.actions.items : [content.actions.none];
  for (const item of items) {
    doc.setFont('helvetica', 'normal').setFontSize(10.5).setTextColor(0, 0, 0);
    const lines = doc.splitTextToSize(pdfText(item), WIDTH) as string[];
    room(lines.length * 5);
    doc.text(lines, MARGIN, y);
    y += lines.length * 5 + 1.5;
  }

  heading(content.classes.heading);
  const { columns, rows } = content.classes;
  const columnWidth = (WIDTH - 30) / (columns.length - 1);
  const drawRow = (cells: string[], bold: boolean) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(bold ? 9 : 10);
    doc.setTextColor(...(bold ? MUTED : ([0, 0, 0] as [number, number, number])));
    cells.forEach((cell, i) =>
      i === 0
        ? doc.text(fit(doc, cell, 28), MARGIN, y)
        : doc.text(fit(doc, cell, columnWidth - 1), MARGIN + 30 + i * columnWidth, y, {
            align: 'right',
          }),
    );
    doc.setDrawColor(225, 225, 225).setLineWidth(0.15);
    doc.line(MARGIN, y + 1.8, 210 - MARGIN, y + 1.8);
    y += 6;
  };
  drawRow(columns, true);
  for (const row of rows) {
    if (y + 6 > BOTTOM) {
      room(6);
      drawRow(columns, true);
    }
    drawRow(row, false);
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    footer(doc, content.footer);
    doc.text(pdfText(content.page(i, pages)), 210 - MARGIN, 297 - 8, { align: 'right' });
  }
  return doc;
}
