# DSA Revisit

Log every DSA problem you solve. It comes back after 3 days, then a week, then a month. Each time you try it cold, without your old code. That's how the pattern actually sticks before placements and interviews.

It runs in the browser, installs to your home screen like a real app and works with no internet. No account, no server, no monthly bill. Your problems stay on your own device.

## What's inside

```
app/                    the app itself (this is what you put online)
  index.html            screens and styles
  core.js               the revisit schedule, stats, import and export
  app.js                buttons and screens
  sw.js                 makes it work offline
  manifest.webmanifest  name and icon for "Add to Home Screen"
  icons/                app icons
samples/                example CSV files
  blank-template.csv
  example-import.csv
screenshots/            what it looks like
tests/                  checks for the schedule and the screens (optional)
DEPLOY-STEPS.md         put it online with GitHub Pages, about 10 minutes
LICENSE.txt
```

## How it works

1. **Log it the day you solve it.** Paste the link and the name fills itself in. Tap the pattern (two pointers, sliding window, DP...), the difficulty, and write the key trick in a line.
2. **It comes back in 3, 7 and 30 days.** The Today screen lists what's due, oldest first.
3. **Try it cold, then tap how it went.**
   - **Solved cold**: moves on to the next, longer gap. After the last one it's locked in.
   - **Needed a hint**: same gap again.
   - **Couldn't solve**: back tomorrow, then the 3, 7, 30 cycle starts over.
4. **Patterns** shows which patterns you solve cold and which keep slipping, so you know what to practise next.

Wrong tap? Undo it from the message at the bottom of the screen, or from the problem's page.

## Features

- Due-today list with late days shown, plus the next 7 days at a glance
- Streak (days in a row with a log or a revisit) and best streak
- Your key insight stays hidden during a revisit until you ask for it
- Optional "minutes this time" on each revisit
- Search, filters (Learning, Retry, Locked in) and a filter by pattern
- 34 starter patterns. Add your own or remove the ones you don't use
- Change the schedule (for example 1, 3, 7, 14, 30) and keep checking locked-in problems every 60 or 90 days if you like
- Calendar file with one event per revisit day and an alert at the hour you pick, since web apps on iPhone can't send notifications
- Backup and restore (one JSON file), CSV export for spreadsheets, CSV import that skips problems you already have
- Light and dark mode, phone and desktop layouts
- Works on iPhone 7 and newer (iOS 15+), Android, Mac and Windows

## Importing from a spreadsheet

The first row needs a `title` column. Everything else is optional:
`link, platform, difficulty, patterns, key_insight, minutes, solved_on`.
Separate patterns with `;`. Dates can be `2026-12-20` or `20/12/2026`.
Each problem is scheduled from its `solved_on` date. See `samples/example-import.csv`.

## Changing the name or colours

- App name: `<title>` and `apple-mobile-web-app-title` in `index.html`, `name` and `short_name` in `manifest.webmanifest`, and the brand line near the top of the `<body>`.
- Main colour: `--blue` in the `:root` block at the top of `index.html` (and in the dark block below it).
- Icons: replace the PNGs in `app/icons/` with your own at the same sizes.
- After any change, bump `VERSION` in `sw.js` so installed copies update.

## Your data

Everything is saved in the browser on that device (localStorage). Nothing is sent anywhere. If you clear Safari's website data, the problems go too, so use **Settings, Back up everything** now and then and keep the file in Files, iCloud Drive or Google Drive.

## Running the checks (optional, for developers)

```
node tests/core.test.js app/core.js
npm i jsdom && node tests/ui.test.js app
```
