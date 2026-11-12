# 09: Export and import a backup

**What to build:** In settings I can export all my Logs, Plan history and settings as one versioned JSON file (downloaded or shared through the iOS share sheet). I can import such a file: after I confirm, it replaces everything in the app in one go. An invalid or corrupt file is rejected with a clear message and nothing changes. See spec: Backup, Backup format; ADR-0002.

**Blocked by:** 07, 08

**Status:** ready-for-agent

- [ ] Export produces a JSON file with a format version, Logs, Plan history and settings
- [ ] Import validates the file with the core's backup parser before touching storage
- [ ] Import asks for confirmation and replaces all data in a single IndexedDB transaction
- [ ] A rejected file shows the errors and leaves data unchanged
- [ ] Core tests: exported data round-trips through the parser unchanged; malformed JSON, an unknown format version, missing fields, future-dated Logs and duplicate Log ids are each rejected with an error
