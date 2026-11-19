# 06: Repeat Step and changing Pace

**What to build:** From the Plan screen I can use Repeat Step to hold my current Daily Limit for one more Pace interval, or change my Pace. Before confirming either, I see the new Quit Date. Repeat Step can be used more than once and is unavailable when the limit is 0. Changing Pace leaves today's limit and all past Days alone; the next Step comes one new-Pace interval after the change. See spec: Step rule; ADR-0001.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] A Plan screen shows the next Step and the Quit Date, with Repeat Step and Change Pace actions
- [ ] Each action shows a preview of the new Quit Date and needs confirmation
- [ ] Repeat Step is disabled when the limit is 0
- [ ] Adjustments are stored in the Plan history
- [ ] Core tests: one and several Repeat Steps each push the next Step and the Quit Date back by one interval; Repeat Step is unavailable at 0; a Pace change keeps today's limit, puts the next Step one new interval later, and recalculates the Quit Date; past Days' limits are unchanged; the preview equals the snapshot after applying the same adjustment

## Comments

From the ticket 03 retro: the Plan stored by ticket 03 (`src/core/index.ts`, `Plan`) is `{ baseline, pace, startDay }`, with no list of adjustments.
- Add the adjustments list, and read a stored Plan that lacks it as having `[]`.
- Rename `pace` to `initialPace`, or document that it means the initial Pace.
- `computeSnapshot` counts Steps with a closed formula (`floor(days since start / interval)`), which can't express a Repeat Step or a Pace change. Replace it with a walk through the adjustments, keeping the existing tests in `src/core/plan.test.ts` green.
