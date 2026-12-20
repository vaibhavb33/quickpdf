export default {
'are-online-pdf-tools-safe': `
Online PDF tools are convenient: open a website, drop a file, download the result. But what happens to your file in between? For a flyer, it hardly matters. For a bank statement, a passport scan or a signed contract, it matters a lot. This guide explains how most online PDF converters handle your documents, what the real risks are, and how to check any tool yourself in under a minute.

## How most online PDF tools work

The usual design is simple. You choose a file, and your browser uploads it to the company's server. The server converts, compresses or edits the file, then sends the result back for you to download. A copy of your document exists on that server for some time.

Well-known services are open about this. Many say they encrypt the upload and delete files after a set time, often one or two hours. That is a reasonable promise. But it is still a promise, and your file still sits for a while on a computer you do not control, under security you cannot check.

## What could go wrong?

For most people, nothing dramatic happens. But it helps to understand the risks clearly.

- **Data breaches.** Any server can be hacked. Files that are stored, even briefly, can be exposed.
- **Unclear retention.** "Deleted after one hour" may not cover backups, logs or copies kept for debugging.
- **Copycat sites.** Search results include small, unknown converters. Some exist mainly to collect files or show aggressive ads.
- **Company rules.** Many employers forbid uploading client or patient documents to outside services. Using an online converter could break those rules, even if nothing leaks.
- **Laws on personal data.** If you handle other people's information, uploading it to a third party can raise questions under privacy laws such as the GDPR.

None of this means online tools are bad. It means you should match the tool to the document.

## Which documents deserve extra care?

A simple rule: if you would not email the file to a stranger, think twice before uploading it.

| Low risk | Think twice |
|---|---|
| Flyers, menus, brochures | Passports, ID cards, driving licences |
| Public reports | Bank statements and payslips |
| Your own blog posts or notes | Contracts, offers and NDAs |
| Slides from a public talk | Medical letters and test results |
| Sample documents | Anything about clients or patients |

## The alternative: tools that run in your browser

Today's browsers are fast enough to do PDF work themselves. A browser-based tool downloads its code to your device, then processes your file locally. The document is never sent anywhere.

That is how PDFShots works. Its 34 tools, including [Compress PDF](/compress-pdf), [Protect PDF](/protect-pdf) and [Redact PDF](/redact-pdf), use open-source engines such as PDF.js, pdf-lib and qpdf running inside your browser tab. When you close the tab, everything is gone. You can read the details on our [security page](/security).

[[tool:compress-pdf]]

## How to check any tool yourself

You do not have to take anyone's word for it, including ours. There are two quick tests.

1. **The network test.** Open the browser's developer tools (F12 on most computers), switch to the Network tab and run the tool. Watch the requests. If you see a large upload around the size of your file, it is being sent to a server.
2. **The offline test.** Load the tool's page, then turn off Wi-Fi or switch on airplane mode. Now run the tool. A tool that works offline cannot be uploading your file, because there is no connection to send it through.

![PDFShots tools running in the browser with no file upload](/blog/shots/protect-pdf.webp "Browser-based tools like Protect PDF keep working offline, because the file never leaves your device.")

## Good habits for any PDF you share

Whichever tool you use, a few habits make sensitive documents safer.

- **Share less.** Remove pages the other person does not need. A landlord rarely needs all ten pages of a payslip pack.
- **Redact properly.** Hide account numbers and ID numbers with real redaction, not a black box drawn on top. Our guide on [how to redact a PDF](/blog/how-to-redact-a-pdf) explains the difference.
- **Watermark ID copies.** A watermark such as "For rental application only" makes a copy less useful to anyone else. See [how to watermark a copy of your ID](/blog/watermark-id-copy).
- **Add a password.** For email, [password protect the PDF](/blog/password-protect-pdf) and send the password separately.
- **Remove metadata.** PDFs can carry the author's name and editing history. Compress PDF can strip it.

## A quick checklist before you use any PDF tool

Ask these five questions. They take a minute and cover most risks.

1. **Who runs the site?** Look for a company name, a privacy policy and contact details. An anonymous site with no policy is a warning sign.
2. **Does it upload the file?** Run the network or offline test above.
3. **How long is the file kept?** If it is uploaded, the privacy policy should say when it is deleted.
4. **Does it need an account?** Accounts often mean your files are stored with your profile.
5. **Is the document worth the risk?** For anything in the "think twice" column, use a tool that works offline.

## Common questions

### Are big brands like Adobe or Smallpdf safe?

Large, established services generally take security seriously and publish clear policies. The main difference is architecture: they process files on their servers, while a browser-based tool never receives your file at all.

### Does HTTPS mean my file is safe?

HTTPS protects the file while it travels to the server. It does not say anything about what happens once the file arrives. A tool can use HTTPS and still store your file.

### Is a browser-based tool slower?

Usually it is faster, because there is no upload or download wait. Very large files depend on your device's memory, but a normal laptop or phone handles everyday documents quickly.
`,

'password-protect-pdf': `
Adding a password to a PDF is the simplest way to keep a document private when you send it by email or store it in the cloud. Without the password, the file cannot be opened. This guide shows how to password protect a PDF, explains what AES-256 encryption means, and covers the mistakes that make a password useless.

## Two kinds of PDF password

PDFs support two different passwords, and they do very different jobs.

| Password | What it does | How strong it is |
|---|---|---|
| Open password (user password) | The file cannot be opened at all without it | Strong: the content is encrypted |
| Permissions password (owner password) | The file opens, but printing, copying or editing can be blocked | Weak: some apps ignore these rules |

If you want to keep a document private, you need an **open password**. Permissions alone do not hide anything. They only ask the reader's app to behave, and many apps can be told not to.

## What does AES-256 mean?

AES is the encryption standard used by banks, governments and messaging apps. The number is the key length. PDFs have used several methods over the years:

- **RC4**, an old method found in early PDFs. It is considered weak today.
- **AES-128**, used by Acrobat 7 and later and by some built-in tools, such as Preview on a Mac.
- **AES-256**, the strongest standard PDF encryption, supported by Acrobat X and newer and by all current PDF apps.

With AES-256 and a good password, there is no practical way to open the file without the password. The weak point is almost always the password itself.

## How to password protect a PDF

1. Open [Protect PDF](/protect-pdf) and choose your file. The encryption happens in your browser, so neither the file nor the password is uploaded.
2. Type a password, then type it again to confirm it.
3. Choose what readers may do once they open it: allow printing, allow copying text and images, allow comments and form filling, or allow editing.
4. Click Protect PDF and download the encrypted copy.

![The Protect PDF tool with password fields and permission options](/blog/shots/protect-pdf.webp "Protect PDF encrypts with 256-bit AES. Permission switches control printing, copying and editing.")

[[tool:protect-pdf]]

Keep your password safe. If you forget it, the file cannot be recovered. No tool can open a well-encrypted PDF without the password, and PDFShots never tries to guess one.

## How to choose a strong password

A long password beats a complicated short one. Attackers try common words and patterns first, so length matters most.

- **Use four or more random words**, such as "maple-river-socket-tuesday". It is long, easy to type and hard to guess.
- **Avoid personal details** like birthdays, pet names or phone numbers. These are the first things someone would try.
- **Use a different password for each important document,** or at least for each recipient.
- **Store it in a password manager** if you need to remember it later.

## Sending the password safely

Encrypting a file is pointless if the password travels in the same email. Anyone who sees the email gets both.

Send the password another way. Text it, say it on the phone or share it in a messaging app. For regular exchanges, agree on a system in advance, such as a password you share once in person.

## When to use a password, and when to do more

A password is great for sending a finished document to one person. But some situations need extra steps.

- **Hide part of a document.** If the recipient should not see certain details at all, [redact the PDF](/blog/how-to-redact-a-pdf) before you send it. A password protects the whole file; redaction removes specific parts.
- **Share an ID copy.** Add a watermark that states the purpose. Our guide on [watermarking an ID copy](/blog/watermark-id-copy) shows how.
- **Long-term archives.** Archive formats such as PDF/A do not allow encryption. Read [what is PDF/A](/blog/what-is-pdf-a) if you need to store documents for years.

## Removing the password later

If you protected your own file and want to remove the password, use [Unlock PDF](/unlock-pdf) with the password you set. Our guide on [removing a password from a PDF](/blog/remove-password-from-pdf) covers this, including bank statements that arrive already locked.

## Password protection on a phone

Protect PDF works in Safari and Chrome on phones. This is handy when you have just scanned a document and need to send it straight away. Choose the PDF, type the password twice, set the permissions and download the protected copy. Then share the file by email and send the password by text message, so the two never travel together.

## Common questions

### Can a password-protected PDF be hacked?

With AES-256 and a long, random password, it is not realistic to break. Short or common passwords can be guessed by trying many options, which is why length matters.

### Will the recipient need special software?

No. Every common PDF reader, including the ones built into browsers, phones and computers, asks for the password and opens the file.

### Can I protect a PDF on my phone?

Yes. Protect PDF works in mobile browsers. Choose the file, enter the password twice and download the protected copy.

### Is it safe to type my password into an online tool?

With PDFShots, the password and the file stay in your browser, and the encryption runs on your device. Nothing is sent to a server.
`,

'remove-password-from-pdf': `
Banks, phone companies and payroll services often send PDFs that are locked with a password. That keeps them safe in your inbox, but it gets annoying when you have to type the password every time you open your own statements. This guide shows how to remove a password from a PDF you are allowed to open, and what your options are if you have forgotten it.

## What "removing the password" really means

When a PDF has an open password, its contents are encrypted. Removing the password means opening it with the correct password once, then saving a new copy without encryption. You are not breaking anything. You are simply making an unlocked copy of a file you can already read.

That is also why you must know the password. A tool that claims to unlock any PDF without it is trying to guess the password by brute force, which may not work, may take a very long time and may not be legal for files that are not yours.

## How to remove a password from a PDF

1. Open [Unlock PDF](/unlock-pdf) and choose the protected file. It stays on your device; nothing is uploaded.
2. Type the password, the same one you use to open the file.
3. Click Unlock PDF and download the copy without a password.

![The Unlock PDF tool asking for the password of a protected statement](/blog/shots/unlock-pdf.webp "Enter the password you already use. The unlocked copy opens without it.")

[[tool:unlock-pdf]]

The unlocked copy also drops permission restrictions, such as blocks on printing or copying text, as long as you have the right to use the document.

## Where to find the password for statements

Many companies build the password from your details and explain the pattern in the email that came with the PDF. Common patterns include:

- Your date of birth, often in a format such as DDMMYYYY.
- The last four digits of your account or phone number.
- Part of your name combined with digits of your birth date.
- Your customer or policy number.

Check the original email or your account's help pages for the exact format. The pattern differs between companies and countries.

## When removing a password is useful

**Saving time.** If you open the same statements every month, an unlocked copy saves you from typing the password each time.

**Working with the file.** Some tasks need an unlocked file. You cannot [merge PDF files](/blog/merge-pdf-files) or convert them while they are encrypted. If you want to analyse transactions, our guide on [converting a bank statement PDF to Excel](/blog/bank-statement-pdf-to-excel) starts with this step.

**Archiving.** The PDF/A archive format does not allow encryption. To store statements long term, remove the password first, then convert. See [what is PDF/A](/blog/what-is-pdf-a).

## Keep the unlocked copy safe

Once the password is gone, anyone who gets the file can read it. A few sensible precautions:

- Store unlocked copies in a private folder, not a shared one.
- Do not email unlocked financial documents. If you need to send one, [password protect the PDF](/blog/password-protect-pdf) again with your own password.
- Delete unlocked copies you no longer need.

## What if you forgot the password?

There is no honest shortcut. Good PDF encryption is designed so that no one can open the file without the password. That protects you too: if someone else got hold of your statement, they could not open it either.

Here is what usually works:

1. **Ask the sender for a new copy.** Banks and employers can resend the document or reset the password.
2. **Download it again from your online account.** Many statements are available unlocked once you sign in to your bank or provider's website.
3. **Check your password manager** or the original email for the pattern.

PDFShots never tries to crack or guess passwords. Only unlock files you own or are allowed to open.

## Open password vs permissions password

Some PDFs open without a password but will not let you print or copy text. That is a permissions password. Unlock PDF can remove those limits too, but only use this on documents you have the right to use, for example your own contracts or reports.

## Check what the password protects first

Before you unlock a PDF, look at what kind of protection it has. If the file asks for a password as soon as you open it, it has an open password and the content is encrypted. If it opens freely but printing or copying is greyed out, it only has permissions. Both can be removed with Unlock PDF, but only the first one actually protects the content from other people. Keep that in mind if you plan to store the unlocked copy in a shared or cloud folder.

## Common questions

### Is it legal to remove a password from a PDF?

Removing the password from your own document, using a password you were given, is normal. Bypassing protection on someone else's document without permission is a different matter and may break the law or a contract.

### Does unlocking change the content?

No. The text, images and layout stay the same. Only the encryption is removed.

### Can I unlock a PDF on my phone?

Yes. Unlock PDF works in mobile browsers. Choose the file, type the password and download the unlocked copy.
`,

'how-to-redact-a-pdf': `
Redacting a PDF means removing information so that nobody can read or recover it. It sounds simple: draw a black box over the account number and you are done. Unfortunately, that is one of the most common privacy mistakes there is. The text underneath is often still there, and anyone can copy it out. This guide shows how to redact a PDF properly and how to check that it worked.

## Why a black box is not redaction

A PDF is built in layers. When you draw a black rectangle with a normal editor or a comment tool, you add a shape on top of the page. The words below are still in the file. They are just covered.

That means someone can:

- Select the area and copy the hidden text into a document.
- Delete or move the black box in another PDF editor.
- Search the file for the word you tried to hide.
- Extract all text with a simple tool.

There have been many public cases of court filings and official reports leaking names and numbers this way. Changing text colour to white, or covering it with a white box, fails in exactly the same way.

## What real redaction does

Proper redaction removes the content itself, not just its appearance. In PDFShots, [Redact PDF](/redact-pdf) does this by flattening each redacted page: the page is turned into an image with the black areas burned in. The original text and objects on that page are dropped from the new file. There is nothing left under the box to recover.

## How to redact a PDF step by step

1. Open [Redact PDF](/redact-pdf) and choose your file. It is processed in your browser, so the original never leaves your device.
2. Draw boxes over everything that must disappear: names, account numbers, signatures, addresses.
3. To catch every mention of a word or number, use the search option. It finds every match and marks it for redaction. Turn off **Match case** so you also catch "SMITH" and "smith".
4. Turn on **Also remove document metadata** to strip the title, author and editing history.
5. Click Apply redactions and download the redacted copy.

![The Redact PDF tool with areas of a document marked for removal](/blog/shots/redact-pdf.webp "Draw boxes or search for words. Redacted pages are flattened so hidden text cannot be recovered.")

[[tool:redact-pdf]]

Keep the original file somewhere safe. Redaction cannot be undone in the redacted copy, which is the whole point.

## How to check that your redaction worked

Always test the redacted file before you share it. It only takes a minute.

1. Open the redacted PDF in a normal reader.
2. Try to select text inside a black box. Nothing should highlight.
3. Press Ctrl+F (or Cmd+F) and search for a word you redacted. It should not be found.
4. Copy all the text on the page and paste it into a note. The hidden details must not appear.

If you also want to check the whole document's text, run it through [PDF to Text](/pdf-to-text) and search the result.

## What to redact

People often remember the obvious items and miss the rest. Check for:

- Full names of other people, such as children, patients or clients.
- Account, card, policy and ID numbers, including partial numbers.
- Addresses, phone numbers and email addresses.
- Signatures and handwriting.
- Barcodes and QR codes, which can contain the same details.
- Page headers and footers, which often repeat names or reference numbers.
- Metadata: the hidden title and author fields.

## Things to know before you redact

**Redacted pages become images.** Text on a flattened page is no longer selectable, even in the parts you did not redact. If someone needs to search the rest of the document, run [OCR](/ocr-pdf) on the redacted file afterwards. Our guide on [making a scanned PDF searchable](/blog/make-scanned-pdf-searchable) explains how.

**Sometimes removing pages is simpler.** If a whole page is private, delete it with [Remove PDF Pages](/remove-pdf-pages) instead of covering it in black.

**Cropping is not redaction.** Cropping hides the edge of a page, but the content outside the crop box is still in the file.

## Redaction, passwords and watermarks

These tools solve different problems:

| You want to | Use |
|---|---|
| Hide specific details from the reader forever | Redaction |
| Stop anyone except the recipient opening the file | [A password](/blog/password-protect-pdf) |
| Limit how a copy can be reused | [A watermark](/blog/watermark-id-copy) |

For ID copies, you will often use all three. And for any of them, it helps to know [whether online PDF tools are safe](/blog/are-online-pdf-tools-safe) in the first place.

## A quick redaction routine

For documents you share often, such as payslips or statements, follow the same routine each time.

1. Decide what the recipient really needs. A landlord may need your income, not your tax number.
2. Search for each sensitive term, such as your account number, and mark every match.
3. Draw boxes over images, signatures and barcodes that search cannot find.
4. Remove metadata and apply.
5. Run the four checks above before sending.

Doing it the same way every time makes it far less likely that you miss something.

## Common questions

### Can redaction be reversed?

Not with proper redaction. The flattened page no longer contains the removed text. That is why you should keep your original file safely.

### Can I redact a scanned PDF?

Yes. Draw boxes over the areas to hide. Search only works on text, so for scans you mark areas by hand, or run OCR first.

### Is redacting online safe?

With PDFShots the redaction happens on your device. The unredacted original is never uploaded, which is exactly what you want for sensitive documents.
`,

'watermark-id-copy': `
Landlords, letting agents, new employers and travel agencies often ask for a copy of your passport or ID card. Sending it is sometimes unavoidable. But a clean scan of your ID is valuable to fraudsters, and once you send it, you lose control over where it goes. A simple fix is to watermark the copy before you send it, and to hide details the recipient does not need. This guide shows how.

## Why watermark an ID copy?

A watermark is text placed across the document, such as "Copy for rental application, 20 Dec 2026, Example Lettings only". It does three useful things:

- **It limits reuse.** A copy marked for one purpose is hard to use for opening a bank account or signing up for a loan.
- **It shows where a leak came from.** If the copy turns up somewhere it should not, the watermark tells you who you gave it to.
- **It deters casual misuse.** People are less likely to pass on a document clearly marked for someone else.

A watermark does not make misuse impossible. It makes your copy much less attractive and much less useful.

## What to write in the watermark

Good watermark text is short and specific. Include:

1. **The purpose:** "For rental application only".
2. **The recipient:** the agency or person's name.
3. **The date:** so an old copy cannot be passed off as new.

For example: "Rental application – Example Lettings – 20 Dec 2026". Avoid writing anything new and personal, such as your phone number.

## How to watermark an ID copy

First, get your ID into a PDF. If you have a photo of it, use [JPG to PDF](/jpg-to-pdf) to turn it into one. Then:

1. Open [Add Watermark](/add-watermark) and choose the PDF. It is processed on your device, so your ID is not uploaded.
2. Choose **Text** and type your watermark.
3. Set the rotation to a diagonal angle, such as 30 to 45 degrees, so it crosses the important fields.
4. Set the opacity to around 30 to 50%. The details stay readable, but the watermark is impossible to miss.
5. Choose **Tiled (repeat)** to cover the whole page, or Center for a single line.
6. Click Add watermark and download the result.

![The Add Watermark tool with diagonal text across a document](/blog/shots/add-watermark.webp "A tiled, diagonal watermark at medium opacity covers the whole ID without hiding the details.")

[[tool:add-watermark]]

The watermark should cross the photo and the name. If it only sits in an empty corner, it is easy to crop away.

## Hide what the recipient does not need

Most people asking for an ID copy only need to check your name, photo and that the document is valid. They rarely need everything. Before you watermark, consider redacting:

- The document number, unless they specifically need it.
- The machine-readable zone, the lines of letters and arrows at the bottom of a passport.
- Your signature.
- National ID or social security numbers.

Use [Redact PDF](/redact-pdf) for this, not a black box drawn in an editor. A drawn box can be removed; real redaction deletes the content. Our guide on [how to redact a PDF](/blog/how-to-redact-a-pdf) explains the difference.

If someone insists on an unredacted copy, it is fair to ask why. In many situations, showing your ID in person at a viewing or signing is enough.

## Spotting rental scams

Requests for ID copies are a common part of rental fraud. Be careful if someone:

- Asks for your passport before you have seen the property.
- Says they are abroad and cannot meet you.
- Pressures you to decide or pay a deposit quickly.
- Asks you to send documents through a messaging app to an unknown number.

A watermarked, redacted copy limits the damage if you do send documents to the wrong person.

## Sending the copy safely

- Send it to an official company email, not a personal address you found in an ad.
- For extra protection, [password protect the PDF](/blog/password-protect-pdf) and share the password by phone.
- Keep a note of who you sent it to and when.

It is also worth knowing how the tools you use handle your files. Many online PDF tools upload documents to their servers. Read [are online PDF converters safe?](/blog/are-online-pdf-tools-safe) to understand the difference.

## A worked example

You are applying for a flat through Example Lettings and they ask for a passport copy.

1. Photograph the photo page in good light and convert it with JPG to PDF.
2. In Redact PDF, cover the passport number and the two lines of letters at the bottom.
3. In Add Watermark, type "Rental application – Example Lettings – 20 Dec 2026", set it to tiled, 40 degrees and 40% opacity.
4. Check that your name, photo and expiry date are still readable.
5. Email it to the agency's official address and keep a note of the date.

The agent can verify who you are, and the copy is of little use to anyone else.

## Common questions

### Can I watermark an ID on my phone?

Yes. Take a photo, convert it with JPG to PDF, then add the watermark, all in your phone's browser. See [how to turn phone photos into a PDF](/blog/photos-to-pdf-on-phone).

### Will a watermark make my ID invalid?

The copy is for checking, not the original document. A clear watermark does not stop someone from reading your name or seeing your photo, which is what they need.

### Can the watermark be removed?

Simple watermarks can be edited out by a determined person, which is why redacting the most sensitive numbers matters too. A tiled watermark across the whole page is much harder to remove cleanly.
`,
};
