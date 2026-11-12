# 07: New Plan

**What to build:** When I've slipped back, I can choose to start a New Plan from a newly entered Baseline and Pace, starting today. It is never started automatically. My earlier Logs and history are kept, and past Days are still judged against the Plan that was in effect on them.

**Blocked by:** 04, 06

**Status:** ready-for-agent

- [ ] A New Plan action asks for a Baseline and Pace (with Quit Date preview) and needs confirmation
- [ ] The New Plan is appended to the Plan history; no Logs are deleted
- [ ] History still shows earlier Days with their old Daily Limits
- [ ] Core tests: after a New Plan, today uses the new Baseline; Days before it are judged against the old Plan (including any old adjustments); the Streak across the switch follows the per-Day rule
