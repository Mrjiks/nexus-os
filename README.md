# NexusOS

A mobile-first web app for notes, `[[wiki links]]`, natural-language tasks and a daily schedule.
It installs on an iPhone's Home Screen, runs full-screen and works offline. All data stays on the device.

## Features

- **Block notes:** text, headings, tasks and callouts. You can edit, reorder, retag, rename and delete them.
- **Wiki links:** tap `[[Note Title]]` to open that note; a link to a missing note creates it. Each note shows the notes that link to it, and renaming a note updates every link to it.
- **Quick task syntax:** `Call Alex friday at 3pm #work !high` gives a due date, time, tag and priority. Relative words are saved as real dates.
- **Views:** Today (overdue, due today, next 7 days, anytime), Tasks (list or board), Schedule (per-day time blocks).
- **Calendar export:** tap the calendar button on a task or time block, or export a day or week, to add it to Apple Calendar (`.ics`) or Google Calendar. Events carry a reminder, so your phone's calendar sends the notification.
- **Calendar import:** import an `.ics` export from Google, iCloud or Outlook in the Schedule tab. Its events, including recurring ones and time zones, show read-only next to your tasks. Import again to refresh.
- **iPhone app:** home-screen icon, standalone full-screen mode, layout that fits the notch and home bar, no zoom when typing, keyboard-aware bottom sheet.
- **Offline and updates:** a service worker caches the app; when you deploy a new version, the app shows an "Update available" bar instead of reloading by itself.
- **Backup:** export or import a JSON file from the Guide screen (uses the iOS share sheet, so you can "Save to Files").

## Develop

```bash
npm install
npm run dev        # http://localhost:5173/nexus-os/
npm run build      # production build in dist/
npm run preview    # serve the build, service worker included
```

To change the app icon, edit `public/logo.svg` and run `npm run generate-icons`.

## Deploy to GitHub Pages

1. Create a GitHub repository (for example `nexus-os`) and push this folder to `main`, including `package-lock.json`.
2. If the repository name isn't `nexus-os`, change `const base = '/nexus-os/'` in `vite.config.js` to `/<your-repo-name>/`.
3. On GitHub, open **Settings → Pages** and set **Source** to **GitHub Actions**.
4. Each push to `main` builds and deploys to `https://<user>.github.io/<repo>/`.

## Install on iPhone

1. Open the GitHub Pages URL in **Safari**.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Launch NexusOS from the Home Screen icon.

Data is stored per browser: the Home Screen app and Safari tabs keep separate copies, and nothing syncs between devices. Use Export/Import in the Guide to move or back up your data.

## Project layout

```
src/
  NexusOS.jsx          app state and actions
  main.jsx             entry point
  hooks.js             today's date, keyboard inset, install prompt
  lib/dates.js         date and time helpers
  lib/nlp.js           quick task syntax parser
  lib/storage.js       localStorage, sample data, migration, export
  lib/ics.js           .ics calendar writer/reader (recurrence, time zones)
  lib/calendarExport.js  tasks and time blocks to calendar events
  components/          NoteView, QuickCapture, CalendarSheet, TaskCard, UpdatePrompt, InstallBanner, ui
  views/               Today, Notes list, Tasks, Schedule, Guide
public/                logo.svg and generated PNG icons
```
