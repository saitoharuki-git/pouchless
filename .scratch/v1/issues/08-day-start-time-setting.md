# 08: Day-start time setting

**What to build:** In settings I can change the day-start time (default 4am). All Logs, past and present, move onto the new Day boundaries, and the Daily Limit, Streak and history follow.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] A settings screen lets me pick the day-start time, stored on the device
- [ ] Today, history and the Streak reflect the new boundary immediately
- [ ] Core tests: changing the day-start time moves a Log from one Day to the other; the 4am default holds when unset; DST still works with a non-default day-start time
