# 04: Check sync on the iPhone and the Mac

**What to build:** Nothing new: run the setup wizard, deploy, and check sync end to end against the real Supabase project.

**Blocked by:** 03, 05

**Status:** ready-for-human

- [ ] The user ran `scripts/supabase-setup.sh` and the deploy picked up the config
- [ ] Two incognito preview profiles (or two ports) against the real project: sign in on both, log on one, see it on the other; delete propagates; a New Plan propagates
- [ ] On the iPhone: sign in inside the home-screen app; its existing data merges into the account
- [ ] On the Mac: sign in on Setup; the iPhone's Plan, Logs and Purchases appear
- [ ] Offline on the iPhone, log a Pouch, go back online: it reaches the Mac
