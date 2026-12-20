export default {
'edit-pdf-without-acrobat': `
You do not need an Adobe Acrobat subscription to fix a typo in a PDF, update a date or add a line of text. A browser-based PDF editor can do most everyday edits for free, without installing anything. This guide shows how to edit a PDF without Acrobat, what you can and cannot change, and which tool to use when editing is not the right approach.

## What you can edit in a PDF

PDFs were designed to look the same everywhere, not to be edited like a Word document. Still, most common changes are possible.

| Change | Possible? | How |
|---|---|---|
| Fix a typo or change a date | Yes | Click the text and type |
| Add new text, like filling in a form | Yes | Add text tool |
| Add an image or logo | Yes | Images tool |
| Add a signature | Yes | Sign tool, or the [Sign PDF](/sign-pdf) tool |
| Highlight or comment | Yes | Annotate tool |
| Cover something up | Yes | Whiteout |
| Rewrite whole paragraphs | Partly | Text does not reflow like in Word |
| Change the text in a scan | No, not directly | Run OCR or convert to Word first |

## How to edit a PDF step by step

1. Open [Edit PDF](/edit-pdf) and choose your file. It opens in the editor in your browser; the file is not uploaded.
2. **To change existing text,** click it on the page and type. The editor matches the font size and colour as closely as it can.
3. **To add something new,** pick a tool from the toolbar: Add text, Links, Forms, Images, Sign, Whiteout, Annotate, Shapes or Draw. Then click or drag on the page.
4. Fine-tune font, size, colour and position in the side panel.
5. Use the page thumbnails to rotate, move, insert or delete pages. Press Ctrl+Z to undo a mistake.
6. Click **Apply changes**, then **Preview** to check every page, and **Download** to save.

![The PDFShots editor with a toolbar for text, images, signatures and shapes](/blog/shots/edit-pdf.webp "Click any text to change it, or pick a tool to add text boxes, images, signatures and shapes.")

[[tool:edit-pdf]]

The editor adds no watermark, and there is no limit on how many files you can edit.

## Tips for clean edits

**Keep replacement text about the same length.** PDF text does not reflow. If you replace "May 3" with "September 23", the line gets longer and may run into the next word. Shorten the wording, or make the font slightly smaller.

**Use Whiteout for small corrections.** Cover the old text with a white box and type the new text on top. It is quick and looks clean on white pages.

**Know when Whiteout is not enough.** Whiteout hides text visually, but the original words can still be in the file. If something must be removed for privacy, use [Redact PDF](/redact-pdf). Our guide on [how to redact a PDF](/blog/how-to-redact-a-pdf) explains why.

**Preview before you send.** Always check the final file on every page, especially after moving or deleting pages.

## Filling in a form that is not fillable

Many PDFs are forms printed to PDF, with lines but no fields. You can still fill them in.

1. Choose **Add text** and click on the first line.
2. Type your answer and adjust the size so it fits the space.
3. Repeat for each field. Add a date with another text box.
4. Add your signature with the Sign tool. Our guide on [how to sign a PDF](/blog/how-to-sign-a-pdf) covers signing in detail.

## When editing is not the best approach

Sometimes another route is faster.

- **Big rewrites.** If you need to change several paragraphs, convert the file with [PDF to Word](/pdf-to-word), edit it in Word and save it as a PDF again.
- **Scanned documents.** A scan is a picture, so there is no text to click. You can add text, images and signatures on top. To change the scanned words, [convert the scanned PDF to Word](/blog/scanned-pdf-to-word) first.
- **Page order and rotation only.** If you only need to move or rotate pages, our guide to [rearranging, rotating and deleting PDF pages](/blog/rearrange-rotate-delete-pdf-pages) is quicker.

## Free PDF editing: what to watch for

Many free PDF editors have catches. Common ones include a watermark on the saved file, a limit of one or two free tasks per day, or a requirement to create an account before you can download. Others upload your document to their server to edit it.

PDFShots edits files on your device, needs no account and adds no watermark. If privacy matters for your document, read [are online PDF converters safe?](/blog/are-online-pdf-tools-safe)

## A worked example

A supplier sends you a quote as a PDF, and you need to correct the delivery address before printing it for your records.

1. Open the quote in Edit PDF and click the address. The text becomes editable.
2. Type the new street name. It is slightly longer, so lower the font size by one point.
3. Add a short note with Add text: "Address corrected 20 Dec 2026".
4. Apply changes, preview the page and download.

For anything you plan to send back to the supplier, tell them about the change. Editing a document someone else issued is fine for your own records, but the official version is theirs.

## Common questions

### Can I edit a PDF on my phone?

Yes. Edit PDF works in mobile browsers. Tap text to change it, or pick a tool to add text, images or a signature.

### Why does my edited text look slightly different?

PDFs often use fonts that are embedded only partly, with just the letters used in the document. When you type new letters, the editor uses the closest matching standard font.

### Can I undo changes after downloading?

The downloaded file is a new copy. Your original stays unchanged, so you can always start again from it.
`,

'how-to-sign-a-pdf': `
Printing a document, signing it with a pen, scanning it and emailing it back takes ages. Signing a PDF electronically takes a minute. This guide shows how to sign a PDF by drawing, typing or uploading your signature, and explains when an electronic signature counts legally.

## How to sign a PDF

1. Open [Sign PDF](/sign-pdf) and choose the document. It stays on your device; nothing is uploaded.
2. Create your signature: draw it with a mouse, trackpad or finger, type your name in a handwriting-style font, or upload an image of it.
3. Click on the page where you want the signature. Drag it into place, resize it with the corner handle and rotate it with the round top handle.
4. Add the date if the document asks for it.
5. Click **Save signed PDF** and download the signed copy.

![The Sign PDF tool with a drawn signature placed on a document](/blog/shots/sign-pdf.webp "Draw, type or upload a signature, then drag and resize it on the page.")

[[tool:sign-pdf]]

## Which signature style looks best?

**Uploading a photo of your real signature** looks the most natural. Sign on plain white paper with a dark pen, take a clear photo in good light and crop it closely. Leave **Remove white background** on, and the paper around the ink disappears.

**Drawing** works well on a phone or tablet with a finger or stylus. With a mouse, it can look shaky; try a few times, or use a trackpad.

**Typing** is quick and always neat. It is fine for most everyday forms.

## Is an electronic signature legally binding?

For most everyday documents, yes. Many countries have laws that give electronic signatures the same standing as handwritten ones.

- **United States:** the ESIGN Act of 2000 and the Uniform Electronic Transactions Act (UETA), adopted by most states.
- **European Union:** the eIDAS Regulation, which recognises electronic signatures across EU countries.
- **United Kingdom:** electronic signatures are accepted under the Electronic Communications Act 2000 and UK eIDAS.
- **India:** the Information Technology Act 2000 recognises electronic signatures, with some exceptions.

These laws generally require that the person meant to sign, and that the signature can be linked to the agreement. A signature you place on a document and send back from your own email usually meets that bar for everyday contracts, forms and consent letters.

This is general information, not legal advice. When the stakes are high, check what the other party or a lawyer expects.

## Documents that may need more

Some documents have special rules. Depending on where you live, these can include:

- Wills and powers of attorney.
- Property deeds and some real estate documents.
- Court documents and notarised papers.
- Some government forms.

For these, the law may ask for a handwritten signature, witnesses, a notary or an advanced electronic signature with identity checks.

## Simple vs advanced electronic signatures

| Type | What it is | Typical use |
|---|---|---|
| Simple electronic signature | A drawn, typed or image signature placed on a document | Everyday forms, offers, consent letters, invoices |
| Advanced or qualified signature | A signature tied to a verified identity, often with a certificate | Regulated industries, some legal and government documents |

Sign PDF creates a simple electronic signature. It suits the vast majority of everyday paperwork.

## Tips for signing documents

- **Read before you sign.** Scroll through the whole document first, including the small print.
- **Initial every page if asked.** Some contracts ask for initials on each page; place a small typed or drawn version.
- **Keep a copy.** Save the signed PDF and the email you sent it with. Together they show what you signed and when.
- **Protect it in transit.** For sensitive contracts, [password protect the PDF](/blog/password-protect-pdf) before emailing it.

## Filling in the form too

If the document also has blanks to fill in, use [Edit PDF](/edit-pdf) to add text first, then sign. Our guide on [how to edit a PDF without Acrobat](/blog/edit-pdf-without-acrobat) explains how to fill forms that are not fillable. For long documents, [adding page numbers](/blog/add-page-numbers-to-pdf) helps everyone refer to the right page.

## A worked example

A new employer emails an offer letter and asks you to sign and return it.

1. Read the letter in full. Check the start date, salary and notice period.
2. Open it in Sign PDF and upload a photo of your signature, with Remove white background on.
3. Place the signature on the line, make it a similar size to the printed text and add today's date.
4. Save the signed PDF and name it clearly, such as "Offer-letter-signed-2026-12-20.pdf".
5. Reply to the original email with the signed file attached, so the thread shows what you signed and when.

It takes about two minutes, and you never need a printer or scanner.

## Common questions

### Can I sign a PDF on my phone?

Yes. Open Sign PDF in your phone's browser, draw your signature with your finger and place it on the page.

### Can two people sign the same PDF?

Yes. Sign it and send the signed copy to the next person. They can add their own signature with Sign PDF too.

### Is my signature saved anywhere?

No. It is created in your browser and placed on your document on your device. It is not sent to a server.
`,

'add-page-numbers-to-pdf': `
Page numbers make long documents easier to use. People can say "see page 14" in a meeting, find their place after printing, and check that nothing is missing. If your PDF was merged from several files, or exported without numbers, you can add them afterwards. This guide shows how to add page numbers to a PDF and how to handle covers, front matter and multi-part documents.

## How to add page numbers to a PDF

1. Open [Add Page Numbers](/add-page-numbers) and choose your file. It is processed in your browser, so nothing is uploaded.
2. Choose the **position**. Bottom center is the most common for printed documents. Bottom right suits reports read on screen.
3. Choose the **format**: 1, Page 1, Page 1 of N, 1 / N, - 1 -, i ii iii or I II III.
4. Set the **starting number** and **font size**, and pick a font: Helvetica, Times or Courier.
5. To skip a title page, turn on **Don't number the first page (cover)**.
6. Check the live preview, then click Add page numbers and download.

![The Add Page Numbers tool with position, format and font options](/blog/shots/add-page-numbers.webp "Pick a position and format, and check the live preview before applying.")

[[tool:add-page-numbers]]

## Choosing a format

| Format | Looks like | Good for |
|---|---|---|
| 1 | 7 | Most documents |
| Page 1 | Page 7 | Letters and simple reports |
| Page 1 of N | Page 7 of 32 | Contracts and forms, so missing pages are obvious |
| 1 / N | 7 / 32 | Slides and handouts |
| - 1 - | - 7 - | Books and formal documents |
| i ii iii | vii | Front matter, such as contents and preface |
| I II III | VII | Appendices or sections |

"Page 1 of N" is especially useful for contracts. If someone receives page 7 of 32, they know there are 32 pages and can tell if one is missing.

## Documents with a cover page

Most reports and theses start with a title page that should not show a number. Turn on **Don't number the first page (cover)**. The cover stays clean, and numbering continues on the next page.

## Front matter in roman numerals

Books and theses often number the contents and preface with i, ii, iii, and the main text from 1. You can do this in two passes:

1. Split the document into front matter and main text with [Split PDF](/split-pdf).
2. Number the front matter with i ii iii and the main text with 1, 2, 3.
3. Combine them again with [Merge PDF](/merge-pdf).

## Numbering only some pages

Choose **Custom** under Pages and enter the range to number, such as 3-40. This is useful when the last pages are attachments or when an appendix has its own numbering.

## Continuing numbers across documents

If a document is the second volume of a set, or follows another file, set the **starting number**. For example, if part one ends on page 48, start part two at 49.

## Merging and numbering together

Page numbers are most useful on combined documents: an application pack, a legal bundle or a report built from several files. The best order is:

1. Put the pages in order and fix any sideways ones. Our guide to [rearranging, rotating and deleting PDF pages](/blog/rearrange-rotate-delete-pdf-pages) explains how.
2. [Merge the PDF files](/blog/merge-pdf-files) into one document.
3. Add page numbers to the merged file, so numbering runs through every part.

If you add numbers before merging, each part starts from 1 again.

## Tips for clean page numbers

- **Check the margins.** If the document has text close to the bottom edge, place the numbers at the top instead, so they do not overlap.
- **Keep the size small.** 9 to 11 points is normal. Large numbers look out of place.
- **Match the document's style.** Times suits formal or legal documents; Helvetica suits modern reports.
- **Sign last.** If the document needs a signature, add numbers first, then [sign the PDF](/blog/how-to-sign-a-pdf), so the signed version is final.

## A worked example: numbering a legal bundle

A court or tribunal often asks for documents in one bundle with every page numbered.

1. Collect the documents as PDFs and put them in order.
2. [Merge the PDF files](/blog/merge-pdf-files) into one bundle.
3. Add numbers in the **Page 1 of N** format at the bottom right, in Times at 10 points.
4. Check the first and last pages to make sure the count is right.

Everyone can now refer to "page 37 of 112", and it is obvious if a page goes missing.

## Common questions

### Can I remove page numbers later?

Numbers are added to the page content, so they cannot be switched off afterwards. Keep your original file, and number it again if you need a different format.

### Do the page numbers change the page size?

No. Numbers are drawn on the existing pages. The page size and the rest of the content stay the same.

### Can I add page numbers on my phone?

Yes. The tool works in mobile browsers. Choose the file, pick the format and position, and download the numbered PDF.

### Can I add page numbers and other text at the same time?

Add the numbers first with Add Page Numbers, then open the file in Edit PDF to add any other text, such as a document reference on the first page. Our guide on [editing a PDF without Acrobat](/blog/edit-pdf-without-acrobat) shows how.
`,

'rearrange-rotate-delete-pdf-pages': `
Scanned documents are rarely perfect. Pages come out in the wrong order, some are upside down, and a few are blank backs of sheets. You can fix all of that in one go, without rescanning. This guide shows how to rearrange pages in a PDF, rotate the sideways ones and delete the blanks, and which tool to use for each job.

## Which tool do you need?

PDFShots has separate tools for single jobs, and one tool that does everything at once.

| Job | Best tool |
|---|---|
| Move, rotate, delete and insert pages together | [Organize PDF](/organize-pdf) |
| Only change the order | [Reorder PDF Pages](/reorder-pdf-pages) |
| Only rotate pages | [Rotate PDF](/rotate-pdf) |
| Only delete pages | [Remove PDF Pages](/remove-pdf-pages) |

For a messy scan, Organize PDF is the quickest, because you can make every fix in one place.

## How to rearrange pages in a PDF

1. Open [Organize PDF](/organize-pdf) and choose your file. You can add more than one PDF to combine pages from several files.
2. Every page appears as a thumbnail. Drag a thumbnail and drop it where it belongs; the other pages move to make room.
3. Use the rotate button on a thumbnail to turn that page upright.
4. Use the delete button to remove blank or unwanted pages.
5. Use the insert button on a thumbnail to add a blank page after it, for a separator or notes.
6. Click Save PDF to download the fixed document.

![The Organize PDF tool showing page thumbnails that can be dragged into order](/blog/shots/organize-pdf.webp "Drag thumbnails to reorder, and use the buttons on each page to rotate or delete it.")

[[tool:organize-pdf]]

Everything runs in your browser, so your document is not uploaded. Your original file is never changed; you always get a new copy.

## Fixing a double-sided scan

A common problem: you scanned the front of every sheet, then turned the stack over and scanned the backs. Now the PDF has pages 1, 3, 5, 7 and then 8, 6, 4, 2.

1. If the backs came out last page first, use [Reorder PDF Pages](/reorder-pdf-pages) and its **Reverse** option on that part, or drag the pages by hand.
2. Drag each back page next to its front page.
3. Delete any blank backs.

For long documents, it can be faster to scan fronts and backs as two separate files, then combine them in Organize PDF.

## How to rotate PDF pages permanently

Many PDF readers let you rotate the view, but the file opens sideways again next time. To fix it for good:

1. Open [Rotate PDF](/rotate-pdf) and choose the file.
2. Rotate all pages at once, or click the arrows on single pages.
3. Click **Rotate & save PDF**.

The rotation is written into the file, so it opens the right way in every app and on every device.

Rotation works in 90-degree steps. If a scanned page is slightly crooked, rotation will not straighten it; rescanning gives the best result.

## How to delete pages from a PDF

For long files, typing page numbers is faster than clicking. In [Remove PDF Pages](/remove-pdf-pages), you can type ranges such as 2, 5-7, 12. The new PDF is rebuilt from the remaining pages only, so removed pages are really gone, not hidden.

If you want to keep only a few pages, it is quicker to pick those instead. Use [Extract PDF Pages](/extract-pdf-pages), or see our guide on [splitting a PDF into multiple files](/blog/split-pdf-into-multiple-files).

## Finishing touches

Once the pages are in order, a few extra steps make the document easier to use:

- **Add page numbers** so people can refer to pages. See [how to add page numbers to a PDF](/blog/add-page-numbers-to-pdf).
- **Make it searchable** with OCR if it is a scan. See [how to make a scanned PDF searchable](/blog/make-scanned-pdf-searchable).
- **Combine it with other files** using Merge PDF. See [how to merge PDF files](/blog/merge-pdf-files).

## A worked example

You scanned a 12-page contract on an office copier. The result has the pages reversed, two pages upside down and four blank backs.

1. Open it in Organize PDF.
2. Delete the four blank pages with the delete button on each thumbnail.
3. Click Reverse to put the remaining eight pages in order.
4. Rotate the two upside-down pages with the rotate button.
5. Save the PDF and scroll through it once.

A file that looked like it needed rescanning is fixed in about a minute.

## Common questions

### Will rearranging pages reduce quality?

No. Pages are moved exactly as they are. Text, images and quality stay the same.

### Can I rearrange PDF pages on my phone?

Yes. Touch and drag the thumbnails in your phone's browser, then save.

### Do the printed page numbers change when I move pages?

No. Page numbers printed on the pages are part of the page content, so they move with the page. If the order changed, add fresh numbers to the fixed file with Add Page Numbers.

### Can I undo my changes?

Your original file stays unchanged. If something goes wrong, open it again and start over.

### Can I also change text while I organise pages?

Organize PDF only works with whole pages. To change words on a page, add a signature or fill in blanks, open the fixed file in Edit PDF afterwards. See [how to edit a PDF without Acrobat](/blog/edit-pdf-without-acrobat).
`,
};
