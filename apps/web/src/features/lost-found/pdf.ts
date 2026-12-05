import type { jsPDF } from 'jspdf';
import { ACCENT, drawQr, fit, MUTED, newDocument, pdfText, PT, type PdfLogo } from '../labels/pdf';
import type { OwnerSlip } from './items';

/*
 * Printed material for the lost and found, made in the browser like the other PDFs:
 *  - slips for pupils whose name was on something (three per A4, like the reminder slips), for
 *    the class teacher to hand out;
 *  - a poster with a QR code to the public page, for the school gate or the newsletter.
 */

export type OwnerSlipTexts = {
  heading: string;
  intro: string;
  /** e.g. "nr. 12 · ligt in: rek aan het onthaal" */
  line: (item: OwnerSlip['items'][number]) => string;
  more: (count: number) => string;
  printedOn: string;
};

const SLIPS_PER_PAGE = 3;
const SLIP_HEIGHT = 297 / SLIPS_PER_PAGE;
const MARGIN = 14;
const WIDTH = 210 - 2 * MARGIN;
const ITEM_LINE = 6;

export async function ownerSlipsPdf(
  slips: OwnerSlip[],
  schoolName: string,
  texts: OwnerSlipTexts,
  logo?: PdfLogo,
): Promise<jsPDF> {
  const doc = await newDocument();
  slips.forEach((slip, i) => {
    const position = i % SLIPS_PER_PAGE;
    if (i > 0 && position === 0) doc.addPage();
    if (position > 0) {
      const y = position * SLIP_HEIGHT;
      doc.setDrawColor(180, 180, 180).setLineWidth(0.2).setLineDashPattern([2, 2], 0);
      doc.line(6, y, 204, y);
      doc.setLineDashPattern([], 0);
    }
    drawSlip(doc, slip, position * SLIP_HEIGHT, schoolName, texts, logo);
  });
  return doc;
}

function drawLogo(doc: jsPDF, logo: PdfLogo, right: number, y: number, maxHeight: number) {
  const height = Math.min(maxHeight, (logo.height / logo.width) * 30);
  const width = (logo.width / logo.height) * height;
  const format = logo.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
  doc.addImage(logo.dataUrl, format, right - width, y, width, height);
  return width;
}

function drawSlip(
  doc: jsPDF,
  slip: OwnerSlip,
  top: number,
  schoolName: string,
  texts: OwnerSlipTexts,
  logo?: PdfLogo,
) {
  let y = top + 12;
  const logoWidth = logo ? drawLogo(doc, logo, MARGIN + WIDTH, y - 4, 12) + 4 : 0;
  doc
    .setFont('helvetica', 'bold')
    .setFontSize(10)
    .setTextColor(...ACCENT);
  doc.text(fit(doc, schoolName, WIDTH - logoWidth), MARGIN, y);

  y += 9;
  doc.setFontSize(16).setTextColor(0, 0, 0);
  doc.text(pdfText(texts.heading), MARGIN, y);

  y += 8;
  doc.setFontSize(12);
  const name = fit(doc, slip.readerName, WIDTH * 0.7);
  doc.text(name, MARGIN, y);
  const nameEnd = doc.getTextWidth(name);
  if (slip.readerGroup) {
    doc
      .setFont('helvetica', 'normal')
      .setTextColor(...MUTED)
      .text(`  ·  ${pdfText(slip.readerGroup)}`, MARGIN + nameEnd, y);
  }

  y += 7;
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(0, 0, 0);
  const intro = doc.splitTextToSize(pdfText(texts.intro), WIDTH) as string[];
  doc.text(intro, MARGIN, y);
  y += intro.length * 10 * PT * 1.25 + 4;

  const bottom = top + SLIP_HEIGHT - 12;
  const room = Math.max(1, Math.floor((bottom - y) / ITEM_LINE));
  const shown = slip.items.length > room ? slip.items.slice(0, room - 1) : slip.items;
  for (const item of shown) {
    const detail = pdfText(texts.line(item));
    doc.setFont('helvetica', 'normal').setFontSize(10);
    const detailWidth = Math.min(doc.getTextWidth(detail), WIDTH * 0.5);
    doc.setFont('helvetica', 'bold').setTextColor(0, 0, 0);
    const what = [item.kind, item.description].filter(Boolean).join(': ');
    doc.text(fit(doc, `•  ${what}`, WIDTH - detailWidth - 6), MARGIN, y);
    doc.setFont('helvetica', 'normal').setTextColor(...MUTED);
    doc.text(fit(doc, detail, WIDTH * 0.5), MARGIN + WIDTH, y, { align: 'right' });
    y += ITEM_LINE;
  }
  if (shown.length < slip.items.length) {
    doc.setTextColor(...MUTED).text(texts.more(slip.items.length - shown.length), MARGIN, y);
  }

  doc
    .setFont('helvetica', 'normal')
    .setFontSize(8)
    .setTextColor(...MUTED);
  doc.text(pdfText(texts.printedOn), MARGIN, top + SLIP_HEIGHT - 7);
}

export type PosterTexts = { heading: string; body: string; scan: string; pickupInfo?: string };

/** One A4 page: a big question, the pickup rules, and a QR code that opens the public page. */
export async function posterPdf(
  url: string,
  schoolName: string,
  texts: PosterTexts,
  logo?: PdfLogo,
): Promise<jsPDF> {
  const doc = await newDocument();
  const margin = 20;
  const width = 210 - 2 * margin;
  let y = margin + 8;
  if (logo) drawLogo(doc, logo, 210 - margin, margin, 20);
  doc
    .setFont('helvetica', 'bold')
    .setFontSize(14)
    .setTextColor(...ACCENT);
  doc.text(fit(doc, schoolName, width - (logo ? 50 : 0)), margin, y);

  y += 30;
  doc.setFontSize(40).setTextColor(0, 0, 0);
  const heading = doc.splitTextToSize(pdfText(texts.heading), width) as string[];
  doc.text(heading, margin, y);
  y += heading.length * 40 * PT * 1.2 + 6;

  doc.setFont('helvetica', 'normal').setFontSize(16);
  const body = doc.splitTextToSize(pdfText(texts.body), width) as string[];
  doc.text(body, margin, y);
  y += body.length * 16 * PT * 1.3 + 10;

  const qrSize = 80;
  drawQr(doc, url, (210 - qrSize) / 2, y, qrSize, logo);
  y += qrSize + 10;
  doc.setFontSize(12).setTextColor(...MUTED);
  doc.text(pdfText(texts.scan), 105, y, { align: 'center' });
  y += 7;
  doc.setFont('helvetica', 'bold').setTextColor(0, 0, 0);
  doc.text(fit(doc, url, width), 105, y, { align: 'center' });

  if (texts.pickupInfo) {
    y += 16;
    doc.setFont('helvetica', 'normal').setFontSize(13);
    const info = doc.splitTextToSize(pdfText(texts.pickupInfo), width) as string[];
    doc.text(info, 105, y, { align: 'center' });
  }
  return doc;
}
