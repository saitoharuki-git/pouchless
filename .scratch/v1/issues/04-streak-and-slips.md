# 04: Streak and Slips

**What to build:** The Today screen shows my Streak prominently. It counts consecutive Days at or under the Daily Limit, including today while I'm at or under, and drops to 0 the moment today goes over (a Slip). Days with no Logs count. After the limit reaches zero, the Streak counts pouch-free Days, and a single Pouch is a Slip that resets it while the limit stays 0. The Today screen recomputes when the app returns to the foreground and when the day-start time passes while it is open. See spec: Streak rule, Slip.

**Blocked by:** 03

**Status:** resolved

- [x] The Streak is shown on the Today screen
- [x] The used/left/Streak numbers are correct after reopening the app from the background
- [x] If the app is left open across the day-start time, Today rolls over without a reload
- [x] Core tests: today included when at or under; Streak is 0 when today is over; Days with no Logs count; a past Slip ends the count; the count stops at the Plan's start Day; after zero, pouch-free Days count and one Pouch resets the Streak while the limit stays 0

## Comments

From the ticket 03 retro: Setup's Quit Date preview uses the `now` held in `App` state since the app loaded. The saved Plan always uses the moment Start is tapped. If setup is left open across the day-start time, the preview is one Day off until something re-renders with a fresh `now`. The rollover work for this ticket ("Today rolls over without a reload") should refresh `now` for Setup too.

From ticket 06: the Plan screen's previews and adjustments use the same `now` held in `App` state, which refreshes when switching between Today and the Plan screen. Rollover should refresh it while the Plan screen is open too.

Done in the commit that closes this ticket.

- Core: the snapshot now includes `streak`. It counts back from today and judges each Day against the Plan in effect on it, the latest one started on or before that Day. The count stops before the first Plan's start Day, so the Streak is 0 when `now` is before it. New entry point: `nextDayStart(clock)`, the moment the next Day begins. When daylight saving skips over the day-start time, the Day begins as the clocks jump, so a 2:30 day-start in New York on 2026-03-08 gives 3:00 EDT.
- UI: Today shows "N Day Streak" in large type above the Pouches left and the +1 button. `App` refreshes `now` on `visibilitychange` and `pageshow`, and sets a timer for `nextDayStart`. Setup, Today and the Plan screen all read that one `now`, so the ticket 03 and 06 notes (stale Setup and Plan screen previews across the day-start time) are covered too.
- Tests: `src/core/streak.test.ts` covers every scenario in the ticket. It also covers a Day before the start Day, the Step's Day against the Day before it, 03:59 against 04:00, a back-dated Log added and a Log deleted, and a New Plan (earlier Days judged against the old Plan). `src/core/rollover.test.ts` covers `nextDayStart` at 03:59, at 04:00, and across both daylight-saving changes in New York, including a skipped day-start time. Three mutants of the Streak code each made the tests fail: `>=` for `>`, today's limit used for every Day, and the first Plan used instead of the latest.
- Checked by hand in the T3 preview browser (incognito) on 2026-11-19, with a Baseline 3 Steady Plan seeded from 2026-11-12 and a Slip on 11-15:
  - Today showed a Streak of 4. Two taps took it to 0 left with the Streak still 4; a third tap gave −1 left and a Streak of 0.
  - It all survived a reload.
  - With the page clock shifted to 2026-11-20 03:59:55, a `visibilitychange` refreshed `now` but kept the old Day. Five seconds later the timer rolled Today over without a reload: Streak 1 (the Slip on 11-19 ends the count), 2 left.
- Checked only by reading the code: the `pageshow` listener (a back-forward-cache restore can't be triggered in the preview), and the Setup and Plan screens picking up the refreshed `now`.
- Known edge, not fixed: if the device clock goes back to between two Plans' start Days, the Streak judges today against the older Plan, while the Daily Limit shown comes from the newest. This needs a clock set backwards, so I left it.
