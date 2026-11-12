# 05: History and fixing Logs

**What to build:** I can see a list of past Days with Pouches used against that Day's Daily Limit, with Slips highlighted. Opening a Day shows its individual Logs. I can add a forgotten Pouch at an earlier time (never in the future) and delete a Log tapped by mistake. The Streak and history recalculate immediately.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] History lists every Day since the first Plan started, newest first, with used vs. limit and Slips highlighted
- [ ] Day detail lists that Day's Logs with times
- [ ] A Log can be added at a chosen earlier time; future times are rejected
- [ ] A Log can be deleted
- [ ] Core tests: adding a back-dated Log that pushes a past Day over its limit makes it a Slip and resets the Streak; deleting a Log that caused a Slip restores the Streak
