# 04: Streak and Slips

**What to build:** The Today screen shows my Streak prominently. It counts consecutive Days at or under the Daily Limit, including today while I'm at or under, and drops to 0 the moment today goes over (a Slip). Days with no Logs count. After the limit reaches zero, the Streak counts pouch-free Days, and a single Pouch is a Slip that resets it while the limit stays 0. The Today screen recomputes when the app returns to the foreground and when the day-start time passes while it is open. See spec: Streak rule, Slip.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] The Streak is shown on the Today screen
- [ ] The used/left/Streak numbers are correct after reopening the app from the background
- [ ] If the app is left open across the day-start time, Today rolls over without a reload
- [ ] Core tests: today included when at or under; Streak is 0 when today is over; Days with no Logs count; a past Slip ends the count; the count stops at the Plan's start Day; after zero, pouch-free Days count and one Pouch resets the Streak while the limit stays 0

## Comments

From the ticket 03 retro: Setup's Quit Date preview uses the `now` held in `App` state since the app loaded. The saved Plan always uses the moment Start is tapped. If setup is left open across the day-start time, the preview is one Day off until something re-renders with a fresh `now`. The rollover work for this ticket ("Today rolls over without a reload") should refresh `now` for Setup too.

From ticket 06: the Plan screen's previews and adjustments use the same `now` held in `App` state, which refreshes when switching between Today and the Plan screen. Rollover should refresh it while the Plan screen is open too.
