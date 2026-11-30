# Update 2 (dashboard colours, syllabus and subject coding, Monthly Report)
Same steps as below: paste the new apps-script/Code.gs, run setup, Deploy > New version; then upload the web folder to Netlify again.
After updating, open each student and set Syllabus (Checkpoint / IGCSE / AS / A2), exam sitting (MJ or ON + year) and Subject(s). Subject colours can be changed in Settings.
Monthly Report: button on the dashboard, and a banner appears on the last day of each month (and the first 10 days of the next) until you download it.
Cancelled lessons = last-minute cancellations. If a student told you in advance (holiday etc.), press "No class" on that day and it is not counted.

---

# What is new in this version (Dashboard redesign, Payment Summary, Accounts)

If you already did Parts 1 and 2 below, just update like this:
1. Apps Script: paste the new apps-script/Code.gs over the old one, save, run  setup  again.
   Google will ask for ONE new permission (Google Drive, used to keep your receipts in a folder called "Student Desk Evidence", and "connect to an external service" for the optional receipt reader). Approve it.
   Then Deploy > Manage deployments > pencil > Version: New version > Deploy. (Without this step Accounts cannot save.)
2. Netlify: upload the whole web folder again. It now has two new files, lib.js and accounts.js. Open your site twice in the browser.
3. Android: rebuild the app (Part 3) to get receipt photo upload and saving of PDFs into Downloads/Student Desk.
4. Optional: Settings > Receipt reader: paste an Anthropic API key so receipts are read automatically (date, item, shop, amount, tax category). Without it you type those in yourself.

New things:
- Dashboard in the new look, with a Payment Summary button next to the month. It asks for Year, Month and optional dates, then downloads a PDF.
- Billing > Accounts: Expenses (tax-deductible / non-deductible, split by year, latest first), Sports equipment, Lifestyle, Life & medical insurance, EPF, PRS and AI subscriptions. Each needs its receipt / statement and payment proof.
- Report PDF, Evidence PDF (receipt and proof together on one A4 page per entry) and Evidence ZIP (the original files) for any category, filter and period. Each entry also has its own PDF and Files buttons.
- Students have an optional Level / form (shown on the dashboard and summaries).

---

# Student Desk: complete package

Extract this zip into your Student Desk folder (replace files when asked).
Your students, lessons and billing live in your Google Sheet, so none of it is lost.

    apps-script/   Code.gs + appsscript.json   -> paste into Google Apps Script
    web/           the app screens             -> upload to Netlify
    android/       Android app project         -> build once for real alarms

Do the parts in this order.

## Update 7
- Replace Apps Script with apps-script/Code.gs, run setup, Deploy > New version (extra classes now keep a start time).
- Extra/replacement classes pastel orange on the Planner; Student Holiday grey; Summary report (PDF) button on Students for any months/years; monthly and yearly report banners on the dashboard.

## Update 6 (planner)
- Replace Apps Script with apps-script/Code.gs, run setup, Deploy > New version (adds class time, commute, holiday fields).
- Students: set a start time for each class day and the commute. Planner shows classes (Work) and commute automatically; clash pop-up; Personal Holiday message drafts; Student Holiday marks No class and reminds you the evening before (6:00 PM).

## Update 5
- IMPORTANT: replace the Apps Script code with apps-script/Code.gs, run setup once, then Deploy > Manage deployments > Edit > New version. Without this, syllabus, subject and exam sitting are not saved.
- Faster student saving, subject colour boxes, editable billing message (Settings), frosted cards.

## Update 5
- "Move blocks" button removed: double-click "Welcome to" (or press Alt+L) to move blocks, Esc to finish.

## Update 4 (dashboard)
- Active students details by sitting year with syllabus-coloured name pills; legend pill uses the reminder pill shape; removed sub-lines on two cards; sidebar Settings restyled. Upload the web folder to Netlify again; Apps Script unchanged.

## Update 3 (dashboard)
- Heading is now "Welcome to" with the month beside it; the reminder pill matches the sidebar Dashboard pill (same row and height); the fees chart card spans the first two cards; star removed; Notes replaced by "Details of Active students". Upload the web folder to Netlify again. Apps Script is unchanged.

## Part 1. Google side (about 5 minutes)
1. Open your Google Sheet, then Extensions > Apps Script.
2. Click Code.gs, select everything, delete it, and paste in apps-script/Code.gs.
3. If there is a file called Index (HTML) in the list, delete it. It is no longer used.
4. Project Settings (gear icon): tick "Show appsscript.json manifest file in editor". Open appsscript.json and paste in apps-script/appsscript.json.
5. Press Ctrl+S to save both files.
6. In the function dropdown at the top choose  setup  and click Run. Approve the permissions (Sheets, Calendar, triggers).
   This adds the new Planner tab and new columns to your Sheet. Your existing rows stay as they are.
7. Open the Execution log. Run  showConnection  and copy the "Access key" line.
8. Deploy > Manage deployments > pencil (Edit) > Version: New version > Who has access: Anyone > Deploy.
   If you have no deployment yet: Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone.
   Copy the Web app URL (it ends in /exec).

Keep the URL and the access key private. Together they open your data.

## Part 2. Netlify (about 3 minutes)
1. Open the web folder from this package. It must directly contain index.html, manifest.webmanifest, sw.js, _headers, icon-192.png and icon-512.png.
2. In Netlify: your site > Deploys > drag the web folder onto the upload box. Wait for "Published".
3. Open your site address in Chrome TWICE (the first load saves the update, the second shows it).
4. On the Connect screen paste the Web app URL and the Access key, then Connect.

## Part 3. Android app with real alarms (about 20 minutes, one time)
1. Install Android Studio (free): developer.android.com/studio. Use a current version.
2. Android Studio > Open > choose the android folder. Wait for "Gradle sync" to finish (can take 10 minutes the first time).
3. Build > Build Bundle(s) / APK(s) > Build APK(s). Click "locate" when it finishes to find app-debug.apk.
4. Copy app-debug.apk to your phone and tap it. Allow "install unknown apps" if asked. If Play Protect warns, choose Install anyway.
5. Open Student Desk. Type your Netlify address when asked. Connect with the URL and key.
6. Allow the permission screens: Notifications, Alarms & reminders, Full-screen notifications.
7. Phone Settings > Apps > Student Desk > Battery > Unrestricted.
8. In the app: Settings > Test alarm. It should ring in 5 seconds.
Uninstall the Chrome shortcut version first so you don't have two icons.

## Part 4. Other devices
- Windows: open the Netlify address in Chrome or Edge, Connect, then install it from the browser menu. Settings > Enable notifications & sound.
  Chrome > Settings > System > "Continue running background apps when Google Chrome is closed".
- iPad: Safari > Share > Add to Home Screen. Settings > Enable notifications. iPad apps pause in the background, so pop-ups only show while the app is open.

## If something goes wrong
- Page not found in the installed app: uninstall it, clear the site data in Chrome (Site settings > All sites > your address > Clear & reset), reopen the address and install again.
- "Wrong access key": run showConnection again and paste the key.
- Alarm does not ring: check Part 3 steps 6 and 7.
