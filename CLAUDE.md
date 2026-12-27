# Student Desk (web)

A tuition-business PWA: attendance, planner, students, billing, accounts, exams, to-dos.
The Android app (repo `student-desk-android`) is a WebView wrapper around this site.

## Project Map
- `index.html`: app shell, base CSS, router (`go`/`render`/`PAGES`), core pages, sync.
- `lib.js`: in-browser PDF/ZIP writers and download helpers.
- `accounts.js`: Accounts page, receipts, reports.
- `layout.js`: dashboard block move/resize.
- `planner2.js`: planner timetable and class-end alarms.
- `v38.js`: 24-hour time boxes, available timings, alarm defaults.
- `pay.js`: payment proof and Outstanding jumps.
- `exams.js`: Exams page and data push to Android widgets.
- `portfolio.js`: student portfolio tab.
- `resources.js`: syllabus and teaching files.
- `reorg.js`: post-render HTML reordering (regex based).
- `sendbills.js`: Send bills flow.
- `invoice.js`: Issue invoice (Billing), Excel/PDF, trial class date.
- `todo.js`: month picker, To-do page, pin-to-desktop note.
- `sw.js`: service worker cache (bump version on release).

## Tech stack
- Plain HTML/CSS/JavaScript (ES5 style, IIFEs). No framework, no bundler, no npm dependencies.
- Data lives in a Google Sheet behind a Google Apps Script web app. The browser calls it via `op(action, payload)`, which queues writes offline.
- Offline copy in `localStorage` (`stash()`), service worker `sw.js` (network-first cache).
- Hosted on GitHub Pages as static files from the repo root of `main` (the user stopped using Netlify on 2026-12-24). Pushing to `main` publishes it within a few minutes. Pages ignores `_headers` files.
- PDFs and ZIPs are generated in the browser by `lib.js` (no outside libraries).

## Run / build
- No build step. To serve locally: `python3 -m http.server 8765 --directory .` and open http://127.0.0.1:8765/
- Syntax check: `node --check <file>.js` (inline `<script>` blocks in index.html must be extracted to check them).
- **Releasing a version:** bump `?v=NNN` on every `<script>` tag in `index.html`, the "Version NNN" text in the side menu, and `C = 'student-desk-vNNN'` in `sw.js`. Add any new .js file to `FILES` in `sw.js`.

## Folder & key-file map
| Path | What it does |
|---|---|
| `index.html` | The app shell: all base CSS, sidebar, drawer/modal, router (`go`, `render`, `PAGES[name]`), core pages (Dashboard, Attendance, Planner, Students, Billing, Settings), sync (`op`, `reload`, `stash`, `nativeSync`), keyboard/a11y script at the end. |
| `lib.js` | `SDLib`: PDF writer, ZIP writer, image and download helpers. |
| `accounts.js` | Accounts page: expenses, insurance, EPF/PRS, receipts and evidence PDFs/ZIPs, Reports menu. |
| `layout.js` | Dashboard edit mode: move, resize and format blocks (saved per device). |
| `planner2.js` | Planner extensions: class-end alarms, cancelled lessons, timetable rows. |
| `v38.js` | 24-hour time boxes, available timings, default alarm settings, Android alarm sound. |
| `pay.js` | Outstanding-to-Billing jumps and payment proof for paid bills. |
| `exams.js` | Exams page, in-app widgets, and `wgPush()`, which sends exam/planner/to-do data to the Android home-screen widgets. |
| `portfolio.js` | Student portfolio sub-tab (goals, grades, past papers, notes, documents). |
| `resources.js` | Resources page: syllabus and teaching files per board/level/subject. |
| `reorg.js` | Rewrites page HTML after render (button order, Billing header, Settings card order). It matches HTML with regexes, so keep markup it targets stable. |
| `sendbills.js` | "Send bills" flow on Billing. |
| `invoice.js` | "Issue invoice" on Billing: period + Bill to, preview cards, `.xlsx` (hand-written workbook zipped with `SDLib.zip`) and PDF (`SDLib.Report`). Also the student form's "Trial class" date (`_tr`). |
| `todo.js` | Custom month picker (collapsible years) for every `input[type=month]`, the To-do page, and the pin-to-desktop sticky note. |
| `sw.js` | Service worker: caches app files, never intercepts Google data requests. |
| `manifest.webmanifest`, `icon-*.png` | PWA install metadata and icons. |
| `alarms/` | Full-screen alarm themes (HTML/video) also bundled into the Android app's assets. |
| `design-system/student-desk/MASTER.md` | Design tokens, button naming and placement rules. Follow it for UI changes. |
| `studentdesk/` | Older packaged copy (Android source, `apps-script/Code.gs`) plus setup README. The old web copy was removed in Version 172. `Code.gs` here is outdated: the live Apps Script is in the private repo `JasmineTan7/student-desk-script` (clasp, deploys on push to its `main`). |

## Conventions and gotchas
- Pages are functions returning HTML strings; later files wrap earlier ones (`var prev = PAGES.x; PAGES.x = function(){...}`). Load order in `index.html` matters.
- Escape user text with `esc()`. Dates are ISO strings (`todayISO()`, `addD(iso, n)`).
- Extra settings that need no Apps Script change are stored as JSON inside `S.settings.alarmDefaults` under underscore keys (`_lc`, `_ar`, `_st`, `_pw`, `_td`), then saved with `op('saveSettings', {alarmDefaults})`.
- Forms open in the side drawer (`openDrawer(title, html, footer)`); confirmations use `confirmBox()`.
- Keep touch targets at least 44px and text contrast at WCAG AA; respect `prefers-reduced-motion`.
- Git: this clone only fetches the branches listed in `remote.origin.fetch`. A new branch pushed with `git push -u` gets no tracking branch, so the Stop hook wrongly says it is unpushed. Fix: `git config --add remote.origin.fetch '+refs/heads/<branch>:refs/remotes/origin/<branch>'`, then `git fetch origin`.
- Do not commit tooling or skill folders into this repo. The one exception is `.claude/settings.json`, which holds the end-of-session hook below.

## Connectors Rules
- For this repository, ONLY use the Google Drive connector named "jastanstudentdesk" (`jastanstudentdesk@gmail.com`).
- Completely ignore "jastanai27" and all other Google connectors.
- Completely ignore Supabase connectors.
- If a task seems to require any other connector or account, STOP and ask the user for explicit permission before calling any tool.

## Session handoff
At the end of every session, before the last reply, update **Current Status** below: what was done (with the version number), what is not yet verified, and the next task. Commit it with the work and push. A Stop hook in `.claude/settings.json` reminds you when code was committed after the last CLAUDE.md change.

## Current Status
_Last updated: 2026-12-27_
- Done in Version 177 (merged to `main` in both repos 2026-12-27; script deployed, app live once GitHub Pages publishes): Edexcel syllabus reading follows the teacher's Edexcel template (adapted from the CIE one). Script `readDoc`: a board matching /edexcel|pearson/ gets its own prompt and returns the CIE-style record with one `untiered` level (grades 9 to 1), `years: {from: first examination year, to: null}`, `totalMarks`, AO weights as {min,max}, and topics whose `subtopics` are objects {title, paper, points:[{no, text, paper}]}; `paper` is "P1" (Paper 1 only), "P2" (Paper 2 only) or "" (both). `edexcelPoints_()` marks a point numbered with "P" as P2 if Gemini left it empty (with a warning) and gives a sub-topic a paper only when all its points share it. `checkRecord_` also checks the marks total and that each AO's paper ranges add up to the qualification range. 32000 output tokens for Edexcel. App (portfolio.js): `topicsFrom` accepts object sub-topics (label gets " (P2)" etc.); `specFrom` reads `untiered` as qual "International GCSE" with `routes.all`, keeps `years`; the marks drawer hides Core/Extended routes for it. Points are kept once per syllabus in their own Portfolio row `_pts:board|level|subject` (`ptsFrom`/`ptsPut`/`ptsGet`; texts shortened until under 47000 chars), not in the student row. Progress Notes shows "Points (n · k Paper 2 only)" under each sub-topic, each point ending in (P1)/(P2) or nothing. Review reminder (`reviewDue`): non-CIE, from the fifth year after the first examination, once a year; "Checked for YYYY" stores `seen` in the shared row; reading a spec with a different first-exam year resets it. Checked: Node (9 checks, fake Gemini) and Playwright (13 checks, Pixel 7). The user confirmed on the phone on 2026-12-27 that a real read of the 4PH1 PDF shows the points with (P2) correctly.
- Done in Version 176 (merged to `main` 2026-12-27, live once GitHub Pages publishes): Accounts → Add/Edit entry → "Why this category" was a one-line `<input>`, so a long reason scrolled sideways. It is now a `<textarea id="aR">` that wraps (`overflow-wrap:anywhere`) and grows to fit its text (`accFitR()` in accounts.js, called on typing, category change, receipt read and when the form opens). Line breaks are turned into spaces when saving, so the saved reason stays one line. Checked with Playwright (Pixel 7): no sideways scroll, a 230-character reason shows on 6 lines, the drawer stays screen-width. Not verified on the phone.
- Done in Version 175 (merged to `main` 2026-12-27, live once GitHub Pages publishes; script token change deployed the same day): From message can now delete a message: "Delete message" in the class form opened from a message (next to Skip/Cancel) and in the Clash found / Check box (`mqDropOpen()` in v38.js: removes the message from `sd_msgq`, stops its remaining classes; classes already added stay), and a Delete button on each row of the dashboard Pending events card (`mqRemove`). Receipt reading: `post('readReceipt', …, 180000)` (was the 25 s default, which showed "(offline)" while the slower receipt models were still working); the error now says "it took too long or the connection dropped" when the phone is online. Script repo `main`: receipt `maxOutputTokens` 4000 → 16000 (thinking models). Checked with Playwright (11 checks). The user confirmed on the phone on 2026-12-27 that reading a receipt works (real Gemini receipt models) and that Read a message works.
- Done in Version 174 (merged to `main` 2026-12-26, live once GitHub Pages publishes; script deployed the same day): Gemini structured output for From message and receipts. The backend now lives in the private repo `JasmineTan7/student-desk-script` (clasp; pushing `src/` to its `main` deploys the live Apps Script, so ask first). There, `main` now has `src/GeminiStructured.js` (REST `generateContent` with `responseMimeType` JSON + `responseSchema`; planner gemini-3.5-flash-lite then gemini-3.1-flash-lite on 429/503/404, today + weekday + MYT in the system instruction, day-first dates with year rollover also enforced in code; receipts gemini-4-hydrogen then gemini-3.1-pro-preview on 429/503/404 or when our own sum check fails) and wires `readReceipt` and `readHoliday` to it (Groq backup with the old prompt kept for messages). Answers keep the old shapes (`applyRead()`: kind absence/replace/add/none; receipts: date,item,vendor,amount,category,reason) plus new fields. This repo: accounts.js `readReceipt` puts document details into an empty Note and shows red warnings for bad sums, non-MYR currency and extraction notes. Old and new app and script work in any combination. Checked: Node with fake Gemini/Groq (31 checks), Playwright receipt form (5). Not checked: a real Gemini call; model names unverified.
- Done in Version 173 (merged to `main` 2026-12-26, live once GitHub Pages publishes): Edexcel (and any non-CIE) progress notes no longer load the CIE outline. portfolio.js: `topicsFrom()` reads `topics` in both `specFrom` branches; `isCie()` limits the built-in `OUT` outline to CIE or no board; saved topics are keyed `board|level|subject` (`sylKey3`) with `board` stored, and old subject-only entries and `trk.spec` topics are used only when the board matches (old ones without a board count as CIE); when no topics come back, a toast and a warning say so instead of "topics linked". The user must also paste new lines into the live Apps Script `readDoc` (non-CIE prompt asks for topics and subtopics) and redeploy; the snippet was given in chat. Checked with Playwright and a mocked `readDoc` built from the user's 4PH1 PDF: Edexcel offers Read and reads the Edexcel file, an answer without topics warns and loads nothing, an answer with topics loads the 8 Edexcel topics with (a)–(d) sub-headings, CIE still gets the built-in or previously read topics, old CIE topics are not offered after a board change. Not checked: a real Gemini call with the new prompt.
- Done in Version 172 (merged to `main` 2026-12-24, live once GitHub Pages publishes): Attendance → Daily lists classes still going ahead (regular, additional, replacement) first, then the add-class row, then a "Cancelled classes" box with every lesson whose status is Cancelled (regular and extra; `cxRows` in `dailyView`). Past days left unticked stay in the top list. Removed unused files: `f9.png`, `g1.png` (old screenshots), `studentdesk/web/` (old copy of the app, not served), `studentdesk/_headers.txt`. The Netlify upload hint in Accounts → App version now just says to press Load latest version. The hidden-Netlify-badge script at the end of index.html is harmless and was left. Checked with Playwright (Pixel 7, mocked backend): order, cancel moves down, Undo moves back up, no overflow. Not verified on the phone.
- Done in Version 171 (merged to `main` 2026-12-18, live once GitHub Pages publishes): invoice has a third summary line, Total Billable Hours (sum of the Billable Hours column), under Total Classes on screen, in Excel and in the PDF. Total Classes stays a class count. Not verified: phone, Microsoft Excel.
- Done in Version 170 (merged to `main` 2026-12-18, live once GitHub Pages publishes):
  - Start date remembered for good as `_sd` in alarmDefaults (`sdMap`, `sdOf`, `startOf`, `beforeStart`, `setSd` in index.html). Before, it was kept only while in the future, and saving the student again wiped it. The form always shows it, and past dates are allowed for active students. A new student saved with it empty starts today. Before it, `isActiveOn` is false, so the student is not in Attendance, the Planner or alarms. Cancelling before it is refused in Attendance (`noClass`), Records (`saveLesson`) and the Planner (`clsCancel`). `missedFor` (dashboard, attendance report, Accounts reports) and the invoice count cancelled classes only from `startOf` (start date, else first Present lesson, else first rate date). Saving a start date deletes that student's Cancelled regular lessons dated before it.
  - Invoice, new layout from the user's second picture: an "Hourly Rate (RM)" column (one line per rate, with its dates, when the rate changed; "No rate set" when missing). Each class has a Total row: amount under the rate, "N classes" under Details, a thin line above and a double line below. At the bottom: Total Amount (RM, 2 decimals) and Total Classes. Headings are centred on two lines; the class name is centred and not bold; the day and time are on two lines; there are no blank lines in Details; gridlines are shown and printed. A split group class charges this Bill to its share (`share`).
  - Cancellation reasons: on screen and in Excel ("9/12 (student is sick)"), never in the PDF (`detailLines(r, false)`).
  - Total Classes counts classes. The user's picture showed 8 for 2 + 2 classes (8 was the total hours); this was flagged to the user.
  - Checked with Playwright and a mocked backend: totals 320/320/640, 4 classes, reason in Excel and not in the PDF, start date kept after re-saving, every cancel route refused before the start, no counts before the start, new student starts today, phone preview at 360px. The .xlsx was checked with openpyxl and LibreOffice. Not checked: Microsoft Excel, a real phone.
- Next task: issue a real invoice on the phone and open the Excel in Microsoft Excel.
- Done in Version 169 (merged to `main` 2026-12-18, live once GitHub Pages publishes):
  - Billing → "Issue invoice" (after Send bills): pick a start date, an end date and a Bill to, see the invoice, then Download Excel or Download PDF. The layout follows the user's paper invoice: Invoice Period / Bill To, then Class Name (1-to-1 / Group), Weekly Class (Day/Time), Billable Hours, Syllabus & Subject, and Details (Class conducted on, Class cancelled, Extra class, Trial class).
  - Rules: billable hours count Present lessons in the period, including replacement and extra classes. A group is counted once per class, as in `groupItems`. A regular class that is cancelled, or a past class day left unticked, is listed as cancelled. A "Replaced" class reads "18/12 class was replaced on 10/12 at 2:00 PM to 4:00 PM", matched through the replacement's "Replacement class for DD/MM" note. A group row lists its students with "(joined d/m)": the student's start date, or else their first lesson in the group. AS and A2 print as "A Levels". A student whose only lesson in the period is the trial gets just the "Trial class" section.
  - New: Students → edit → "Trial class (DD/MM/YY, optional)", stored as `_tr` in alarmDefaults (no Apps Script change).
  - Phones up to 430px: the four Billing buttons sit in two rows of two.
  - Checked with Playwright and a mocked backend, using the user's own example (Ali, O27 Physics, Lily), at 360px and 1280px. The .xlsx was opened with openpyxl and printed through LibreOffice (one landscape A4 page). Not checked: opening it in Microsoft Excel, and the Android app saving it to Downloads.
- Next task: issue a real invoice on the phone (Excel and PDF), and open the Excel file in Microsoft Excel.
- Done in Version 168 (merged to `main` 2026-12-17, live once GitHub Pages publishes). Small edits to existing code only:
  - Fixed: saves (students, planner, classes) vanished from the screen. A `load` already in flight when the user saved came back with the older sheet copy and overwrote `S`, and nothing reloaded afterwards. `reload()` now drops a reply that started before a save (`wgen` counter in index.html) and loads again once the queue is sent. `call()` no longer replaces `S` while saves are queued.
  - Fixed: Planner settings → Alarm → "Class start" tick unticked itself. It only saved with "Save defaults", and Close or any redraw threw it away. Every field in Default alarm settings now saves on change (`saveAlarmDefs(1)`). `saveAlarmDefs` and `resetAlarmDefs` used to rebuild `alarmDefaults` from a short whitelist, deleting `_ar`, `_td`, `_gb` and other underscore keys. They now keep everything.
  - Fixed: cancelling or deleting a replacement class left its original date as "Replaced". `unReplace()` and `fixReplaced()` in planner2.js (they wrap `op` and `render`) set the original lesson's note to "Cancelled", unless another live replacement for that date exists. Data that was already wrong is corrected on the next render. Not handled: un-cancelling the replacement does not turn the original back to "Replaced".
  - Fixed: the class-end alarm of a class ending at or after midnight (e.g. Wed 22:00–00:00) rang at 00:00 on the start day. It now rings on the next day (`eDay` in `alarmPlans()`), and yesterday's late class still gets its end alarm today.
  - Fixed: a group class rang one start alarm and one end alarm per student. It now rings once per group, keyed by `grpKey()`, start and end minute, and the alarm is titled with the group name.
  - Phones up to 430px wide: Attendance title, Report/Daily/Records, day picker and extra-class row, and the Planner week label, now wrap instead of spilling past the edge. This is one block, kept last in the CSS.
  - Checked with Playwright and a mocked backend (slow-load race, settings tick, alarm list, replacement cancel, layout scan at 360/393/412/800px). Not checked on a real phone or the live Apps Script.
- Next task: on the phone, check that a new student or planner item stays after saving, that the class start tick stays ticked, and the late-class and group end alarms.
- Done in Version 167 (merged to `main`, live once GitHub Pages publishes):
  - Phones: the Attendance reminder buttons keep their words inside (flex row that wraps; block at the end of the CSS).
  - Android app only (`window.AndroidAlarm`): dashboard "Pending events" card (pink, `.pendc`), above Outstanding, listing From-message messages still waiting, reading, failed or not yet saved (`pendingCard()` in v38.js). It disappears when the queue (`sd_msgq`) is empty. A message now stays in the queue until its events are saved: `mqHold` keeps it while its form is open, `mqDone()` removes it after the holiday save (planner2.js commit, note starting "Message: "), class-dates save (`schedSave`) or replacement/extra class save (`applyClasses`). Messages read without the AI are queued the same way.
  - Fixed: a Student Holiday read from a message opened as a Work item ("Add a title"), because reorg.js reset every new item's Type to Work. It now keeps the preset type.
  - Android app only: long press (550 ms) on a planner event (day, week and month views; `data-ev` tags, `evShare()` in planner2.js) opens Share event: Send on WhatsApp (`wa.me`), Add to Google Calendar (calendar.google.com TEMPLATE link with the phone's time zone), Copy text. A short tap still opens the event.
  - Checked with Playwright (Pixel 7 emulation, mocked backend and a fake `AndroidAlarm`). Not checked: the real WebView handing the WhatsApp and Calendar links to the apps.
- Done in Version 166 (merged to `main` with 167):
  - Attendance → Daily: "Cancel lesson" now opens a pop-up with an optional note ("Back" changes nothing). Cancelled lessons, and past days left unticked, get a "Note" button to add or edit the note (`noClass(sid, edit)` in index.html; the note is saved in the lesson's `note`). Holiday and Replaced lessons get no Note button, because their note is the tag that `clearHoliday` and the planner match on.
  - Checked with Playwright and a mocked backend: Back, cancel with a note, edit the note, past-day Note button; the saves carry the note.
- Done in Version 165 (merged to `main`, live once GitHub Pages publishes):
  - Fixed: class start alarms never rang unless "Class start: ring for every class" was on in Settings (or the class had a commute). The student form's Class start alarm section had no on/off switch, only title, scene and song.
  - Students → edit → Alarm → Class start alarm now has "Ring an alarm when this student's class starts" (`alarmCfg.s.on`, read by `stStartOn()` in v38.js; used in `alarmPlans()` in planner2.js). Older saves with a custom start title, scene or song count as on.
  - Checked with Playwright and a mocked backend: the tick saves, and class start alarms are built only for that student. Phone alarms (`nativeSync`) and web alarms both use `alarmPlans()`, so this one change covers both.
- Earlier, Version 164 (on `main`): data reload on resume, phone icon rail, one-line attendance rows, planner custom notification and map links, report page breaks, timing check, To-do student picker and rich text, slimmer buttons.
- Not yet verified: the alarm ringing on a real phone and on the live Apps Script (only a mocked backend was used). Untested on a device: alarm over the lock screen, Home stopping the alarm, To-do widget tick/edit/add (Android app 1.14.0). The To-do toolbar pen (handwriting) tool was not built.
- Next task: on the phone, try long-press share and the Pending events card, and tick the new box for a student, save, and check that the class start alarm rings. Then test the other device items above.
