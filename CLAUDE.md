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
- `todo.js`: month picker, To-do page, pin-to-desktop note.
- `sw.js`: service worker cache (bump version on release).

## Tech stack
- Plain HTML/CSS/JavaScript (ES5 style, IIFEs). No framework, no bundler, no npm dependencies.
- Data lives in a Google Sheet behind a Google Apps Script web app. The browser calls it via `op(action, payload)`, which queues writes offline.
- Offline copy in `localStorage` (`stash()`), service worker `sw.js` (network-first cache).
- Hosted on Netlify as static files from the repo root.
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
| `todo.js` | Custom month picker (collapsible years) for every `input[type=month]`, the To-do page, and the pin-to-desktop sticky note. |
| `sw.js` | Service worker: caches app files, never intercepts Google data requests. |
| `manifest.webmanifest`, `icon-*.png` | PWA install metadata and icons. |
| `alarms/` | Full-screen alarm themes (HTML/video) also bundled into the Android app's assets. |
| `design-system/student-desk/MASTER.md` | Design tokens, button naming and placement rules. Follow it for UI changes. |
| `studentdesk/` | Older packaged copy (web, Android, `apps-script/Code.gs`) plus setup README. `Code.gs` here is outdated; the live script differs. |

## Conventions and gotchas
- Pages are functions returning HTML strings; later files wrap earlier ones (`var prev = PAGES.x; PAGES.x = function(){...}`). Load order in `index.html` matters.
- Escape user text with `esc()`. Dates are ISO strings (`todayISO()`, `addD(iso, n)`).
- Extra settings that need no Apps Script change are stored as JSON inside `S.settings.alarmDefaults` under underscore keys (`_lc`, `_ar`, `_st`, `_pw`, `_td`), then saved with `op('saveSettings', {alarmDefaults})`.
- Forms open in the side drawer (`openDrawer(title, html, footer)`); confirmations use `confirmBox()`.
- Keep touch targets at least 44px and text contrast at WCAG AA; respect `prefers-reduced-motion`.
- Do not commit tooling or skill folders into this repo. The one exception is `.claude/settings.json`, which holds the end-of-session hook below.

## Session handoff
At the end of every session, before the last reply, update **Current Status** below: what was done (with the version number), what is not yet verified, and the next task. Commit it with the work and push. A Stop hook in `.claude/settings.json` reminds you when code was committed after the last CLAUDE.md change.

## Current Status
_Last updated: 2026-12-13_
- Done in Version 164 (merged to `main`, live on Netlify once deployed):
  - Data reloads when the app comes back to the front and every 3 minutes (`sdRefresh` in index.html); never while typing or with a drawer open.
  - Phones keep a 52px icon rail on the left (no more top hamburger); the top rail button opens it wide.
  - Attendance rows on one line with slim 32px boxes; the add row is type, time, student, hours.
  - Planner: Custom notification (number + minutes/hours/days/weeks, saved as minutes in `notify`); locations become map links (`mapHref`: `geo:` inside Android, Google Maps on the web); ‹ › are drawn chevrons (`ARW_L/ARW_R`).
  - Attendance report PDF: a new page after the summary, 1-to-1 classes, group classes and cancelled lessons.
  - Available timings: "Check a timing" (Can / Can with dates that do not work / Cannot) and a WhatsApp message (v38.js `avc*`).
  - To-do: Student picker first (compact list, group classes with all or specific students: `g`, `ss`), Due + Time row, Tasks rich-text box (`r` = cleaned HTML, `t` = plain text). Widget changes arrive through `sdPullTodo()` (`AndroidAlarm.takeTodoOps`).
  - Slimmer buttons (block at the end of the CSS); Group class rates moved from Billing to Students; portfolio cards share one header layout with the dropdown chevron.
- Not yet verified: everything on a real phone and on the live Apps Script (only a mocked backend was used). The Android To-do widget editor needs Android app 1.14.0 (repo `student-desk-android`, merged to `main`; its CI builds the APK). Untested on a device: alarm over the lock screen, Home stopping the alarm, widget tick/edit/add. The To-do toolbar pen (handwriting) tool was not built.
- Next task: install the 1.14.0 APK from the Android CI run, test the items above on the phone, and fix what fails.
