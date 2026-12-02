# Pouchless v1

Status: ready-for-agent

## Problem Statement

I use nicotine pouches every day and want to quit, but I have no clear picture of how many I actually use, and "just use fewer" has no structure, so it never sticks. I need something that makes counting effortless, gives me a concrete schedule for getting down to zero, and rewards me day by day for sticking to it, so cutting down feels like progress instead of willpower alone.

## Solution

A web app for me only, added to my iPhone home screen so it opens like an app and costs nothing to run. It opens straight to a big "+1" button, so logging a Pouch is two taps: the icon, then +1. At setup I enter my Baseline and pick a Pace. The app then runs a Plan that lowers my Daily Limit by one Pouch per Step on a fixed schedule until it reaches zero, and shows my projected Quit Date. Each Day I can see how many Pouches I have left, and a Streak counts consecutive Days at or under my limit. A Slip resets the Streak but never changes the Plan. If the schedule gets ahead of me, I can choose to Repeat Step. Everything stays on the phone, and I can export a backup file and import it again.

## User Stories

### Setup

1. As a new user, I want to enter my Baseline (my usual number of Pouches per Day) at setup, so that the Plan starts from where I actually am.
2. As a new user, I want to choose a Pace (Gentle, every 14 Days; Steady, every 7 Days; Fast, every 3 Days), so that the taper speed matches how hard I want to push.
3. As a new user, I want Steady preselected, so that I can accept a sensible default with no thought.
4. As a new user, I want to see my projected Quit Date while choosing a Pace, so that I understand what each option means in real terms.
5. As a new user, I want the day-start time to default to 4am, so that late nights count toward the Day they belong to without my having to configure anything.
6. As a new user, I want the Plan to start on the Day I finish setup, at my Baseline, so that I can begin immediately.
7. As a new user, I want setup to take under a minute, so that I don't abandon it.

### Logging

8. As a user, I want the app to open straight to a big "+1" button, so that logging is easier than skipping it.
9. As a user, I want to log a Pouch with one tap on that button, so that logging takes almost no effort.
10. As a user, I want immediate visual feedback when a Pouch is logged, so that I trust the tap registered.
11. As a user, I want each Log to record the moment I tapped, so that my history is accurate.
12. As a user, I want a Pouch logged at 1am to count toward the previous Day, so that a late night doesn't count against the next Day's limit.
13. As a user, I want to add a Pouch I forgot to log, with an earlier time, so that my history stays honest.
14. As a user, I want to delete a Log I tapped by mistake, so that one mis-tap doesn't cause a Slip.
15. As a user, I want to be unable to log a Pouch in the future, so that my history can't be corrupted by accident.

### Today

16. As a user, I want to see how many Pouches I have left today, so that I can pace myself through the Day.
17. As a user, I want to see how many Pouches I've used today, so that I know where I stand.
18. As a user, I want to see clearly when I'm over today's Daily Limit and by how much, so that I'm honest with myself about the Slip.
19. As a user, I want to see today's Daily Limit, so that I know the rule I'm playing by.
20. As a user, I want to see my current Streak prominently, so that I'm motivated not to break it.
21. As a user, I want my Streak to include today while I'm still at or under the limit, so that the number feels live, like Duolingo.
22. As a user, I want my Streak to show 0 the moment today goes over the limit, so that the consequence is immediate and clear.
23. As a user, I want the Today screen to show Pouches left and my Streak right next to the +1 button, so that I get the main feedback the moment I log.
24. As a user, I want the Today screen to be correct when I reopen the app from the background, so that it never shows a stale count.
25. As a user, I want the Today screen to roll over to the new Day at the day-start time, even if the app was left open, so that each morning starts fresh.

### Plan

26. As a user, I want my Daily Limit to drop by one Pouch at each Step on a fixed schedule, so that I keep making progress toward Quit.
27. As a user, I want to see when the next Step is, so that I can prepare for it.
28. As a user, I want to see my projected Quit Date at any time, so that the end feels real.
29. As a user, I want to use Repeat Step when the schedule is getting ahead of me, so that I can hold my current limit for one more Pace interval.
30. As a user, I want Repeat Step to push every remaining Step and the Quit Date back by one interval, so that the effect is predictable.
31. As a user, I want to be able to use Repeat Step more than once, so that I can hold longer when life gets hard.
32. As a user, I want to see the new Quit Date before confirming a Repeat Step, so that I make an informed choice.
33. As a user, I want to change my Pace in the middle of a Plan, so that I can speed up or slow down as I learn what works.
34. As a user, I want a Pace change to leave today's Daily Limit and all past Days alone, so that changing speed never rewrites history.
35. As a user, I want a Slip to never change my Plan, so that the schedule stays fixed and in my control.

### Streak and history

36. As a user, I want a Day with no Logs to count as at or under the limit, so that a pouch-free Day is rewarded.
37. As a user, I want my Streak to be recalculated when I add or delete a Log on a past Day, so that it always reflects the truth.
38. As a user, I want a history of past Days showing Pouches used versus that Day's Daily Limit, so that I can see my trend.
39. As a user, I want Slip Days highlighted in history, so that I can spot patterns.
40. As a user, I want to open a past Day and see its individual Logs, so that I can fix mistakes.

### After zero, and New Plan

41. As a user who has reached a Daily Limit of zero, I want my Streak to count pouch-free Days, so that staying quit is rewarded.
42. As a user who has reached zero, I want a single Pouch to count as a Slip that resets my Streak, while the limit stays at zero, so that one slip isn't treated as total failure.
43. As a user who has really slipped back, I want to start a New Plan from a newly entered Baseline and Pace, so that I can restart from where I actually am.
44. As a user, I want a New Plan to happen only when I choose it, so that the app never decides I've failed.
45. As a user starting a New Plan, I want my previous Logs and history kept, so that I don't lose my record.

### Settings

46. As a user, I want to change the day-start time, so that it fits my sleep schedule.
47. As a user, I want all my data to stay on my phone, so that my nicotine use stays private.

### Install and backup

48. As a user, I want to add the app to my iPhone home screen and have it open full-screen like an app, so that it feels native without costing anything.
49. As a user, I want the app to work with no network connection, so that I can log anywhere.
50. As a user, I want the app to ask the browser to keep its storage permanently, so that iOS is less likely to wipe my history.
51. As a user, I want to export all my Logs, Plan history and settings as a file, so that I have a backup.
52. As a user, I want to import a backup file, replacing what's in the app after I confirm, so that I can recover my history on a new phone or after data loss.
53. As a user, I want an invalid or corrupt backup file to be rejected with a clear message and no changes made, so that a bad import can't destroy my data.

## Implementation Decisions

- **Platform**: a static TypeScript web app (Vite + React) installed to the iPhone home screen as a PWA (web app manifest, standalone display, icons, and a service worker caching the app shell so it works offline). Hosted free on GitHub Pages or Cloudflare Pages. One user, no accounts, no backend. See ADR-0002.
- **Modules**:
  - **Core**: a pure TypeScript module containing all the domain rules. It has no React, IndexedDB or browser imports, and never reads the clock or the device time zone itself; "now" and an IANA time zone are passed in. Time-zone-aware date arithmetic uses a small, well-tested date library rather than hand-rolled offset math. This is the only module with logic worth testing.
  - **Storage**: IndexedDB (through a thin wrapper such as `idb`) holding Logs, the Plan history and settings. It only converts between stored records and the core's plain data types. On startup it calls `navigator.storage.persist()`.
  - **Backup**: export writes Logs, the Plan history and settings as one versioned JSON file (downloaded or shared through the iOS share sheet). Import reads a file, validates it with the core, asks for confirmation, then replaces everything in storage in one transaction. Nothing is changed if validation fails.
  - **UI**: React screens for setup, Today (big +1 button, Pouches left, Streak), history / Day detail, Plan (next Step, Quit Date, Repeat Step, change Pace, New Plan) and settings (day-start time, export, import). These are thin views over the core's output. The Today screen recomputes when the app comes back to the foreground and at the next day-start time.
- **Core interface (the main seam)**: a pure snapshot function that takes:
  - the Plan history: for each Plan, its Baseline, its start Day, and an ordered list of adjustments (a Pace change on Day d, or a Repeat Step on Day d), plus the initial Pace
  - all Log timestamps
  - the day-start time and the IANA time zone to use
  - "now"

  It returns a snapshot with: the current Day; today's Daily Limit, Pouches used and Pouches left (negative when over); the Streak; the Pace in effect today; the next Step's Day (none when the limit is zero); the Quit Date; and a list of past Days, each with Pouches used, Daily Limit and whether it was a Slip. It should also expose a way to preview the snapshot that would result from a proposed adjustment (Repeat Step or Pace change), so the UI can show the new Quit Date before confirming.
- **Day rule**: each Day is named by a calendar date and starts the first time the wall clock in the supplied time zone reaches the day-start time on that date; it ends where the next Day starts. A timestamp belongs to the Day it falls in, so one before the day-start time belongs to the previous Day. When the clocks go back over the day-start time, the Day starts at its first reading; when they skip it, the Day starts as they jump. A wall-clock time that happens twice (a back-dated Log on a clocks-back night) means its first reading. Use calendar arithmetic, not fixed 24-hour durations, so daylight-saving changes work. Changing the day-start time reassigns all Logs to Days.
- **Step rule**: the Plan starts on its start Day with Daily Limit = Baseline. The first Step happens one Pace interval after the start Day; after that, each Step happens one interval after the previous one. Each Step lowers the limit by 1, never below 0. A Step due on Day d happens as the Day begins, so an adjustment made on Day d comes after it: on a Step's Day, Repeat Step holds the limit that Step just set. An adjustment is never applied to Days before the Day it was made.
  - **Repeat Step on Day d**: moves the next pending Step (and so every later one) back by one interval of the current Pace. It can be applied repeatedly, and is unavailable when the limit is already 0.
  - **Pace change on Day d**: the limit on Day d is unchanged; the next Step happens one new-Pace interval after Day d, and later Steps follow at the new Pace. A change to the Pace already in effect is unavailable. Once the limit is 0, a Pace change changes only the Pace shown.
- **Quit Date**: when the limit is above 0, it is the Day of the next Step plus (limit − 1) intervals at the current Pace; when the limit is 0, it is the Day it first reached 0.
- **Streak rule**: count backwards from today over consecutive Days covered by a Plan where Pouches used ≤ that Day's Daily Limit. Today counts if it is currently at or under the limit; if today is over, the Streak is 0. A Day with no Logs is at or under. Days before the first Plan's start Day end the count. Past Days are judged against the Plan that was in effect on that Day.
- **Slip**: a Day where Pouches used > Daily Limit. It resets the Streak only; it is never fed back into the Plan.
- **New Plan**: appends a new Plan to the Plan history, starting today with a new Baseline and Pace. Earlier Days keep being judged against the Plan that was in effect for them. Logs are never deleted by a New Plan.
- **Logs**: each Log is just an id and a timestamp. A Log can be created at "now" or at an earlier time chosen by the user, never in the future, and can be deleted. No strength, brand or notes. Purchases are kept apart from Logs: each Purchase is an id, a timestamp (always "now") and the Can Price at that moment in euro cents, and can be deleted. Spending this month uses the calendar month of each Purchase's Day.
- **Baseline validation**: a whole number from 1 to 999 (the cap keeps Quit Dates within a valid year), owned by the core's `parseBaseline`.
- **Backup format**: a single JSON object with a format version, Logs (id + ISO timestamp), the Plan history, Purchases (id + ISO timestamp + price in euro cents, from version 2) and settings (day-start time and, from version 2, Can Price). A version 1 file still imports, as no Purchases and the default Can Price. The core owns parsing and validation: given unknown input, it returns either valid app data or a list of errors, so a bad file can never reach storage.
- **Respects ADR-0001**: fixed-step taper with manual Repeat Step; no earned or automatic slowdown.
- **Respects ADR-0002**: home-screen web app, not native; no widgets.

## Testing Decisions

- **Core seams**: tests drive only the core module's public entry points, with plain value inputs (Plan history, Log timestamps, day-start time, a fixed IANA time zone, a fixed "now") and assert on what they return. The snapshot function and the backup parser are the main ones. Every domain rule the UI needs lives in the core, so when a rule doesn't fit those two (e.g. `parseBaseline`, `startPlan`), the core exposes a small pure entry point for it, and that entry point gets its own tests. No tests reach into internal helpers. Internal structure can be refactored freely as long as the entry points' outputs stay the same.
- **Framework**: Vitest, running the core in Node with no browser needed.
- **What a good test looks like**: describes a scenario in domain terms ("Baseline 10, Steady, 8 Days in, used 9 yesterday") and checks only observable outputs (limit, left, Streak, Quit Date, Slip flags).
- **Scenarios to cover**:
  - Day boundary: a 1am Log counts toward the previous Day; a Log exactly at the day-start time counts toward the new Day; daylight-saving start and end
  - Changing the day-start time reassigns Logs
  - Step timing for each Pace; the limit never goes below 0
  - Repeat Step: once, several times, unavailable at 0, Quit Date moves back by one interval each time
  - Pace change mid-Plan: today's limit unchanged, next Step one new interval later, Quit Date recalculated
  - Streak: includes today when at or under; 0 when today is over; Days with no Logs count; broken by a Slip; recalculated after a back-dated Log is added or a Log is deleted
  - After zero: pouch-free Streak; a single Pouch is a Slip; the limit stays 0
  - New Plan: earlier Days judged against the old Plan, today against the new one, Logs kept
  - Preview of a proposed adjustment matches the snapshot after actually applying it
  - Backup: export data round-trips through the parser unchanged; malformed JSON, a wrong format version, missing fields, future-dated Logs and duplicate Log ids are rejected with errors
- **Not tested in v1**: React components, the IndexedDB wrapper, the service worker and the manifest. Each is kept thin enough to check by hand on the iPhone.
- **Prior art**: none; the repo is greenfield. These tests set the pattern.

## Out of Scope

- Reminder or push notifications
- Badges, achievements or other rewards beyond the Streak
- Cloud sync or any server (export/import is the backup story)
- Home screen or lock screen widgets (not possible for iPhone web apps; see ADR-0002)
- Tracking strength (mg), brand, or how long a Pouch was in
- Native apps, iPad-specific or desktop layouts, Apple Watch
- Accounts or more than one user
- A "maintain a reduced level" goal (the only goal is Quit)
- An earned or automatic taper (see ADR-0001)
- Anti-cheat or nudges to log
- Streak freezes or repairs
- Custom Step sizes or custom Pace intervals beyond the three presets
- Handling travel across time zones beyond using the device's current time zone

## Further Notes

- Vocabulary follows `GLOSSARY.md`; the taper design follows `docs/adr/0001-fixed-step-taper.md`; the platform follows `docs/adr/0002-home-screen-web-app.md`.
- Personal-use app, so polish for other users is not a goal, though nothing should prevent it later.
- The app must be used from the home-screen icon: on iOS, the home-screen web app's storage is separate from Safari's for the same site.
- Because Streak, limits and Slips are all derived from Logs plus the Plan history, nothing derived needs to be stored; the store only keeps Logs, the Plan history and settings.
