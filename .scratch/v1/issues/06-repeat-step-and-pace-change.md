# 06: Repeat Step and changing Pace

**What to build:** From the Plan screen I can use Repeat Step to hold my current Daily Limit for one more Pace interval, or change my Pace. Before confirming either, I see the new Quit Date. Repeat Step can be used more than once and is unavailable when the limit is 0. Changing Pace leaves today's limit and all past Days alone; the next Step comes one new-Pace interval after the change. See spec: Step rule; ADR-0001.

**Blocked by:** 03

**Status:** resolved

- [x] A Plan screen shows the next Step and the Quit Date, with Repeat Step and Change Pace actions
- [x] Each action shows a preview of the new Quit Date and needs confirmation
- [x] Repeat Step is disabled when the limit is 0
- [x] Adjustments are stored in the Plan history
- [x] Core tests: one and several Repeat Steps each push the next Step and the Quit Date back by one interval; Repeat Step is unavailable at 0; a Pace change keeps today's limit, puts the next Step one new interval later, and recalculates the Quit Date; past Days' limits are unchanged; the preview equals the snapshot after applying the same adjustment

## Comments

From the ticket 03 retro: the Plan stored by ticket 03 (`src/core/index.ts`, `Plan`) is `{ baseline, pace, startDay }`, with no list of adjustments.
- Add the adjustments list, and read a stored Plan that lacks it as having `[]`.
- Rename `pace` to `initialPace`, or document that it means the initial Pace.
- `computeSnapshot` counts Steps with a closed formula (`floor(days since start / interval)`), which can't express a Repeat Step or a Pace change. Replace it with a walk through the adjustments, keeping the existing tests in `src/core/plan.test.ts` green.

Done in the commit that closes this ticket.

- Core: `Plan` is now `{ baseline, initialPace, startDay, adjustments }`. The closed-form Step count is replaced by a walk (`planStateOn`). Steps due on a Day happen as it begins, so an adjustment made on a Step's Day comes after that Step: Repeat Step then holds the limit the Step just set. New entry points: `adjustCurrentPlan` (records the adjustment on the Day of `now`; null when unavailable) and `previewAdjustment`. The snapshot now includes the current `pace`. The ticket 03 tests in `plan.test.ts` pass unchanged apart from the renamed field.
- Rule not in the spec: a change to the Pace already in effect is unavailable (null), so the Plan screen offers only the other two Paces. A Pace change after the limit reaches 0 is allowed and changes nothing but the shown Pace.
- Storage: records keep the field name `pace` (meaning the initial Pace). A missing `adjustments` is read as `[]`, so no database version bump is needed. `replaceCurrentPlan` rewrites the newest record in place.
- Tests: `src/core/adjustments.test.ts` covers every scenario in the ticket, plus edges: the start Day, a Day before the start, the last Day before a Step and the Step's Day, the Day the limit reaches 0 and well after, and adjustments at 03:59 and at exactly 04:00.
- Checked by hand in the T3 preview browser on 2026-11-19:
  - A ticket 03 record (`pace`, no `adjustments`) loads, and the Plan screen shows the limit, Pace, next Step and Quit Date.
  - Repeat Step previews, Cancel changes nothing, and Confirm applies exactly the previewed Next Step and Quit Date.
  - Changing Pace to Fast or Gentle previews and applies correctly, and the screen then offers only the other Paces.
  - Both adjustments survive a reload, stored on the one Plan record.
  - Repeat Step is disabled with a note at a limit of 0.
  - A fresh setup followed by both adjustments works the same.
- Checked only by reading the code: confirming makes the adjustment at the same `now` the preview used, so the saved result always equals the preview. If the Plan screen is left open across the day-start time, both preview and adjustment use the earlier Day until `now` refreshes (navigating between screens refreshes it). Ticket 04's rollover should refresh it for the Plan screen too.

