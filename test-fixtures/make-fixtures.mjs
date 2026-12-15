// Generates sample files used to test every tool: node test-fixtures/make-fixtures.mjs
import { PDFDocument, StandardFonts, rgb, degrees } from 'pdf-lib';
import * as D from 'docx';
import * as XLSX from 'xlsx';
import PptxGenJS from 'pptxgenjs';
import fs from 'fs';
import zlib from 'zlib';
import path from 'path';
import { fileURLToPath } from 'url';

const out = path.dirname(fileURLToPath(import.meta.url));

function png(w, h, fn) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b] = fn(x, y);
      const o = y * (w * 3 + 1) + 1 + x * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  const table = [];
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  const crc = (buf) => { let x = 0xffffffff; for (const b of buf) x = table[(x ^ b) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const pngBuf = png(400, 300, (x, y) => [Math.floor((x / 400) * 255), Math.floor((y / 300) * 255), 160 + ((x ^ y) & 63)]);
fs.writeFileSync(`${out}/sample.png`, pngBuf);
const lorem = 'Quarterly revenue grew by twelve percent compared with the previous year. The growth came mainly from the new subscription plans launched in the spring. Operating costs remained stable because the team automated invoice processing. Customer satisfaction scores improved in every region surveyed. The board approved a budget increase for research and development. Contact finance@example.com or call +1 555 123 4567 for details.';

async function mk(name, pages, opts = {}) {
  const doc = await PDFDocument.create();
  const f = await doc.embedFont(StandardFonts.Helvetica);
  const fb = await doc.embedFont(StandardFonts.HelveticaBold);
  const img = await doc.embedPng(pngBuf);
  for (let i = 1; i <= pages; i++) {
    const p = doc.addPage([595, 842]);
    p.drawText(`${opts.title || 'Annual Report'} - Section ${i}`, { x: 50, y: 780, size: 22, font: fb });
    let y = 740;
    let line = '';
    for (const w of lorem.split(' ')) {
      if (f.widthOfTextAtSize(line + w + ' ', 11) > 495) { p.drawText(line, { x: 50, y, size: 11, font: f }); y -= 16; line = ''; }
      line += w + ' ';
    }
    p.drawText(line, { x: 50, y, size: 11, font: f });
    y -= 30;
    const rows = [['Region', 'Q1', 'Q2', 'Q3'], ['North', '1200', '1350', '1410'], ['South', '980', '1020', '1100'], ['West', '1500', '1490', '1620']];
    rows.forEach((r, ri) => r.forEach((c, ci) => p.drawText(c, { x: 50 + ci * 110, y: y - ri * 18, size: 11, font: ri ? f : fb })));
    y -= 100;
    p.drawImage(img, { x: 50, y: y - 300, width: 400, height: 300 });
    p.drawText(`Page ${i}`, { x: 280, y: 30, size: 9, font: f, color: rgb(0.4, 0.4, 0.4) });
    if (opts.rotateLast && i === pages) p.setRotation(degrees(90));
  }
  doc.setTitle(name);
  fs.writeFileSync(`${out}/${name}.pdf`, await doc.save());
}
await mk('report', 4, { rotateLast: true });
await mk('appendix', 2, { title: 'Appendix' });

const docx = new D.Document({
  sections: [{
    children: [
      new D.Paragraph({ heading: D.HeadingLevel.HEADING_1, children: [new D.TextRun('Project Proposal')] }),
      new D.Paragraph({ children: [new D.TextRun({ text: 'Bold intro. ', bold: true }), new D.TextRun({ text: 'Italic part. ', italics: true }), new D.TextRun(lorem)] }),
      new D.Paragraph({ text: 'First bullet', bullet: { level: 0 } }),
      new D.Paragraph({ text: 'Second bullet', bullet: { level: 0 } }),
      new D.Table({ rows: [['Item', 'Cost'], ['Design', '$4,000'], ['Build', '$12,500']].map((r) => new D.TableRow({ children: r.map((c) => new D.TableCell({ children: [new D.Paragraph(c)] })) })) }),
      ...Array.from({ length: 40 }, (_, i) => new D.Paragraph(`Paragraph ${i + 1}. ${lorem}`)),
      new D.Paragraph({ children: [new D.ImageRun({ type: 'png', data: pngBuf, transformation: { width: 300, height: 225 } })] }),
    ],
  }],
});
fs.writeFileSync(`${out}/proposal.docx`, await D.Packer.toBuffer(docx));

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Name', 'Dept', 'Salary', 'Start'], ...Array.from({ length: 120 }, (_, i) => [`Employee ${i + 1}`, ['Sales', 'Ops', 'R&D'][i % 3], 40000 + i * 250, `2020-0${(i % 9) + 1}-15`])]), 'Staff');
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Wide', ...Array.from({ length: 25 }, (_, i) => `Col ${i + 1}`)], ['row', ...Array.from({ length: 25 }, (_, i) => i * 3.5)]]), 'Wide');
fs.writeFileSync(`${out}/staff.xlsx`, XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
fs.writeFileSync(`${out}/staff.csv`, 'a,b,c\n1,2,3\n4,5,6\n');

const pptx = new PptxGenJS();
let s = pptx.addSlide();
s.background = { color: '1C2333' };
s.addText('Quarterly Review', { x: 0.5, y: 2, w: 9, h: 1.2, fontSize: 40, color: 'FFFFFF', bold: true, align: 'center' });
s = pptx.addSlide();
s.addText('Highlights', { x: 0.5, y: 0.3, w: 9, h: 0.8, fontSize: 28, color: 'E0552B' });
s.addText([{ text: 'Revenue up 12%', options: { bullet: true } }, { text: 'Costs stable', options: { bullet: true } }], { x: 0.5, y: 1.3, w: 5, h: 2, fontSize: 18 });
s.addShape(pptx.ShapeType.rect, { x: 6, y: 1.3, w: 3, h: 2, fill: { color: '2F7D6D' } });
s.addImage({ data: 'data:image/png;base64,' + pngBuf.toString('base64'), x: 6, y: 3.5, w: 3, h: 1.8 });
s = pptx.addSlide();
s.addTable([[{ text: 'A' }, { text: 'B' }], [{ text: '1' }, { text: '2' }]], { x: 1, y: 1, w: 6 });
fs.writeFileSync(`${out}/review.pptx`, Buffer.from(await pptx.write({ outputType: 'arraybuffer' })));

fs.writeFileSync(`${out}/page.html`, '<!DOCTYPE html><html><head><style>body{font-family:Georgia;padding:10px}h1{color:#e0552b}.box{background:#eef;padding:12px;border-radius:8px}</style></head><body><h1>Hello HTML</h1><div class="box">Styled box with <b>bold</b> text.</div>' + Array.from({ length: 60 }, (_, i) => `<p>Line ${i + 1}: ${lorem}</p>`).join('') + '</body></html>');
console.log('fixtures written to', out);
