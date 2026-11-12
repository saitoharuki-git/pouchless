# 01: Log a Pouch and see today's count

**What to build:** The tracer bullet through every layer. Opening the app shows a big "+1" button and how many Pouches I've used today. Tapping +1 records a Log at the current moment, stored on the device so it survives a reload. The Day boundary is fixed at 4am for now, so a Pouch at 1am counts toward the previous Day. This ticket sets up the Vite + React + TypeScript project, Vitest, the pure core module (see spec: Core, Day rule) with a first version of the snapshot, and IndexedDB storage of Logs.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The project builds and runs locally; `npm test` runs Vitest
- [ ] The core module has no React, IndexedDB or browser imports and takes "now" and an IANA time zone as inputs
- [ ] Tapping +1 stores a Log in IndexedDB and the used-today count updates immediately
- [ ] Logs persist across a page reload
- [ ] Core tests: a 1am Log counts toward the previous Day; a Log exactly at 4am counts toward the new Day; daylight-saving start and end Days are handled correctly
- [ ] Tests only go through the core's public entry point
