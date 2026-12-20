export default {
'compress-pdf-to-100kb': `
Many upload forms have a hard size limit. Job portals, visa sites, university applications and government services often accept PDFs of only 100 KB, 200 KB or 1 MB. If your file is bigger, the form simply refuses it. The good news: most PDFs can get much smaller, as long as you know what is making them big.

This guide shows you how to compress a PDF to 100 KB or 200 KB, what to do when compression alone is not enough, and how to keep the text sharp enough to read.

## Why is my PDF so big?

A PDF is a container. The text inside it takes up very little space. A page of plain text is usually only a few kilobytes. What makes a PDF heavy is almost always one of these:

- **Photos and scans.** A scanned page is a picture of the page. A phone photo of a document can be 3 to 5 MB on its own.
- **Very high resolution.** Scanners set to 600 dpi make pages far larger than a screen or a form needs.
- **Embedded fonts.** Each font adds data, though this is rarely the main problem.
- **Leftover data.** Editing tools sometimes leave old objects, thumbnails and metadata inside the file.

So the first question is simple: is your PDF mostly text, or mostly images? A five-page text document can easily go under 100 KB. A five-page scan at full quality cannot, unless you reduce the images.

## How to compress a PDF step by step

1. Open [Compress PDF](/compress-pdf) and choose your file. It is processed in your browser, so the document is not uploaded.
2. Pick a level. **Light** is lossless: it rebuilds the file structure without touching images. **Balanced** re-encodes large photos to a maximum of 2,000 pixels. **Strong** goes down to 1,300 pixels with lower quality.
3. Start with Balanced. Click Compress and look at the before and after size.
4. If the file is still too big, run it again with Strong.
5. Open the result and zoom to 100%. Make sure every number and name is still easy to read.

![The Compress PDF tool in PDFShots with its three compression levels](/blog/shots/compress-pdf.webp "Compress PDF offers three levels. Balanced is a good first try.")

Text and vector graphics are never turned into images, so they stay crisp at every level. Only the photos inside the file are resampled.

[[tool:compress-pdf]]

## What if it is still over the limit?

Sometimes Strong compression gets a 2 MB scan down to 400 KB, and the form wants 200 KB. You have three honest options.

**Remove pages the form does not need.** Upload forms often ask for one document, but people attach the cover letter, blank backs of pages and duplicates too. Use [Remove PDF Pages](/remove-pdf-pages) to delete them. Fewer pages means a smaller file.

**Split the document.** If the portal lets you upload more than one file, use [Split PDF](/split-pdf) to send it in parts. Read our guide on [splitting a PDF into multiple files](/blog/split-pdf-into-multiple-files) for the different ways to do it.

**Rescan at a lower resolution.** For forms that only need to be read on a screen, 150 dpi in grayscale is plenty. A page scanned this way is often a tenth of the size of a 600 dpi colour scan. If you took photos with your phone, our guide to [turning phone photos into a PDF](/blog/photos-to-pdf-on-phone) explains how to keep them small from the start.

## Rough sizes you can expect

These are typical results, not promises. Every file is different.

| Type of PDF | Before | After Balanced or Strong |
|---|---|---|
| 3-page text document from Word | 150 KB | 40–90 KB |
| 1-page scan at 300 dpi, colour | 1.5 MB | 150–300 KB |
| 4 phone photos of a form | 8 MB | 400–900 KB |
| 20-page report with charts | 4 MB | 600 KB–1.5 MB |

If your file is text from Word or Google Docs and still large, the extra weight is often embedded images such as logos or a background. Light compression and removing metadata usually helps.

## Tips that make the biggest difference

- **Check the exact limit.** "Max 200 KB" sometimes means 200,000 bytes and sometimes 204,800. Aim a little below it.
- **Turn on "Remove document metadata".** It strips the title, author and editing history. It saves a little space and keeps private details out of the file.
- **Compress once, from the original.** Compressing an already compressed file again and again lowers image quality each time. If you need a smaller file, go back to the original and use a stronger level.
- **Grayscale beats colour for paperwork.** Most forms do not need a colour copy of a payslip or certificate.

## Is it safe to compress ID documents online?

Forms that ask for small PDFs usually want sensitive things: passports, certificates, bank statements. Many online compressors upload your file to their server to process it. PDFShots does the work on your device instead, so the document never leaves your phone or computer. If you want to know more about how online tools handle files, read [are online PDF converters safe?](/blog/are-online-pdf-tools-safe)

## A worked example

Say a visa portal asks for a bank statement under 200 KB, and your PDF is a three-page scan of 2.4 MB.

1. Balanced compression brings it to about 520 KB. Still too big.
2. Strong compression brings it to about 310 KB. Closer.
3. The third page only contains the bank's terms and conditions. Removing it brings the file to about 210 KB.
4. A final Strong pass on the original two pages lands at around 190 KB, and the figures are still easy to read.

The lesson: combine methods. Compression does most of the work, and removing a page you do not need does the rest. If the portal wanted images rather than a PDF, our guide on [choosing the right resolution for PDF to JPG](/blog/pdf-to-jpg-resolution) explains how to keep image files small too.

## Common questions

### Can I compress a PDF to an exact size?

No tool can promise an exact size, because the result depends on what is inside the file. Start with Balanced, then Strong, and remove or split pages if you need to go lower.

### Will compression make my PDF blurry?

Text stays sharp because it is never turned into an image. Photos and scans lose some detail at Strong. Always zoom in and check the result before you upload it.

### How do I compress a PDF on my phone?

Open Compress PDF in Safari or Chrome on your phone, choose the file from your downloads or files app, and tap Compress. The compressed copy is saved to your downloads.
`,

'reduce-pdf-size-for-email': `
You hit send and the email bounces back: the attachment is too large. It happens most often with scanned documents, presentations exported to PDF and reports full of photos. This guide explains the limits of the main email services, how to reduce PDF size so it fits, and what to do when a file is simply too big for email.

## How big can an email attachment be?

Each email service sets its own limit, and the limit is for the whole message, not just one file. That includes the text of your email and every attachment together.

| Email service | Largest message you can send |
|---|---|
| Gmail (personal account) | 25 MB |
| Outlook.com and Hotmail | 20 MB |
| Microsoft 365 work accounts | Set by your company, often 25 MB or more |
| Yahoo Mail | 25 MB |

There is a catch. Attachments are encoded for sending, which makes them about a third bigger. A 20 MB PDF can turn into a 27 MB email. So to be safe with Gmail, keep attachments under about 18 MB. For Outlook.com, aim for about 14 MB.

Also remember the person receiving it. Their company might accept less than you can send. If you are emailing a law firm, a bank or a school, smaller is always safer.

## How to reduce PDF size for email

1. Open [Compress PDF](/compress-pdf) and choose the file. It is compressed in your browser, so nothing is uploaded.
2. Choose **Balanced**. It re-encodes large photos while keeping text sharp.
3. Click Compress and compare the new size with the old one.
4. If it is still too big, try **Strong**, which reduces photos further.
5. Open the result before you send it. Check that signatures, small print and charts are still clear.

![Compress PDF showing the size of a file before and after compression](/blog/shots/compress-pdf.webp "The tool shows the size before and after, so you know right away if it will fit.")

For most scans and photo-heavy reports, Balanced alone cuts the size by half or more. A 15 MB scanned contract often comes out at 2 to 4 MB.

[[tool:compress-pdf]]

## When compression is not enough

Some files are just large. A 200-page catalogue with product photos will not fit into 20 MB without losing too much quality. Here is what to do instead.

### Split the PDF into several emails

Use [Split PDF](/split-pdf) to cut the document into parts, for example pages 1 to 50, 51 to 100 and so on. Send each part in its own email and number the subjects: "Report part 1 of 3". Our guide to [splitting a PDF into multiple files](/blog/split-pdf-into-multiple-files) covers the options in detail.

### Send only what is needed

Does the recipient need the full file? Often they need the signed page, one chapter or the summary. [Extract PDF Pages](/extract-pdf-pages) lets you save just those pages as a new, much smaller PDF.

### Use a sharing link

Gmail offers to send large files as a Google Drive link, and Outlook does the same with OneDrive. The file is then stored in your cloud account and the person downloads it from there. This works well for big files that are not private. For sensitive documents, think about who else could get the link, and consider [password protecting the PDF](/blog/password-protect-pdf) first.

## Why was my PDF so big in the first place?

Knowing the cause helps you avoid the problem next time.

- **Scanning at 600 dpi or in colour.** For email, 150 to 200 dpi in grayscale is usually enough for paperwork.
- **Photos straight from a phone.** Each photo can be several megabytes. When you build a PDF from photos, a smaller page size helps. See [how to turn phone photos into one PDF](/blog/photos-to-pdf-on-phone).
- **Exporting slides with full-size images.** PowerPoint keeps the original photos unless you compress them before exporting.
- **Merging many files.** Every file you add to a [merged PDF](/blog/merge-pdf-files) adds its images too. Compress the merged result once at the end.

## A quick checklist before you hit send

- The file is under 18 MB for Gmail or 14 MB for Outlook.com.
- You opened the compressed copy and it is readable.
- The file name says what it is, such as "Lease-signed-2026.pdf", not "scan0034.pdf".
- If it is private, it is password protected or shared another way.

## Mistakes that make PDFs bigger than they need to be

A few habits quietly inflate file sizes. Avoid these and you rarely need to compress at all.

- **Printing to PDF from a scan.** "Printing" a scanned PDF to a new PDF can embed the pages again at a higher resolution. Compress the original instead.
- **Inserting photos straight from a camera into Word.** A 12-megapixel photo in a Word document stays 12 megapixels in the PDF. Resize photos before inserting them, or compress the final PDF.
- **Exporting slides with "high fidelity" settings.** Use standard quality for documents meant for email.
- **Converting pages to images and back.** Turning a PDF into JPGs and building a new PDF from them makes text blurry and the file larger. If you need images for another reason, our guide on [PDF to JPG resolution](/blog/pdf-to-jpg-resolution) explains which settings to use.
- **Attaching the same file twice.** It sounds obvious, but in long email threads people often reattach the original along with the compressed copy.

## Common questions

### Does zipping a PDF make it smaller?

Barely. PDFs are already compressed inside, so a ZIP file usually saves only a few percent. Compressing the images inside the PDF works much better.

### Why does my email say the file is too big when it is under 25 MB?

Encoding makes attachments about 33% larger in transit, and the limit covers the whole message. A 20 MB attachment can exceed Gmail's 25 MB limit.

### Will the recipient notice the PDF was compressed?

Usually not. Text stays sharp, and photos are kept at a size that looks good on a screen. Only zooming far into a photo will show the difference.
`,

'split-pdf-into-multiple-files': `
Splitting a PDF means cutting one document into several smaller ones. You might want to send only the chapter someone needs, break a large scan into parts that fit an upload limit, or separate a batch of invoices into one file each. This guide shows the three main ways to split a PDF into multiple files, and when extracting pages is the better choice.

## Three ways to split a PDF

Different jobs need different methods. Here is a quick overview.

| Method | What it does | Good for |
|---|---|---|
| Custom ranges | You type the page ranges you want, such as 1-3, 4-9 | Chapters, sections, a contract and its appendix |
| Every N pages | Cuts the file every 2, 5 or 10 pages | Batches of invoices or forms of the same length |
| Single pages | Makes one PDF for every page | Filing each page separately, scanned receipts |

All three give you new files and leave your original untouched.

## How to split a PDF by page ranges

1. Open [Split PDF](/split-pdf) and choose your document. It is split in your browser, so the file is not uploaded.
2. Choose **Custom ranges**.
3. Type the ranges you want, separated by commas. For example, 1-4, 5-12, 13-20 makes three files.
4. Click Split PDF. If there is more than one output file, they download together as a ZIP.

![The Split PDF tool with custom page ranges entered](/blog/shots/split-pdf.webp "Type ranges separated by commas. Each range becomes its own file.")

Ranges can overlap. If you type 1-3, 3-5, page 3 appears in both files. That is handy when a section starts halfway down a page.

[[tool:split-pdf]]

## How to split every few pages

Say a supplier sends you one PDF with 40 invoices, and every invoice is exactly two pages. Choose **Every N pages**, enter 2, and you get 20 separate PDFs, one per invoice.

This only works when every part has the same number of pages. If some invoices are one page and others are three, use custom ranges instead.

## How to split a PDF into single pages

Choose **Single pages** and every page becomes its own PDF. A 12-page scan turns into 12 files in one ZIP. This is useful for receipts, ID cards scanned one per page, or when an online form wants each document uploaded separately.

## Split or extract: which do you need?

Splitting and extracting sound alike, but they answer different questions.

- **Split** when you want the whole document cut into parts. Every page ends up in some file.
- **Extract** when you want only a few pages and do not care about the rest.

For example, if you need just the signed page 7 of a contract, [Extract PDF Pages](/extract-pdf-pages) is quicker. Click page 7, save it, done. You can also choose to save several selected pages as one PDF or as separate files.

## Common reasons to split a PDF

**Getting under a size limit.** Upload portals and email services cap file sizes. Splitting a large scan into two or three parts is often easier than compressing it until it looks blurry. Our guide on [reducing PDF size for email](/blog/reduce-pdf-size-for-email) explains how splitting and compression work together.

**Sharing only what someone needs.** Your accountant may need the tax section of a 60-page report, not the whole thing. Sending less also means sharing less private information.

**Organising paperwork.** Bank statements, payslips and medical letters are easier to find when each one is its own file with a clear name.

## Tips for clean results

- **Check page numbers first.** The page numbers printed on the paper may not match the PDF's page count, especially if there is a cover. Look at the thumbnails before typing ranges.
- **Name the files afterwards.** The tool names the parts for you, but renaming them, such as "Report-chapter-2.pdf", saves time later.
- **Fix the order before splitting.** If pages are out of order or sideways, sort them first. Our guide to [rearranging, rotating and deleting PDF pages](/blog/rearrange-rotate-delete-pdf-pages) shows how.
- **Need them back together?** You can always [merge the PDF files](/blog/merge-pdf-files) again later.

## Splitting a PDF on a phone

Split PDF works in Safari and Chrome on phones, so you can split a document without a computer. Choose the file from your Files app or downloads, type the ranges and tap Split PDF. On an iPhone, the ZIP of parts opens in the Files app with a tap, and the PDFs inside appear next to it.

## A worked example

Imagine a 26-page scanned file containing an application form (pages 1 to 4), a passport copy (page 5), three payslips (pages 6 to 11) and a reference letter (pages 12 to 26, with blank backs on every even page).

1. In Split PDF, type 1-4, 5, 6-11, 12-26. You get four files, one per document.
2. Open the reference letter part in [Remove PDF Pages](/remove-pdf-pages) and type the blank pages to delete them.
3. Rename each file clearly, such as "02-passport-copy.pdf".

Four tidy files in under two minutes, ready to upload into the right fields of an application form.

## Common questions

### Does splitting a PDF reduce quality?

No. Pages are copied exactly as they are. Text, images and links stay the same; nothing is re-compressed.

### Can I split a scanned PDF?

Yes. A scanned PDF splits just like any other, because the pages are copied, not read.

### Can I split a password-protected PDF?

If the PDF needs a password to open, unlock it first with [Unlock PDF](/unlock-pdf) using the password you know. Then split the unlocked copy.

### Is there a limit on pages or files?

There is no fixed page limit. Files can be up to 100 MB, and very long documents depend on your device's memory.
`,

'merge-pdf-files': `
Merging PDFs means combining several files into one document. It is one of the most common PDF jobs: a job application with a CV, cover letter and certificates; three months of bank statements for a loan; scanned pages that came out as separate files. This guide shows how to merge PDF files into one, how to get the order right, and how to do it without uploading private documents.

## How to merge PDF files

1. Open [Merge PDF](/merge-pdf) and choose two or more PDFs. You can add more files later.
2. Put the files in order. Drag them up and down, or click **Sort A→Z** to order them by name.
3. Click Merge PDF and download the combined file.

![The Merge PDF tool with two files in a list, ready to combine](/blog/shots/merge-pdf.webp "Drag files into order, then merge. Each file's pages stay in their original order.")

The merge happens in your browser. Your files are read on your own device and the combined PDF is created there too, so nothing is sent to a server.

[[tool:merge-pdf]]

## Getting the order right the first time

Most merge mistakes are about order. A few habits help.

- **Number your files before you start.** Rename them 01-cv.pdf, 02-cover-letter.pdf, 03-certificate.pdf. Then one click on Sort A→Z puts them in the right order.
- **Think about what the reader needs first.** For a job application, the cover letter often goes first. For a loan, the most recent statement is usually expected on top.
- **Check the result.** Scroll through the merged file before you send it. It takes ten seconds and avoids an embarrassing email.

## Moving single pages, not just files

Merge PDF keeps each file's pages together. Sometimes you need more control: page 3 of one file between pages 1 and 2 of another, or a page from a scan removed. For that, use [Organize PDF](/organize-pdf). It shows every page of every file as a thumbnail, and you can drag, rotate and delete pages freely before saving.

If you are mainly fixing a messy scan, our guide on [rearranging, rotating and deleting PDF pages](/blog/rearrange-rotate-delete-pdf-pages) walks through it.

## Options worth knowing

**Insert a blank page between files.** Turn this on when the merged document will be printed double-sided. Each part then starts on a fresh sheet, which looks tidier when someone flips through it.

**Merge then add page numbers.** A merged document of 40 pages is easier to discuss when every page has a number. [Add page numbers](/blog/add-page-numbers-to-pdf) after merging so the numbering runs through the whole file.

**Merge then compress.** Each file brings its images with it, so a merged PDF can be large. If you need to email it, run [Compress PDF](/compress-pdf) once on the final file. Our guide on [reducing PDF size for email](/blog/reduce-pdf-size-for-email) lists the limits of Gmail and Outlook.

## Can you merge PDFs on a phone?

Yes. Merge PDF works in Safari on iPhone and Chrome on Android. Tap to choose files from your Files app or downloads, drag them into order, and tap Merge. The combined PDF goes to your downloads folder.

If your pages are photos rather than PDFs, start by [turning the photos into a PDF](/blog/photos-to-pdf-on-phone). Our JPG to PDF tool can combine many images into one file in a single step.

## What stays the same, and what does not

| Part of the PDF | After merging |
|---|---|
| Text and images | Kept exactly, with no loss of quality |
| Links inside pages | Kept |
| Form fields | Copied as they are |
| Page size and orientation | Each page keeps its own size |
| Password protection | Not possible until unlocked |

If one of the files has a password, remove it first with [Unlock PDF](/unlock-pdf). You will need to know the password; PDFShots never tries to guess it.

## Why merging without uploading matters

The files people merge are often personal: ID copies, contracts, payslips, medical letters. Many online PDF tools upload them to a server to do the work, then promise to delete them later. Merging in the browser avoids that step completely. If you want to understand the difference, read [are online PDF converters safe?](/blog/are-online-pdf-tools-safe)

## A worked example: a job application pack

Many employers ask for one PDF containing everything. Here is a quick routine.

1. Export your CV and cover letter from Word or Google Docs as PDFs.
2. Scan or photograph your certificates. If they are photos, [turn them into a PDF](/blog/photos-to-pdf-on-phone) first.
3. Rename the files 01-cover-letter.pdf, 02-cv.pdf, 03-certificates.pdf.
4. Merge them with Sort A→Z, then check the order.
5. If the application portal has a size limit, compress the result. Our guide on [compressing a PDF to 100 KB](/blog/compress-pdf-to-100kb) helps with strict limits.

The whole process usually takes less than five minutes, and the recruiter gets one neat document instead of five attachments.

## Merge or Organize?

Use **Merge PDF** when whole files go end to end. Use **Organize PDF** when you need to mix pages between files, such as putting a signed page from one file into the middle of another. Both create a new PDF and leave your originals untouched.

## Common questions

### How many PDFs can I merge at once?

There is no fixed limit. Each file can be up to 100 MB. Very large merges depend on your device's memory, but a normal laptop handles hundreds of pages easily.

### Does merging reduce quality?

No. Pages are copied as they are, without being compressed again. If you want a smaller file, compress the result as a separate step.

### Can I undo a merge?

Your original files are not changed. If you need the parts back, you can also [split the merged PDF](/blog/split-pdf-into-multiple-files) by page ranges.
`,

'photos-to-pdf-on-phone': `
You need to send a document, but all you have is your phone. Maybe it is a signed form, a set of receipts or a few pages of a contract. Taking photos is easy. Turning those photos into one neat PDF that someone can actually read takes a little more care. This guide shows how to convert photos to a PDF on an iPhone or Android phone, choose the right page size and keep the file small.

## Before you take the photos

Good photos make a good PDF. A minute of care here saves a lot of trouble later.

- **Use daylight or a bright lamp.** Avoid the flash; it creates a glare spot right where the text is.
- **Hold the phone straight above the page.** Tilted photos make text look squashed and harder to read.
- **Fill the frame with the page.** Less background means sharper text and a smaller file.
- **Use a dark, plain surface.** A white page on a dark table is easy to crop and looks cleaner.

If your phone has a built-in document scanner, such as the one in the Notes app on iPhone or in Google Drive on Android, it will straighten pages for you. Save the scans as images or as a PDF, then continue below.

## How to turn photos into one PDF

1. Open [JPG to PDF](/jpg-to-pdf) in Safari or Chrome on your phone.
2. Tap to choose your photos from the gallery. You can select several at once.
3. Drag the photos into the right order.
4. Choose a page size. **A4** or **US Letter** gives you pages that print at a standard size. **Same as image** makes each page exactly the size of the photo.
5. Pick portrait or landscape and a margin if you plan to print.
6. Tap Convert to PDF. The PDF is saved to your downloads.

![The JPG to PDF tool with page size and margin options](/blog/shots/jpg-to-pdf.webp "Choose A4 or Letter for printable pages, or Same as image to keep each photo's size.")

The PDF is built on your phone. The photos are not uploaded anywhere, which matters when they show ID numbers, addresses or signatures.

[[tool:jpg-to-pdf]]

## Which page size should you choose?

| Your goal | Best page size |
|---|---|
| The PDF will be printed | A4 (most countries) or US Letter (US and Canada) |
| Sending to an online form | A4 or Letter, so pages look like a normal document |
| Screenshots or a photo album | Same as image |
| Receipts of mixed sizes | Same as image, or A4 with margins |

When in doubt, choose the paper size used where the document is going. An office in Europe expects A4; an office in the US expects Letter.

## Keeping the PDF small

Modern phones take large photos, often 3 to 5 MB each. Four photos can easily make a 15 MB PDF. That is too big for many upload forms.

The easiest fix is to run the finished PDF through [Compress PDF](/compress-pdf). Choose Balanced and the photos are scaled down to a sensible size while the text stays readable. Most four-page photo PDFs drop well under 1 MB.

If a form demands a tiny file, read our guide on [how to compress a PDF to 100 KB](/blog/compress-pdf-to-100kb). And if you are emailing it, [reducing PDF size for email](/blog/reduce-pdf-size-for-email) explains the limits of Gmail and Outlook.

## PNG screenshots and other image types

JPG to PDF accepts JPG and WebP images, which covers almost every phone photo. For screenshots, which are usually PNG files, use [PNG to PDF](/png-to-pdf). It keeps screenshots lossless so small text stays sharp. It also accepts GIF and BMP files.

## Make the text searchable

A PDF made from photos is a set of pictures. You cannot search it or copy text from it yet. If you need that, run the PDF through OCR afterwards. Our guide on [making a scanned PDF searchable](/blog/make-scanned-pdf-searchable) shows how. It works the same for phone photos.

## Common mistakes with phone-made PDFs

- **Sending HEIC photos.** iPhones save photos as HEIC by default, and some tools do not accept them. When you choose photos in Safari, iOS usually converts them to JPG automatically. If not, change Settings → Camera → Formats to "Most Compatible".
- **Mixing portrait and landscape.** If one photo is sideways, the page will be too. Rotate the photo in your gallery first, or fix the page later with [Rotate PDF](/rotate-pdf).
- **Huge files for small forms.** Four photos can add up to 15 MB. Compress before uploading.
- **Cropping too tight.** Leave a little space around the page edge, so nothing important is cut off.

If you later need a single page from the PDF as an image, for example to post in a chat, see our guide on [PDF to JPG resolution](/blog/pdf-to-jpg-resolution).

## Common questions

### Does this work on both iPhone and Android?

Yes. It runs in the browser, so it works in Safari, Chrome and other modern mobile browsers. Nothing needs to be installed.

### Can I add more photos later?

Yes. Convert the new photos into a second PDF, then combine both with [Merge PDF](/merge-pdf). See our guide on [merging PDF files](/blog/merge-pdf-files).

### Why is my PDF blurry?

Usually the photo was blurry, not the PDF. Hold the phone steady, tap the screen to focus on the text and use good light. The conversion keeps photos at their original quality.

### Are my photos stored anywhere?

No. They are read by your browser, turned into a PDF on your phone and never sent to a server.
`,
};
