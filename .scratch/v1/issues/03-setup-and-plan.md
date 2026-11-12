# 03: Setup and the Plan

**What to build:** On first launch I go through setup: enter my Baseline (a whole number of at least 1), pick a Pace (Gentle, Steady or Fast, with Steady preselected), and see the projected Quit Date update as I choose. The Plan starts on the Day I finish setup. The Today screen then shows today's Daily Limit, Pouches left (negative when over), the Day of the next Step and the Quit Date. See spec: Step rule, Quit Date; ADR-0001.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Setup appears only when no Plan exists, and stores the Plan
- [ ] Baseline below 1 or non-integer is rejected
- [ ] The Quit Date preview updates live with the Pace
- [ ] Today shows the Daily Limit, used, left (negative when over), next Step Day and Quit Date
- [ ] Core tests: limit equals the Baseline on the start Day; the first Step lands one Pace interval after the start for each of Gentle, Steady and Fast; each Step lowers the limit by 1; the limit never goes below 0; the Quit Date is correct before and after Steps and once the limit reaches 0
