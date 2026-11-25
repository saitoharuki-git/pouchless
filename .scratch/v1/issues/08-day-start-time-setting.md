# 08: Day-start time setting

**What to build:** In settings I can change the day-start time (default 4am). All Logs, past and present, move onto the new Day boundaries, and the Daily Limit, Streak and history follow.

**Blocked by:** 01

**Status:** resolved

- [x] A settings screen lets me pick the day-start time, stored on the device
- [x] Today, history and the Streak reflect the new boundary immediately
- [x] Core tests: changing the day-start time moves a Log from one Day to the other; the 4am default holds when unset; DST still works with a non-default day-start time

## Comments

From the ticket 04 retro: `src/ui/App.tsx` builds `{ now, dayStart: DAY_START, timeZone }` in three places (the rollover timer, `finishSetup` and the `Setup` props) and spreads the same fields into the snapshot input. When `DAY_START` becomes a stored setting here, build one `Clock` per render and pass it to all of them. The rollover timer must also use the new day-start time, so changing the setting reschedules it.

Closed in one commit. Checked by hand in the preview (incognito, port 5183, Europe/Amsterdam): seeded a Plan and Logs at database version 2, including a Log at 2:30am today. With the 4am default, Today showed Used 0 and a 10 Day Streak. Setting 2:00 on the new Settings screen upgraded the database to version 3, saved `{ hours: 2, minutes: 0 }`, and Today showed Used 1 right away. The setting survived a reload, and with the clock shifted to 1:59:55 the app rolled over at 2:00 (Used 0, Daily Limit 1, 11 Day Streak). After merging ticket 05 (History), checked again: switching from 2:00 back to 4:00 moved the 2:30am Log from Today to Nov 24 on the History screen, and a forgotten Pouch added at 12:00 AM on Nov 24 landed on that Day, using the stored setting. Checked only by reading the code: changing the setting while the app is open reschedules the rollover timer, because the timer's effect depends on the per-render Clock, which changes with the day-start time. Typing into the time input didn't register in the preview; the arrow keys did.

Found while testing DST: when the clocks go back over a non-default day-start time (e.g. 1:30am in New York), the second pass through 1:00–1:29am fell back to the previous Day. `dayOf` now starts a Day at the first moment the wall clock reaches the day-start time, and `nextDayStart` uses that moment directly instead of a binary search.

Code review fixes (branch `review-fixes`): the Day rule in `.scratch/v1/spec.md` and the "Day" entry in `GLOSSARY.md` now say a Day starts the first time the wall clock reaches the day-start time, matching `dayOf`; a repeated wall time (back-dated Log on a clocks-back night) means its first reading, pinned by tests. In `src/core/day.ts`, `DayStart` is an alias of `TimeOfDay`, `dayOf` / `nextDayStartAfter` / `momentOn` take a `DayRule` (moved there; `Clock` and `SnapshotInput` build on it), `startOfDay` and `momentOn` share one Day parser, and `parseDayStart` became the general `parseTimeOfDay`.
