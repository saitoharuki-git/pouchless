# 05: History and fixing Logs

**What to build:** I can see a list of past Days with Pouches used against that Day's Daily Limit, with Slips highlighted. Opening a Day shows its individual Logs. I can add a forgotten Pouch at an earlier time (never in the future) and delete a Log tapped by mistake. The Streak and history recalculate immediately.

**Blocked by:** 04

**Status:** resolved

- [x] History lists every Day since the first Plan started, newest first, with used vs. limit and Slips highlighted
- [x] Day detail lists that Day's Logs with times
- [x] A Log can be added at a chosen earlier time; future times are rejected
- [x] A Log can be deleted
- [x] Core tests: adding a back-dated Log that pushes a past Day over its limit makes it a Slip and resets the Streak; deleting a Log that caused a Slip restores the Streak

## Comments

Built in one commit (the closing commit). History includes today at the top, labelled "Today", so a forgotten Pouch can be added to the current Day too. A time before the day-start time on a Day's detail means after midnight, still in that Day (e.g. 1:30 AM on Sun shows last in Sun's Logs).

Checked by hand in the preview (incognito, port 5181, Europe/Amsterdam): seeded Baseline 3 Steady from 2026-11-12 with a 4-Pouch Day on Nov 15 and 2 on Nov 22; History listed Nov 25 back to Nov 12 with Nov 15 highlighted as a Slip; adding a 1:30 AM Pouch to Nov 22 made it a Slip (3 / 2) and the Streak went 10 → 3, which survived a reload; 23:00 today was rejected as in the future, 09:00 today was added; deleting the 1:30 AM Log (with a Keep / Delete Log confirm) cleared the Slip and the Streak went back to 10.

Checked only by reading the code: the `<input type="time">` was filled by setting its value from script, since typing into it through the preview didn't register; the iPhone time picker wasn't tried.

Code review fixes (branch `review-fixes`): `DayRecord` gains `over` (Pouches over the Daily Limit, 0 unless a Slip), so Day detail no longer works out the Slip amount itself. Day detail reads the time input with the core's `parseTimeOfDay` instead of parsing by hand, and its `entry` callback variable is now `dayRecord`. New History tests at the Day the Daily Limit reaches 0 and a Day well after it. New `backdatedLogTime` tests pin that a wall time the clocks going back repeat means its first reading. Checked by hand (incognito, port 5186): adding a 1:00 AM Pouch to a 3-of-3 Day showed "4 of 3 Pouches (Slip: 1 over the Daily Limit)".
