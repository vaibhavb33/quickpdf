// Extra page content for every tool: when to use it, practical tips, and two more questions.
// Pure data (no DOM) so the build step can pre-render it. Written from what each tool really does
// (see src/tools/*.js and src/howto.js) and from the questions people search for (Dec 2026 research:
// upload safety, size limits for online forms, scanned PDFs, signature validity, phone photos, true redaction).
const M = (use, tips, faq) => ({ use, tips, faq });

export const TOOL_MORE = {
  'merge-pdf': M(
    ['Combine a job application: CV, cover letter and certificates in one file.', 'Put monthly bank or card statements together for a loan or visa application.', 'Join scanned pages that came out of the scanner as separate PDFs.', 'Send one attachment instead of five when an email or upload form allows only one file.'],
    ['Name files with numbers (01, 02, 03) and use Sort by name to get the order right in one click.', 'Turn on “Insert a blank page between files” when the merged document will be printed double-sided, so each part starts on a new sheet.', 'If the merged file is too large for an upload form, run it through Compress PDF afterwards.'],
    [['Can I merge PDFs on my phone?', 'Yes. Merge PDF works in mobile Safari and Chrome. Choose the files from your phone’s storage, drag them into order and download the result.'],
      ['Can I merge password-protected PDFs?', 'Remove the password first with Unlock PDF (you need to know it), then merge the unlocked copies.']]),
  'split-pdf': M(
    ['Send only the chapter or section that someone needs, not the whole report.', 'Break a large scan into smaller files that fit an email or portal size limit.', 'Separate a combined invoice batch into one PDF per invoice.', 'Turn every page of a form pack into its own file for filing.'],
    ['Ranges can overlap or skip pages: 1-3, 3-5, 9 gives three files, and page 3 appears in two of them.', 'Use Every N pages for documents with a fixed length per section, such as two-page invoices.', 'Several outputs download as one ZIP; most phones and computers open ZIP files without extra apps.'],
    [['How do I split a PDF into two halves?', 'Choose Custom ranges and enter the two halves, for example 1-10, 11-20 for a 20-page file.'],
      ['Can I split a scanned PDF?', 'Yes. Splitting works on any PDF, scanned or not, because pages are copied without being read or re-rendered.']]),
  'organize-pdf': M(
    ['Fix a scan where some pages came out upside down and out of order.', 'Build one document from pages of several PDFs, for example selected pages of two reports.', 'Insert blank pages for notes or to keep chapters starting on the right-hand page.', 'Remove cover sheets, ads or duplicate pages before sharing.'],
    ['Use Insert blank page to add a separator or notes page anywhere in the document.', 'Rotate single pages in place: the change is saved in the file, not just the preview.', 'Your original files are never changed, so you can always start again from them.'],
    [['What is the difference between Organize PDF and Merge PDF?', 'Merge joins whole files in order. Organize lets you work page by page: move, rotate, delete or insert individual pages across files.'],
      ['Is there a page limit?', 'No fixed limit. Files can be up to 100 MB each; very long documents depend on your device’s memory.']]),
  'reorder-pdf-pages': M(
    ['Put pages back in order after scanning a double-sided document in two passes.', 'Move an appendix or summary page to the front.', 'Reverse a document that was scanned last page first.', 'Rearrange slides exported as a PDF before a meeting.'],
    ['Drag a thumbnail and drop it between two others; the rest move to make room.', 'Use Reverse first, then fine-tune individual pages, when most of the order is backwards.', 'Check the page numbers printed on the pages themselves: they will not update, because they are part of the page content.'],
    [['Does reordering change the page content?', 'No. Pages are moved exactly as they are; text, images and quality stay the same.'],
      ['Can I reorder pages on a phone?', 'Yes. Touch and drag thumbnails in a mobile browser.']]),
  'remove-pdf-pages': M(
    ['Delete blank pages left by a scanner or a print-to-PDF export.', 'Remove pages with personal details before sharing a document (use Redact PDF for parts of a page).', 'Cut terms-and-conditions pages from a quote you are forwarding.', 'Make a long file small enough for an upload limit.'],
    ['Type ranges like 1, 4-6, 12 for long files instead of clicking every page.', 'Look at the thumbnails before saving to confirm the right pages are marked.', 'To keep only a few pages, Extract PDF Pages is quicker than deleting the rest.'],
    [['Can I remove a page from a PDF on a Mac or iPhone without software?', 'Yes. Open Remove PDF Pages in Safari, choose the file, tap the pages and save. Nothing needs to be installed.'],
      ['Are removed pages really gone?', 'Yes. The new PDF is rebuilt with only the remaining pages; removed pages are not hidden inside it.']]),
  'extract-pdf-pages': M(
    ['Share a single signed page of a contract without the rest.', 'Pull one chapter from an e-book or manual you own.', 'Save the payslip page you need from a combined HR document.', 'Collect pages from a report into a short handout.'],
    ['Choose Separate PDFs to get one file per selected page in a ZIP.', 'Type ranges such as 2-4, 9 to select pages quickly in long documents.', 'Need the pages as pictures? Use PDF to JPG or PDF to PNG instead.'],
    [['Does extracting change the original file?', 'No. The original stays as it was; the selected pages are saved as a new PDF.'],
      ['Can I extract pages from a protected PDF?', 'If it has an open password, unlock it first with Unlock PDF using that password.']]),
  'rotate-pdf': M(
    ['Fix scanned pages that are sideways or upside down.', 'Turn landscape tables or drawings so they read correctly on screen.', 'Prepare a document for printing where some pages are in a different orientation.', 'Correct phone photos converted to PDF in the wrong direction.'],
    ['Rotate all pages with one click, then fix single exceptions with the arrows on their thumbnails, and click Rotate & save PDF.', 'Rotation is set in 90° steps, which keeps the page content untouched.', 'If a page is only slightly crooked (a skewed scan), rotation will not straighten it; rescanning gives the best result.'],
    [['How do I rotate only one page in a PDF?', 'Use the rotate arrow on that page’s thumbnail, then click Save PDF.'],
      ['Can I rotate a PDF on my phone and save it?', 'Yes. The rotation is written into the downloaded file, so it stays correct when you open it in any app.']]),
  'compress-pdf': M(
    ['Get a PDF under the size limit of a job portal, visa form or university upload, often 1 MB, 500 KB or 200 KB.', 'Make scanned documents small enough to email.', 'Shrink presentations exported to PDF with full-size photos.', 'Save storage space when archiving many PDFs.'],
    ['Try Balanced first. If the file is still too big, use Strong, which reduces large photos further.', 'Turn on “Remove document metadata” to drop the title, author and XMP data you may not want to share.', 'Text-only PDFs are already small; most of the reduction comes from photos and scans inside the file.'],
    [['Can I compress a PDF to 100 KB or 200 KB?', 'Often, yes, for text documents and scans with a few pages. Choose Strong; if it is still too large, remove pages you do not need or split the file.'],
      ['Is it safe to compress PDFs online?', 'With PDFShots the file is compressed in your browser and never uploaded, so ID documents and statements stay on your device.']]),
  'repair-pdf': M(
    ['Open a PDF that shows “file is damaged” or “could not be opened” in your reader.', 'Recover an attachment that was cut short during download.', 'Fix a PDF exported by a program that wrote a broken file structure.', 'Rescue pages from a file that opens but shows errors or blank pages.'],
    ['Try downloading the file again first: a truncated download is the most common cause.', 'If the repaired copy is missing pages, those pages were not in the file; only readable pages can be recovered.', 'After repair, re-save important documents with Compress PDF (Light) to get a clean, standard file.'],
    [['What does “PDF file is damaged” mean?', 'It usually means the index that tells a reader where each part of the file is (the cross-reference table) is broken or missing. Repair PDF rebuilds it.'],
      ['Can Repair PDF remove a password?', 'No. To remove a password you know, use Unlock PDF.']]),
  'ocr-pdf': M(
    ['Make scanned contracts, letters and receipts searchable with Ctrl+F.', 'Copy text out of a scanned document instead of retyping it.', 'Prepare a scan for PDF to Word, PDF to Excel or Summarize PDF.', 'Make archived paper records findable by desktop search.'],
    ['Pick the document’s language, or several if it mixes languages; this improves accuracy a lot.', '“Skip pages that already have text” saves time on mixed files where only some pages are scanned.', 'Choose “More accurate” for small print or poor scans and “Faster” for clean, large text.'],
    [['Is OCR accurate for handwriting?', 'OCR works best on printed text. Neat handwriting is sometimes recognised, but expect mistakes.'],
      ['Does OCR change how my PDF looks?', 'No. The recognised text is added as an invisible layer behind the original image.']]),
  'jpg-to-pdf': M(
    ['Turn photos of receipts or documents taken on a phone into one PDF.', 'Combine scanned images into a single file for an application.', 'Make a printable PDF from a set of pictures.', 'Send several images as one attachment.'],
    ['Pick A4 or Letter to get pages that print at a standard size; choose “Same as image” to make each page exactly the size of its picture.', 'Add margins when the PDF will be printed, so nothing is cut at the edge.', 'Drag images to set the page order before converting.'],
    [['How do I make one PDF from several photos on my iPhone or Android?', 'Open JPG to PDF in your phone’s browser, choose the photos from your gallery, arrange them and convert. They are combined into one PDF.'],
      ['Are my photos uploaded?', 'No. The PDF is built in your browser, so photos never leave your phone or computer.']]),
  'png-to-pdf': M(
    ['Save screenshots as a single PDF for a bug report or tutorial.', 'Turn diagrams and charts into a printable document.', 'Combine scanned PNG pages into one file.', 'Convert GIF or BMP images to a modern PDF.'],
    ['Use PNG for screenshots and text: it stays sharp, where JPG can blur fine lines.', 'Choose landscape orientation for wide screenshots.', 'Very large PNGs make large PDFs; run Compress PDF afterwards if the size matters.'],
    [['What is the difference between PNG to PDF and JPG to PDF?', 'Both make a PDF from images. PNG to PDF keeps images lossless and also accepts GIF and BMP; JPG to PDF is for photos in JPG or WebP.'],
      ['Can I convert many screenshots at once?', 'Yes. Choose them together; each becomes a page in one PDF.']]),
  'word-to-pdf': M(
    ['Send a CV or cover letter that looks the same on every device.', 'Submit an assignment or report where a PDF is required.', 'Share a contract or letter that should not be edited by accident.', 'Convert a .docx when you do not have Microsoft Word installed.'],
    ['Pick the page size that matches your document (A4 or Letter) so lines break in the same places.', 'Use real Word headings (Heading 1, Heading 2) in your document; they come through as clear headings in the PDF.', 'For complex layouts with floating text boxes, check the PDF before sending.'],
    [['Can I convert Word to PDF without Microsoft Office?', 'Yes. PDFShots reads the .docx file in your browser, so you do not need Word or an Office subscription.'],
      ['Is it safe to convert a confidential Word document online?', 'With PDFShots the document is converted on your device and never uploaded.']]),
  'powerpoint-to-pdf': M(
    ['Share a presentation with people who do not have PowerPoint.', 'Send handouts after a talk or class.', 'Submit slides to a conference or teacher that requires a PDF.', 'Make a deck that cannot be edited by accident.'],
    ['Save older .ppt files as .pptx in PowerPoint or Google Slides before converting.', 'Embedded videos and animations cannot play in a PDF; each slide is saved in its final state.', 'Large photos make large PDFs; compress the result if you need to email it.'],
    [['Will my fonts look the same?', 'Text is drawn with standard fonts that match the layout; unusual fonts may look slightly different.'],
      ['Can I convert Google Slides to PDF?', 'Download the deck from Google Slides as .pptx, then convert it here.'],
      ['Is my presentation uploaded?', 'No. The .pptx file is read and turned into a PDF inside your browser, so unreleased plans, pitch decks and client work stay on your device.']]),
  'excel-to-pdf': M(
    ['Send an invoice, timesheet or price list as a fixed PDF.', 'Print a budget or schedule with clean page breaks.', 'Share a report with someone who does not have Excel.', 'Turn a CSV export into a readable document.'],
    ['Choose landscape for wide sheets; columns are scaled to fit the page width.', 'Turn on “Print sheet names as headings” when converting several sheets, so each section is labelled.', 'Hide or delete helper columns in your spreadsheet before converting.'],
    [['Can I convert only one sheet?', 'Yes. Choose which sheets to include before converting.'],
      ['Does it work with Google Sheets?', 'Download the sheet as .xlsx or .csv from Google Sheets, then convert it here.']]),
  'html-to-pdf': M(
    ['Save a receipt or booking confirmation page as a PDF.', 'Turn an HTML email template or report into a shareable document.', 'Archive a web page you saved to your computer.', 'Make a PDF from HTML code you are writing or testing.'],
    ['Save web pages as “Web page, complete” so images and styles are saved alongside the HTML.', 'Use the paste option for quick tests of a snippet of HTML.', 'For a page you are viewing right now, your browser’s Print → Save as PDF is another option.'],
    [['Why can’t I just paste a URL?', 'Browsers block one website from reading another website’s pages, so PDFShots cannot fetch a URL for you. Saving the page first works around this.'],
      ['Are links clickable in the PDF?', 'The page is rendered as it looks on screen; check the result if clickable links matter to you.']]),
  'pdf-to-jpg': M(
    ['Post a page of a PDF on social media or in a chat app.', 'Insert a PDF page into a slide deck or document as a picture.', 'Get thumbnails or previews of a document.', 'Share a page with someone whose device has trouble opening PDFs.'],
    ['Use 150 dpi for screens and 300 dpi for print.', 'Lower the JPG quality for smaller files when sending many pages.', 'Choose only the pages you need to avoid a large ZIP.'],
    [['How do I convert a PDF to JPG on my phone?', 'Open PDF to JPG in your mobile browser, choose the PDF and convert. One page downloads as a JPG; several come as a ZIP.'],
      ['Is the conversion free with no watermark?', 'Yes. The images are exactly the rendered pages, with nothing added.']]),
  'pdf-to-png': M(
    ['Get crisp images of diagrams, charts or code for documentation.', 'Use a PDF page in a design tool that prefers PNG.', 'Make high-resolution images of slides.', 'Capture a page with fine text that JPG would blur.'],
    ['Use 300 dpi when the image will be printed or zoomed in.', 'Convert only selected pages to keep file sizes down; PNG files are bigger than JPG.', 'For photos inside a PDF, PDF to JPG usually gives smaller files.'],
    [['Does PDF to PNG keep transparency?', 'Pages are rendered on a white background, as they look in a PDF reader.'],
      ['Can I convert a multi-page PDF to PNG?', 'Yes. Each page becomes a PNG, and they download together as a ZIP.'],
      ['Which resolution should I choose?', '72 dpi matches the page’s size on screen and gives small files, 150 dpi is sharp on most displays and in documents, and 300 dpi is the usual choice for printing or zooming in on details.']]),
  'pdf-to-word': M(
    ['Update an old CV or letter you only have as a PDF.', 'Reuse text from a report without retyping it.', 'Edit a contract draft someone sent as a PDF.', 'Fill in a document that was not made as a fillable form.'],
    ['Choose Editable text to rebuild paragraphs and headings; choose Exact look when appearance matters more than editing.', 'For scanned PDFs run OCR PDF first, so the converter has text to work with.', 'Check tables and multi-column pages after converting; they may need small fixes.'],
    [['Does PDF to Word keep the formatting?', 'Paragraphs, headings, bold, italic and font sizes are rebuilt. Exact positions of columns, text boxes and images may need tidying in Word.'],
      ['Can I convert a scanned PDF to Word?', 'Yes, in two steps: run OCR PDF to add a text layer, then convert the result with PDF to Word.']]),
  'pdf-to-powerpoint': M(
    ['Present a PDF report in a meeting using PowerPoint or Google Slides.', 'Reuse pages of a PDF as slides in a new deck.', 'Turn a PDF handout back into a presentation you can add to.', 'Keep a perfect copy of the page design as slides.'],
    ['Keep “Copy each page’s text into the speaker notes” on if you want to reuse the wording.', 'Choose High image quality for decks that will be shown on a large screen.', 'Add your own slides around the converted pages in PowerPoint afterwards.'],
    [['Can I edit the text on the converted slides?', 'Each page is placed as a picture so it looks exactly like the PDF. The text is in the speaker notes, ready to copy into new text boxes.'],
      ['Will it open in Keynote?', 'Yes. Keynote, Google Slides and LibreOffice Impress all open .pptx files.']]),
  'pdf-to-excel': M(
    ['Get bank or card statement transactions into a spreadsheet.', 'Reuse figures from a financial report or invoice.', 'Move a price list or inventory table out of a PDF.', 'Analyse tables from a research paper.'],
    ['Works best with PDFs that have selectable text; for scans, run OCR PDF first.', 'For a table that runs over several pages, choose “All pages in one sheet” so the rows stay together.', 'Check number formats after converting, especially dates and currencies.'],
    [['Can I convert a bank statement PDF to Excel?', 'Yes, if the statement has selectable text. The transactions are placed into rows and columns, and the file never leaves your device.'],
      ['Does it work with Google Sheets?', 'Yes. Upload the .xlsx file to Google Sheets to open it.']]),
  'pdf-to-pdfa': M(
    ['Submit documents to a court e-filing system or public authority that requires PDF/A.', 'Archive contracts, invoices and records for the long term.', 'Prepare theses and dissertations for a university repository.', 'Store documents that must open the same way in many years.'],
    ['Choose PDF/A-2b unless the recipient asks for PDF/A-1b.', 'If fonts are missing from the file, “Flatten pages” makes pages compliant by turning them into images with an invisible, searchable text layer.', 'Validate important submissions with a dedicated checker such as veraPDF.'],
    [['What is the difference between PDF/A-1b and PDF/A-2b?', 'PDF/A-1b is the oldest version and most widely required. PDF/A-2b is newer and supports more modern PDF features such as transparency and JPEG 2000.'],
      ['Can a PDF/A file have a password?', 'No. The standard forbids encryption, so remove any password with Unlock PDF first.']]),
  'edit-pdf': M(
    ['Fix a typo, a date or a name in a PDF without the original file.', 'Fill in a form that is not fillable by adding text boxes.', 'Add your signature, initials or a company logo.', 'Highlight, comment on and mark up a document for review.'],
    ['Keep replacement text close to the original length, because PDF text does not reflow like a word processor.', 'Use Whiteout to cover something and type over it, and Redact PDF when the hidden content must be removed for good.', 'Use Preview after Apply changes to check every page before you download.'],
    [['Is there a free PDF editor without a watermark?', 'Yes. PDFShots adds no watermark, and editing is free with no account and no limit on files.'],
      ['Can I edit a scanned PDF?', 'You can add text, images, shapes and signatures on top of a scan. To change the scanned words themselves, run OCR PDF first or convert with PDF to Word.']]),
  'add-watermark': M(
    ['Mark a draft, quote or proposal as DRAFT or CONFIDENTIAL.', 'Add your logo to documents you share with clients.', 'Discourage copying of course materials or photos.', 'Label copies of ID documents with their purpose, for example “For rental application only”.'],
    ['Use 20–40% opacity so the watermark is visible but the page stays readable.', 'For a logo, turn on “Remove white background” so the white box around it disappears.', 'Apply to a page range when only some pages need the mark.'],
    [['How do I watermark a copy of my ID or passport?', 'Choose the PDF, type a short purpose line, set a diagonal rotation and medium opacity, and add the watermark. The file stays on your device.'],
      ['Can I add a watermark to every page?', 'Yes. It is added to all pages unless you choose a range.']]),
  'add-page-numbers': M(
    ['Number a report, thesis or manual before printing.', 'Add numbers to a merged document so people can refer to pages.', 'Number legal bundles and exhibits.', 'Continue numbering across documents by setting a start number.'],
    ['Turn on “Don’t number the first page (cover)” for documents with a title page.', 'Roman numerals (i, ii, iii) suit front matter such as contents and prefaces.', 'Bottom center is the most common position for printed documents.'],
    [['Can I use “Page 1 of 10” format?', 'Yes. Choose that format and the total page count is filled in automatically.'],
      ['Can I number only some pages?', 'Yes. Choose which pages to number before applying.'],
      ['Can I change the font or size of the numbers?', 'Yes. Pick Helvetica, Times or Courier and set the font size; the live preview shows the result on the first page before you apply it.']]),
  'crop-pdf': M(
    ['Remove wide white margins so pages are easier to read on a phone or e-reader.', 'Cut a figure or table out of a page to share.', 'Trim scanner borders and shadows around a page.', 'Make slides exported with extra space fill the screen.'],
    ['Type margins in points for precision (72 pt = 1 inch).', 'Apply to all pages for consistent documents, or a range for mixed layouts.', 'Cropping hides the area outside the box; use Redact PDF if that area holds private information.'],
    [['Does cropping reduce the file size?', 'Not much, because the hidden part of the page is kept. To make the file smaller, use Compress PDF.'],
      ['Can I undo a crop?', 'Your original file is unchanged, so you can crop it again with different margins.'],
      ['Can I crop just one page?', 'Yes. Choose This page or a custom range under Apply to, and the other pages keep their full size.']]),
  'protect-pdf': M(
    ['Send payslips, tax forms or medical records by email more safely.', 'Share a contract that only the intended person should open.', 'Store personal documents in cloud storage with an extra lock.', 'Stop recipients printing or copying a document (with permissions).'],
    ['Use a long passphrase of four or more random words; it is stronger and easier to remember than a short password.', 'Send the password through a different channel than the file, for example by text message.', 'Leave “Allow printing” on if the recipient needs a paper copy.'],
    [['Is PDF password protection secure?', 'With 256-bit AES and a strong password, yes: the file cannot be opened without the password. Permission settings (no printing or copying) are respected by most readers but are easier to bypass.'],
      ['Is it safe to type my password into an online tool?', 'With PDFShots the password and the file stay in your browser; encryption happens on your device.']]),
  'unlock-pdf': M(
    ['Stop typing a password every time you open your own bank or utility statements.', 'Remove a password before merging, compressing or editing a file.', 'Remove printing or copying restrictions from a document you are allowed to use.', 'Prepare a file for archiving as PDF/A, which does not allow encryption.'],
    ['Many statement passwords follow a pattern given in the email, such as your date of birth or part of your ID number.', 'Keep the unlocked copy somewhere private, since it no longer needs a password.', 'To lock it again with your own password, use Protect PDF.'],
    [['How do I remove a password from a PDF on my phone?', 'Open Unlock PDF in your mobile browser, choose the file, type the password and download the unlocked copy.'],
      ['I forgot the password. Can PDFShots recover it?', 'No. PDFShots does not crack or guess passwords. Ask the sender for the password or a new copy.']]),
  'sign-pdf': M(
    ['Sign a rental agreement, offer letter or consent form without printing it.', 'Initial every page of a contract.', 'Add a signature and date to a form before emailing it back.', 'Sign documents on your phone when you are away from a computer.'],
    ['Draw with a mouse, trackpad or finger; or type your name and pick a handwriting font for a neat result.', 'Upload a photo of your signature on white paper for the most natural look.', 'Use the date option to add today’s date next to the signature.'],
    [['Is signing a PDF online legally binding?', 'For most everyday agreements a simple electronic signature is accepted under laws such as the US ESIGN Act and the EU eIDAS regulation. Some documents, such as wills, may need special formalities; check what yours requires.'],
      ['Can someone else sign the same PDF?', 'Yes. Send them the signed PDF and they can add their signature with Sign PDF too.']]),
  'redact-pdf': M(
    ['Remove account numbers, addresses and ID numbers before sharing a document.', 'Prepare documents for a freedom-of-information or legal disclosure.', 'Hide personal data of other people in a report.', 'Share a statement while keeping balances or transactions private.'],
    ['Use search with “Match case” off to catch every spelling of a name.', 'Turn on “Also remove document metadata” to strip the title and author information too.', 'After redacting, try selecting the area in a PDF reader: nothing should be there.'],
    [['Why isn’t a black box enough?', 'A shape drawn over text only covers it; the words are still in the file and can be copied out. Redact PDF flattens the page so the text is truly removed.'],
      ['Can redaction be undone?', 'Not from the redacted file, which is the point. Keep your original somewhere safe in case you need it.']]),
  'summarize-pdf': M(
    ['Get the gist of a long report, paper or contract before reading it in full.', 'Prepare for a meeting by pulling out the key points of the documents.', 'Check whether a document is relevant before you spend time on it.', 'Make study notes from course readings.'],
    ['Start with Short for a quick overview and switch to Detailed for more depth.', 'Use the page references to jump to the original wording.', 'For scanned documents run OCR PDF first, so there is text to summarize.'],
    [['Is the AI PDF summarizer free?', 'The default summary mode is free and runs in your browser. AI mode uses your own Anthropic API key, billed by Anthropic.'],
      ['How long a PDF can it summarize?', 'Long documents work in the default mode. In AI mode very long files may be shortened to fit the model’s limits.']]),
  'chat-with-pdf': M(
    ['Find the clause about cancellation or payment terms in a contract.', 'Look up a figure or definition in a long report.', 'Ask questions about course readings while studying.', 'Check what a manual says about a specific error or setting.'],
    ['Ask specific questions using words likely to appear in the document.', 'Open the cited page to read the answer in context.', 'Turn on AI mode for answers written in your own words, with page citations.'],
    [['Is chatting with a PDF private?', 'In the default mode everything runs in your browser. In AI mode, only the extracted text goes from your browser to Anthropic.'],
      ['Which documents work best?', 'PDFs with selectable text, such as reports, contracts and manuals. Run OCR PDF first for scans.']]),
  'translate-pdf': M(
    ['Understand a letter, contract or manual written in another language.', 'Translate documents for study or research.', 'Get a working translation before ordering a certified one.', 'Read official documents from another country.'],
    ['Pick the source language yourself if automatic detection is unsure.', 'Download the result as text with page markers to keep track of where each part came from.', 'For scanned documents run OCR PDF first.'],
    [['Is the translation certified?', 'No. It is a machine translation for understanding. Official uses usually need a certified translator.'],
      ['Does it work on my phone?', 'In mobile browsers you can translate with AI mode using your own Anthropic API key; on-device translation needs desktop Chrome 138 or newer.']]),
  'pdf-to-text': M(
    ['Copy the text of a PDF into notes, an email or a document.', 'Feed a PDF’s text into another tool or script.', 'Search inside many PDFs by turning them into plain text.', 'Read a PDF on a device that handles text better than PDFs.'],
    ['Choose “Join into paragraphs” for flowing text and “Keep lines” for poems, code or addresses.', 'Keep “Add [Page N] markers” on to know which page each part came from.', 'For scanned PDFs run OCR PDF first.'],
    [['How do I copy text from a PDF that won’t let me select it?', 'If the PDF is a scan, run OCR PDF first. If it has a password with copy restrictions, unlock it with the password, then extract the text.'],
      ['What format is the output?', 'A plain UTF-8 .txt file that opens in any text editor.']]),
};
