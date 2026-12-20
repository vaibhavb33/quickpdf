export default {
'scanned-pdf-to-word': `
You open a PDF in Word and get a page of jumbled symbols, or one big picture you cannot edit. That usually means the PDF is a scan. A scanned PDF is a photo of a page, not text. To turn it into a Word document you can edit, the text has to be recognised first. This guide shows the two-step method to convert a scanned PDF to Word, and how to get a clean result.

## How to tell if your PDF is scanned

Try to select a word with your mouse or finger.

- If you can highlight single words, the PDF has real text. You can convert it straight to Word.
- If the whole page highlights as one block, or nothing highlights, the page is an image. You need OCR first.

Another quick test: press Ctrl+F and search for a word you can see on the page. If it is not found, the page is a scan.

## Step 1: Run OCR to recognise the text

OCR stands for optical character recognition. It looks at the image of each page and works out which letters are there.

1. Open [OCR PDF](/ocr-pdf) and choose your scanned file.
2. Select the document's language. If it mixes languages, select each of them; this improves accuracy a lot.
3. Choose **More accurate** for small print or older scans, or **Faster** for clean, large text.
4. Click Run OCR and download the result.

![The OCR PDF tool with language choices and accuracy settings](/blog/shots/ocr-pdf.webp "Pick the document's language for the best results. The OCR engine downloads once and is then cached.")

The OCR engine runs in your browser. The first time, it downloads the engine and your language data, about 2 to 15 MB per language. After that, it is cached. Your PDF is never uploaded.

The new PDF looks exactly like the scan, but it now has an invisible text layer behind the image. That text is what the next step uses.

[[tool:ocr-pdf]]

## Step 2: Convert the result to Word

1. Open [PDF to Word](/pdf-to-word) and choose the OCR'd PDF.
2. Choose **Editable text**. It rebuilds paragraphs, headings, bold and italic as real Word text.
3. Click Convert to Word and open the .docx file.

If you only need a Word file that looks identical and do not plan to edit it, choose **Exact look** instead. Each page becomes a picture in the document. It looks perfect, but you cannot change the words.

[[tool:pdf-to-word]]

## How to get better OCR results

Most OCR problems start with the scan. Small changes make a big difference.

- **Scan at 300 dpi.** It is the standard for good recognition. Go to 400 dpi only for very small text under about 10 point.
- **Keep pages straight.** Skewed pages confuse recognition. A flatbed scanner helps.
- **Use good contrast.** Faded ink, grey paper and shadows reduce accuracy.
- **Avoid heavy compression.** Blurry JPG artefacts around letters cause mistakes.
- **Clean pages are easier.** Stamps, highlighter and handwriting in the margins can produce stray characters.

## What to expect from the Word file

Be realistic: no converter turns every scan into a perfect Word document. Here is what usually comes through well, and what needs checking.

| Usually fine | Check and tidy |
|---|---|
| Paragraphs and line breaks | Tables with many columns |
| Headings and font sizes | Multi-column layouts, like newsletters |
| Bold and italic text | Headers, footers and page numbers |
| Lists | Text over photos or coloured backgrounds |

Read the document through once. OCR can mix up similar characters, such as 0 and O, or 1 and l. Numbers in invoices and contracts deserve a careful look.

## When Word is not the right target

Sometimes you do not need Word at all.

- **Just want to search or copy text?** OCR alone is enough. See [how to make a scanned PDF searchable](/blog/make-scanned-pdf-searchable).
- **Need the plain text?** Use [PDF to Text](/pdf-to-text) after OCR. Our guide on [copying text from a PDF](/blog/copy-text-from-pdf) has more tips.
- **Small change only?** If you need to fix one date or add a line, you can [edit the PDF directly](/blog/edit-pdf-without-acrobat) without converting it.

## A worked example

You have a scanned two-page letter from 2014 and need to update the address and date for a new version.

1. Run OCR with English selected and "More accurate". It takes about half a minute.
2. Convert the result with PDF to Word in Editable text mode.
3. In Word, fix the two or three characters OCR misread, such as a 0 that came out as O in the postcode.
4. Change the address and date, then save the document as a PDF again.

If you only needed to change the date, editing the PDF directly would have been faster. Choose the route that matches the size of the change.

## Common questions

### Can I convert handwriting to Word?

OCR works best on printed text. Neat handwriting is sometimes recognised, but expect many mistakes. Typing handwritten notes is usually faster.

### Why does my converted document have odd spacing?

Scans rarely have perfectly even lines, so OCR adds line breaks where the page had them. In Word, use Find and Replace to remove extra breaks, or reflow the paragraphs by hand.

### Is it safe to convert confidential scans?

With PDFShots, both OCR and conversion run on your device. The scan is never uploaded, which matters for contracts, medical letters and ID documents.
`,

'make-scanned-pdf-searchable': `
A folder of scanned documents is only useful if you can find things in it. When a PDF is a scan, Ctrl+F finds nothing, you cannot copy a sentence and your computer's search ignores the contents. The fix is OCR: it recognises the text in the images and adds it to the PDF as a hidden layer. This guide shows how to make a scanned PDF searchable and how to scan for the best results.

## What a searchable PDF actually is

A searchable PDF keeps the original scan exactly as it looks. Behind each page image, OCR adds a layer of invisible text, placed where the words are on the page. You still see the scan, but your PDF reader can now:

- Find words with Ctrl+F or Cmd+F.
- Let you select and copy text.
- Read the text aloud with screen readers.
- Be indexed by desktop search, so the file shows up when you search your computer.

Because the visible page does not change, a searchable PDF is safe to use for official documents. Nothing is retyped or reformatted.

## How to make a scanned PDF searchable

1. Open [OCR PDF](/ocr-pdf) and choose the scanned file. It is processed on your device; the file is not uploaded.
2. Select the language of the document. You can choose more than one if it mixes languages.
3. Choose the accuracy. **More accurate** is best for small or faded print. **Faster** works well for clean pages with large text.
4. Leave **Skip pages that already have text** on. It saves time when only some pages are scanned.
5. Click Run OCR and download the searchable copy.

![The OCR PDF tool ready to add a searchable text layer](/blog/shots/ocr-pdf.webp "OCR adds an invisible text layer. The scanned page looks exactly the same.")

[[tool:ocr-pdf]]

The first time you use a language, its data downloads once (about 2 to 15 MB) and your browser caches it.

## Scan settings that give better results

OCR can only read what it can see. If you are scanning new documents, these settings help.

| Setting | Recommendation | Why |
|---|---|---|
| Resolution | 300 dpi | The usual sweet spot for accuracy and file size |
| Small print (under 10 pt) | 400 dpi | Small letters need more pixels |
| Colour mode | Grayscale for most paperwork | Smaller files, same accuracy |
| File type | PDF or PNG, not heavily compressed JPG | Compression blurs letter edges |
| Alignment | Page straight on the glass | Tilted lines reduce accuracy |

Going above 400 dpi usually makes the file much bigger without improving recognition.

For phone photos, use good light and hold the phone directly above the page. Our guide to [turning phone photos into a PDF](/blog/photos-to-pdf-on-phone) has more tips.

## How accurate is OCR?

On a clean, printed page, modern OCR gets the vast majority of characters right. Accuracy drops with:

- Faded or low-contrast print.
- Unusual or decorative fonts.
- Handwriting, which OCR handles poorly.
- Stamps, signatures and highlighter over the text.
- Tables with thin lines touching the letters.

For searching, small errors rarely matter. You will still find the document by its key words. If you need exact text, such as figures for a spreadsheet, check them by eye.

## What you can do once a PDF is searchable

OCR is often the first step to something else.

- **Edit the content in Word.** See [how to convert a scanned PDF to Word](/blog/scanned-pdf-to-word).
- **Copy the text out.** Use [PDF to Text](/pdf-to-text), described in our guide on [copying text from a PDF](/blog/copy-text-from-pdf).
- **Get tables into a spreadsheet.** Read [how to convert a bank statement PDF to Excel](/blog/bank-statement-pdf-to-excel).
- **Summarise a long document.** [Summarize PDF](/summarize-pdf) needs a text layer to work with.

## A simple habit for paperwork

If you scan bills, letters and receipts at home, run OCR on every file as you save it. Give each file a clear name, such as "2026-11-electricity-bill.pdf". A year later, you can search for "meter reading" or a reference number and find the right letter in seconds.

## OCR and privacy

Many online OCR services upload your scan to a server, because recognition used to need powerful computers. Scans are often the most sensitive documents people have: contracts, medical records, tax papers. PDFShots runs the Tesseract OCR engine inside your browser, so the recognition happens on your own device. Only the engine and language data are downloaded; your document is not.

## Common questions

### Will OCR change how my PDF looks?

No. The scanned image stays exactly as it was. The recognised text is invisible and sits behind it.

### Does OCR make the file bigger?

Only slightly. The text layer is small compared with the page images.

### Can I OCR a PDF that is partly typed and partly scanned?

Yes. With "Skip pages that already have text" on, only the scanned pages are processed.

### Is my scan uploaded for OCR?

No. The OCR engine runs in your browser. Only the engine and language data are downloaded; your document stays on your device.

### Should I convert searchable scans to PDF/A for archiving?

If you keep records for years, or a court or university asks for archive files, yes. Run OCR first, then convert. The text layer is kept inside the archive file. Our guide on [what PDF/A is](/blog/what-is-pdf-a) explains which version to choose.

### Can I run OCR on my phone?

Yes. OCR PDF works in mobile browsers. It is slower than on a laptop, so for long documents a computer is more comfortable, but a few pages are quick on a modern phone.
`,

'bank-statement-pdf-to-excel': `
Bank statements arrive as PDFs, but budgets, tax returns and bookkeeping happen in spreadsheets. Copying transactions by hand is slow and error-prone. Converting the statement to Excel gets the rows into columns in seconds, and leaves you time to check them. This guide shows how to convert a bank statement PDF to Excel and how to make sure the numbers are right.

## Before you start

Check two things about your statement.

**Is it password protected?** Many banks lock statements with a password, often based on your date of birth or account number. Remove it first with [Unlock PDF](/unlock-pdf), using the password you already have. Our guide on [removing a password from a PDF](/blog/remove-password-from-pdf) explains where to find it.

**Is it digital or scanned?** Try to select a transaction with your mouse. If single words highlight, it is a digital statement and will convert well. If not, it is a scan and needs OCR first; see the section on scanned statements below.

## How to convert a bank statement PDF to Excel

1. Open [PDF to Excel](/pdf-to-excel) and choose the statement. It is converted in your browser, so your financial data is not uploaded.
2. Choose how to arrange the sheets. **One sheet per page** mirrors the PDF. **All pages in one sheet** keeps a long list of transactions together, which is usually what you want for statements.
3. Click Convert to Excel and open the file in Excel, Google Sheets, Numbers or LibreOffice.

![The PDF to Excel tool with the option to put all pages in one sheet](/blog/shots/pdf-to-excel.webp "For statements, All pages in one sheet keeps every transaction in a single list.")

[[tool:pdf-to-excel]]

The tool groups text into rows and columns based on where it sits on the page. Statements are laid out as neat columns, so dates, descriptions and amounts usually land in their own columns.

## Clean up the spreadsheet

Expect a few minutes of tidying. Statements contain more than transactions.

1. **Delete the extras.** Remove logos, addresses, page headers and footers, and repeated column titles at the top of each page.
2. **Check the columns.** Make sure dates, descriptions, debits, credits and balances each have one column. Merge or split columns if needed.
3. **Fix number formats.** Select the amount columns and set them to Number or Currency. Watch for minus signs, "CR" and "DR" labels and thousands separators.
4. **Fix date formats.** Check that 03/04 means the same thing to Excel as to your bank. Day-month and month-day mix-ups are the most common error.

## Always check the totals

A conversion is a draft until the numbers add up. Do these checks before you rely on the data:

- **Count the rows.** Compare the number of transactions with the statement.
- **Check the balance.** Opening balance plus credits minus debits should equal the closing balance.
- **Spot-check a few rows** against the PDF, especially long descriptions that may have wrapped onto two lines.

| Check | How |
|---|---|
| Nothing missing | Number of rows matches the statement |
| Debits and credits correct | SUM of each column matches the statement totals |
| Balance correct | Opening + credits − debits = closing |
| Dates correct | Sort by date; first and last dates match the statement period |

## Scanned statements

Older statements, or ones you printed and scanned, are images. Run them through [OCR PDF](/ocr-pdf) first to add a text layer, then convert. Our guide on [making a scanned PDF searchable](/blog/make-scanned-pdf-searchable) explains the settings. Check figures from scans with extra care; OCR can misread similar digits such as 3 and 8.

## Converting several months

If you have a year of statements, convert each month separately and paste them into one sheet, or [merge the PDF files](/blog/merge-pdf-files) first and convert them in one go. Separate files are easier to check; one merged file is faster.

## Keep your financial data private

Bank statements show your income, spending, account numbers and address. Uploading them to an unknown online converter is a real risk. With PDFShots the statement is read and converted on your device and never sent anywhere. If you are curious about the difference, read [are online PDF converters safe?](/blog/are-online-pdf-tools-safe)

## Other ways to get your data

Many banks let you download transactions as CSV or Excel files from their website or app. If yours does, that is the most reliable source. PDF conversion is the answer when you only have PDFs, such as old statements, closed accounts or statements sent by email.

## What to do with the data next

Once your transactions are in a spreadsheet, a few simple steps turn them into something useful.

- **Add a category column** and label each transaction: rent, groceries, transport and so on.
- **Use a pivot table** to total spending by category or month.
- **Filter by description** to find all payments to one company.
- **Keep the original PDFs.** The spreadsheet is your working copy; the statement is the official record.

## Common questions

### Does this work with every bank?

It works with most digital statements, because they use clear columns. Unusual layouts, such as transactions spread across two lines, may need more cleanup.

### Can I convert to Google Sheets?

Yes. Upload the .xlsx file to Google Drive and open it with Google Sheets.

### Why are some amounts treated as text?

Symbols like currency signs, spaces or "CR" labels stop Excel from reading a number. Remove them with Find and Replace, then format the column as a number.
`,

'what-is-pdf-a': `
If a court, government office or university has asked you to submit a "PDF/A" file, you might wonder what the difference is. It still opens like any PDF. The difference is inside: PDF/A is a version of PDF designed to look exactly the same in 10, 20 or 50 years. This guide explains what PDF/A is, what the versions mean, and how to convert a file.

## What is PDF/A?

PDF/A is an international standard for archiving documents, published as ISO 19005. The "A" stands for archive. A PDF/A file must contain everything needed to display it, and must not depend on anything outside the file.

To make that possible, the standard has strict rules:

- **Fonts must be embedded,** so the text looks the same on any computer.
- **Colours must be defined** in a device-independent way.
- **No encryption,** because a lost password would lock the file forever.
- **No JavaScript, audio or video,** because they may not work in the future.
- **No links to outside content** that the page needs to display.
- **Metadata must be included,** describing the document in a standard format.

## Who asks for PDF/A?

PDF/A is common wherever documents must be kept for a long time.

- Court e-filing systems in many countries.
- Government agencies and public archives.
- Universities, for theses and dissertations.
- Businesses that must keep records, such as invoices and contracts, for many years.
- Libraries and museums.

If a submission portal rejects your PDF with a message about conformance or PDF/A, this is the reason.

## The PDF/A versions explained

There are several parts of the standard. Each one is based on a newer version of PDF.

| Version | Year | Based on | Main points |
|---|---|---|---|
| PDF/A-1 | 2005 | PDF 1.4 | The oldest and most widely required. No transparency or layers. |
| PDF/A-2 | 2011 | PDF 1.7 | Allows transparency, layers and JPEG 2000. A good modern default. |
| PDF/A-3 | 2012 | PDF 1.7 | Like PDF/A-2, but lets you attach any type of file, used for e-invoices. |
| PDF/A-4 | 2020 | PDF 2.0 | The newest version, with simplified conformance levels. |

You will also see letters after the number, such as PDF/A-1b or PDF/A-2b. The "b" stands for basic. It means the document will look right in the future. Level "a" (accessible) adds strict requirements for tagging and structure.

**Which should you choose?** Use exactly what the recipient asks for. If they do not specify, PDF/A-2b is a sensible choice. If they say PDF/A-1b, use that; many older systems require it.

## How to convert a PDF to PDF/A

1. If the PDF has a password, remove it first with [Unlock PDF](/unlock-pdf). PDF/A does not allow encryption. Our guide on [removing a password from a PDF](/blog/remove-password-from-pdf) shows how.
2. Open [PDF to PDF/A](/pdf-to-pdfa) and choose your file. It is converted in your browser, without uploading.
3. Choose the conformance: **PDF/A-2b** (recommended) or **PDF/A-1b** (oldest, most widely required).
4. Choose how to handle fonts. **Keep text as is** is best when all fonts are already embedded. **Flatten pages** guarantees font compliance by turning pages into images with an invisible, searchable text layer.
5. Click Convert and download the file.

![The PDF to PDF/A tool with conformance and font options](/blog/shots/pdf-to-pdfa.webp "Choose PDF/A-2b unless the recipient asks for PDF/A-1b.")

[[tool:pdf-to-pdfa]]

PDFShots adds the PDF/A identification, XMP metadata and an sRGB output intent, which are all required by the standard.

## Check before you submit

For important submissions, it is worth validating the file with a dedicated checker. **veraPDF** is a free, open-source validator supported by the PDF Association. Many submission portals also check files when you upload them and tell you exactly what is wrong.

If validation fails because of fonts, convert again with **Flatten pages**. That option fixes most font problems, because there are no longer any fonts to embed.

## Tips for long-term archiving

- **Combine related files first.** If a submission should be one document, [merge the PDF files](/blog/merge-pdf-files) before converting.
- **Use OCR on scans.** A searchable archive is far more useful. Run [OCR](/blog/make-scanned-pdf-searchable) before converting to PDF/A.
- **Name files clearly,** with dates in the format YYYY-MM-DD so they sort correctly.
- **Keep the original** alongside the archive copy in case you need to edit it.

## PDF/A and scanned documents

Scans are a special case. A scan is already a set of images, so fonts are rarely a problem, but the file is not searchable. Archives and courts often prefer searchable files, because people need to find text later. The best order is: run OCR, check the result, then convert to PDF/A-2b. The OCR text layer is kept inside the archive file, so the document stays searchable for years.

## Common questions

### Can I open a PDF/A file normally?

Yes. PDF/A files open in every PDF reader. Some readers show a banner saying the file is in archive mode.

### Can I edit a PDF/A file?

You can, but editing may break conformance. Edit the original, then convert again.

### Can a PDF/A file have a password?

No. The standard forbids encryption, so keep access control in your storage system instead.

### Is a PDF/A file bigger than a normal PDF?

Usually a little, because every font must be embedded. If you choose Flatten pages, the file can grow more, because pages become images. Compressing first keeps the archive copy manageable.

### Can I sign a document and then archive it as PDF/A?

Yes. Add the signature first, then convert. A signature placed as an image becomes part of the page. Our guide on [how to sign a PDF](/blog/how-to-sign-a-pdf) explains the signing step.
`,

'copy-text-from-pdf': `
You need one paragraph from a PDF. You drag across it, press copy, and either nothing happens or the pasted text is a mess of broken lines. It is a common frustration, and there are only a few causes. This guide explains why a PDF will not let you copy text, and how to copy text from a PDF in each case.

## Why some PDFs will not let you copy text

There are three usual reasons.

1. **The PDF is a scan.** The page is an image, so there is no text to select. You need OCR to recognise the words first.
2. **Copying is restricted.** The author set a permissions password that blocks copying. The file opens, but the copy option is greyed out.
3. **The text is there, but messy.** Copying works, but you get line breaks after every line, odd spaces or text in the wrong order, usually from multi-column layouts.

Each one has a different fix.

## How to copy all the text from a PDF

If you need more than a sentence or two, extracting all the text at once is easier than selecting by hand.

1. Open [PDF to Text](/pdf-to-text) and choose your file. It is processed on your device; nothing is uploaded.
2. Choose how to handle line breaks. **Join into paragraphs** gives flowing text that is easy to paste into an email or document. **Keep lines** is better for addresses, poems, code or lists.
3. Leave **Add [Page N] markers** on if you want to know which page each part came from.
4. Click Extract text. Copy the result or download it as a .txt file.

![The PDF to Text tool with line-break and page marker options](/blog/shots/pdf-to-text.webp "Join into paragraphs removes the hard line breaks that PDFs add at the end of each line.")

[[tool:pdf-to-text]]

The output is a plain UTF-8 text file. It opens in any text editor and pastes cleanly into Word, Google Docs or an email.

## If the PDF is a scan

Try to select a single word. If the whole page highlights as one block, or nothing at all, the page is a picture. Run it through [OCR PDF](/ocr-pdf) first. OCR recognises the letters and adds an invisible text layer. After that, both normal copying and PDF to Text work.

For the best OCR results, choose the document's language and use the "More accurate" setting for small print. Our guide on [making a scanned PDF searchable](/blog/make-scanned-pdf-searchable) explains the details.

## If copying is blocked

Some PDFs carry a permissions password that switches off copying, printing or editing. If it is your own document, or one you have the right to use, remove the restriction with [Unlock PDF](/unlock-pdf) and then copy or extract the text. You need the password if the file asks for one to open. Our guide on [removing a password from a PDF](/blog/remove-password-from-pdf) covers both cases.

Please respect copyright. Unlocking a document does not give you the right to republish its content.

## Fixing messy pasted text

PDFs store text as positioned pieces, not flowing paragraphs. That causes a few typical problems.

| Problem | Fix |
|---|---|
| A line break after every line | Use PDF to Text with "Join into paragraphs" |
| Hyphenated words split across lines | Search for "- " in your editor and remove the hyphen and space |
| Columns mixed together | Extract the text, then reorder the sections by hand |
| Strange characters instead of letters | The PDF uses an unusual font encoding; run OCR to get clean text |
| Extra spaces between letters | Use Find and Replace to remove double spaces |

## When you need more than plain text

Plain text loses formatting such as headings, bold text and tables. If you need those:

- **For editable documents,** convert with [PDF to Word](/pdf-to-word). Our guide on [converting a scanned PDF to Word](/blog/scanned-pdf-to-word) also covers normal PDFs.
- **For tables,** use [PDF to Excel](/pdf-to-excel), which keeps rows and columns. Our guide on [converting a bank statement PDF to Excel](/blog/bank-statement-pdf-to-excel) shows how to check the numbers.
- **For a quick overview,** [Summarize PDF](/summarize-pdf) picks out the key sentences, with page references.

## Copying text on a phone

On a phone, selecting long passages is fiddly. PDF to Text works in mobile browsers: choose the file, tap Extract text and copy the whole result in one go. It is much quicker than dragging selection handles across several pages.

## Copying text from a PDF in your browser

Chrome, Edge, Firefox and Safari all have built-in PDF viewers. In each, you can usually select text by dragging and copy with Ctrl+C or Cmd+C. Two tips make this easier: zoom in before you select, so you do not grab the wrong lines, and triple-click to select a whole paragraph in viewers that support it. If you need a page as a picture instead of text, for example to paste into a slide, see our guide on [PDF to JPG resolution](/blog/pdf-to-jpg-resolution).

## Common questions

### Why does pasted text have no spaces?

Some PDFs position each letter or word separately without real space characters. Extracting with PDF to Text usually rebuilds the spaces; if it does not, OCR gives the cleanest result.

### Can I extract text from many pages at once?

Yes. PDF to Text extracts the whole document, with optional page markers so you can find your place.

### Is it safe to extract text from private documents?

With PDFShots, extraction runs in your browser and the file is never uploaded.
`,

'pdf-to-jpg-resolution': `
Turning a PDF page into an image sounds simple, until you are asked to choose a resolution. Pick too low and the image looks fuzzy. Pick too high and the file is huge. This guide explains what 72, 150 and 300 dpi mean when you convert PDF to JPG, when PNG is the better choice, and how to keep files small.

## What dpi means for a PDF page

A PDF page has a physical size, such as A4 or US Letter. When you turn it into an image, the tool has to decide how many pixels to use for each inch of the page. That number is dpi, dots per inch.

For an A4 page, which is about 8.3 by 11.7 inches:

| Resolution | Image size (A4) | Best for |
|---|---|---|
| 72 dpi | about 595 × 842 pixels | Thumbnails, quick previews, chat messages |
| 150 dpi | about 1240 × 1754 pixels | Screens, documents, slides, social posts |
| 300 dpi | about 2480 × 3508 pixels | Printing, zooming into details |

Each step up roughly quadruples the number of pixels, so the file grows quickly. A page that is 150 KB at 72 dpi can be well over 1 MB at 300 dpi.

## Which resolution should you choose?

**Choose 150 dpi for almost everything on a screen.** It is sharp on laptops and phones, and small enough to share. It is also a good size for adding a page to a presentation or a Word document.

**Choose 300 dpi for print.** Printers need more detail than screens. Use it also when someone will zoom in, such as with plans, drawings or small print.

**Choose 72 dpi for previews.** It is the smallest option and fine for thumbnails or a quick look.

## How to convert PDF to JPG

1. Open [PDF to JPG](/pdf-to-jpg) and choose your PDF. It is converted in your browser, without uploading.
2. Choose the pages: all of them, or only the ones you need.
3. Choose the resolution: 72, 150 or 300 dpi.
4. Set the JPG quality. 85% is a good balance; lower it for smaller files.
5. Click Convert. One page downloads as a JPG; several pages come as a ZIP file.

![The PDF to JPG tool with resolution and quality options](/blog/shots/pdf-to-jpg.webp "150 dpi suits screens; 300 dpi suits print. JPG quality controls the file size.")

[[tool:pdf-to-jpg]]

## JPG or PNG?

Both are image formats, but they work differently.

- **JPG** compresses images by discarding detail people rarely notice. It is excellent for photos and gives small files. On sharp edges, such as small text, it can add faint blur.
- **PNG** is lossless. It keeps every pixel exactly, so text, lines and diagrams stay crisp. The files are larger, especially for photos.

A simple rule: pages that are mostly photos go to JPG; pages that are mostly text, charts or diagrams go to [PNG](/pdf-to-png).

| Page content | Best format |
|---|---|
| Photos, brochures, magazine pages | JPG |
| Text documents, forms, invoices | PNG |
| Charts, diagrams, code, screenshots | PNG |
| Mixed, needs to be small | JPG at 150 dpi, quality 85% |

## Keeping image files small

- **Convert only the pages you need.** A ZIP of 50 high-resolution pages can be hundreds of megabytes.
- **Lower the JPG quality to 70–80%** for sharing in chat or email. Most people will not see the difference.
- **Do not use 300 dpi for screens.** It makes files bigger with no visible gain.
- **Need a small PDF instead?** If the goal is a smaller document rather than images, [Compress PDF](/compress-pdf) is better. Read [how to compress a PDF to 100 KB](/blog/compress-pdf-to-100kb).

## Going the other way

To turn images back into a PDF, such as photos of documents, use [JPG to PDF](/jpg-to-pdf). Our guide on [turning phone photos into one PDF](/blog/photos-to-pdf-on-phone) explains page sizes and keeping the file small.

And if you want the words from a page rather than a picture of it, see [how to copy text from a PDF](/blog/copy-text-from-pdf).

## Typical uses and the settings to pick

| You want to | Format | Resolution | JPG quality |
|---|---|---|---|
| Post a page on social media | JPG | 150 dpi | 85% |
| Send a page in a chat app | JPG | 150 dpi | 75% |
| Add a page to slides | PNG for text, JPG for photos | 150 dpi | 85% |
| Print a page as a poster or handout | PNG or JPG | 300 dpi | 95% |
| Make thumbnails for a website | JPG | 72 dpi | 80% |

These are starting points. If an image looks soft, go up one step. If it is too large to send, go down one.

## Common questions

### Does converting to JPG reduce quality?

The image is a new rendering of the page at the resolution you choose. At 150 or 300 dpi it looks as sharp as the PDF on screen. JPG compression adds a little softness on fine text, which is why PNG suits text pages.

### Can I convert a PDF to JPG on my phone?

Yes. PDF to JPG works in mobile browsers. Choose the PDF, pick the settings and download the images.

### Why is my image white around the edges?

The image includes the full page, margins and all. Crop it in your photo app, or crop the PDF first with [Crop PDF](/crop-pdf).
`,
};
