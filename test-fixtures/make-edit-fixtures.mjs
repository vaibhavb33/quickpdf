import { jsPDF } from 'jspdf';
import { PDFDocument, StandardFonts, PDFName, PDFString, rgb } from 'pdf-lib';
import fs from 'fs';
const out = process.argv[2];
// Fixtures for the PDF editor: node test-fixtures/make-edit-fixtures.mjs test-fixtures
// 1) Embedded TrueType fonts (Type0 / Identity-H with ToUnicode), like Word/Chrome output.
const d = new jsPDF({ unit: 'pt', format: 'a4' });
const b64 = (p) => fs.readFileSync(p).toString('base64');
d.addFileToVFS('georgia.ttf', b64('C:/Windows/Fonts/georgia.ttf')); d.addFont('georgia.ttf', 'Georgia', 'normal');
d.addFileToVFS('arial.ttf', b64('C:/Windows/Fonts/arial.ttf')); d.addFont('arial.ttf', 'Arial', 'normal');
d.setFont('Georgia', 'normal'); d.setFontSize(22); d.setTextColor(20, 60, 140);
d.text('Service Agreement', 60, 80);
d.setFont('Arial', 'normal'); d.setFontSize(12); d.setTextColor(30, 30, 30);
d.text('This agreement is made between Northwind Ltd and the Client.', 60, 120);
d.text('Payment is due within 30 days of the invoice date.', 60, 140);
d.text('Left column', 60, 180); d.text('Right column', 330, 180);
d.setFont('Georgia', 'normal'); d.text('Signed in Lisbon on 3 March.', 60, 220);
d.addPage(); d.setFont('Arial', 'normal'); d.text('Second page: Northwind Ltd keeps a copy.', 60, 80);
fs.writeFileSync(out + '/fonts.pdf', Buffer.from(d.output('arraybuffer')));
// 2) A fillable form with an existing link.
const pdf = await PDFDocument.create();
const page = pdf.addPage([595, 842]);
const f = await pdf.embedFont(StandardFonts.Helvetica);
page.drawText('Application form', { x: 60, y: 780, size: 20, font: f });
page.drawText('Full name:', { x: 60, y: 730, size: 12, font: f });
page.drawText('Subscribe:', { x: 60, y: 690, size: 12, font: f });
page.drawText('Country:', { x: 60, y: 650, size: 12, font: f });
page.drawText('Plan:', { x: 60, y: 610, size: 12, font: f });
page.drawText('Visit example.org for help', { x: 60, y: 560, size: 12, font: f, color: rgb(0, 0, .8) });
const form = pdf.getForm();
const tf = form.createTextField('name'); tf.addToPage(page, { x: 150, y: 724, width: 200, height: 20 });
const cb = form.createCheckBox('subscribe'); cb.addToPage(page, { x: 150, y: 686, width: 14, height: 14 });
const dd = form.createDropdown('country'); dd.setOptions(['Portugal', 'Spain', 'France']); dd.addToPage(page, { x: 150, y: 644, width: 150, height: 20 });
const rg = form.createRadioGroup('plan'); rg.addOptionToPage('basic', page, { x: 150, y: 606, width: 14, height: 14 }); rg.addOptionToPage('pro', page, { x: 220, y: 606, width: 14, height: 14 });
const link = pdf.context.register(pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [60, 555, 210, 572], Border: [0, 0, 0], A: { Type: 'Action', S: 'URI', URI: PDFString.of('https://example.org/help') } }));
page.node.set(PDFName.of('Annots'), pdf.context.obj([...page.node.Annots().asArray(), link]));
fs.writeFileSync(out + '/form.pdf', await pdf.save());
console.log('done');
