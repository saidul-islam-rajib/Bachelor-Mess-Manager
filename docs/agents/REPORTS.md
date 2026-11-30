# Progress reports

Written by `qa` each time overall progress passes another 10%. Newest first.

## 2026-11-30: 100% (89/89 done)

### architect
- Finished: none since last report. In progress: none. Blocked: none.

### fixer
- Finished: none since last report. In progress: none. Blocked: none.

### android
- Finished: D7 (default notification channel spec and doc). In progress: none. Blocked: none.

### ios
- Finished: I21 (admin permission overrides screen). In progress: none. Blocked: none.

### qa
- Merged D7 and I21; root typecheck, lint, allocation 39/39, mobile tsc, eslint, jest 79/79 pass (jest flaked once on a cold cache, passed on rerun).

### Try on the iPhone now
Follow `docs/mobile-on-iphone.md`: More > Admin > a user > Permissions to set allow/deny overrides.

### Owner decisions
F35: should removing a member with an unsettled due be blocked? Not done yet. `agents/integration` passes every check and is ready to squash-merge into `develop`.

## 2026-11-29: 90% (81/88 done)

### architect
- Finished: none since last report. In progress: none. Blocked: none.

### fixer
- Finished: F30 (stay days count Dhaka calendar days, inclusive of join day), F31 (round2 symmetric for negative amounts).
- In progress: F45-F47 todo. Blocked: none.

### android
- Finished: none since last report. In progress: none. Blocked: D6, D7 wait on I18, I19.

### ios
- Finished: none since last report. In progress: none. Blocked: I18 waits on F45, I19 on F46.

### qa
- Merged F30, F31; typecheck, lint, allocation 39/39, stay-days 4/4, round2-sign 13/13 pass. F31 changes money rounding only for negative values (round2(-1.005): -1 to -1.01), agreed.

### Try on the iPhone now
Follow `docs/mobile-on-iphone.md`: Home, Meals, Money, Mess, and More > Notifications and Profile.

### Owner decisions
F35: should removing a member with an unsettled due be blocked? Not done yet.

## 2026-11-28: 80% (73/88 done)

### architect
- Finished: none since last report. In progress: none. Blocked: none.

### fixer
- Finished: F25 (CI workflow), F29 (Dhaka-day membership window), F49/F50 (client logs, money tracing).
- In progress: F26 next (CI is red until the deploy guards land). Blocked: none.

### android
- Finished: D5 (settlement and members pass). In progress: none. Blocked: D6, D7 wait on I18, I19.

### ios
- Finished: I16 (profile). In progress: none. Blocked: I18 waits on F45, I19 on F46.

### qa
- Merged F25, F29; typecheck, lint, allocation 39/39, member-window 8/8 pass; check-workflows 16/18 (the two fails are F26). Ruled on F11/F28: block writes in closed months.

### Try on the iPhone now
Follow `docs/mobile-on-iphone.md`: Home, Meals, Money, Mess, and More > Notifications and Profile.

### Owner decisions
F35: should removing a member with an unsettled due be blocked? Not done yet.

## 2026-11-27: 70% (64/88 done)

### architect
- Finished: A6 (ADR-005 mobile plan), A7 (ADR-006 push), A8 (ADR-008 logging).
- In progress: none. Blocked: none.

### fixer
- Finished: F32-F35 permission guards, F36-F44 mobile contracts, F51 (tracing on auth and membership libs).
- In progress: remaining bugs and logging rows. Blocked: none.

### android
- Finished: D1-D4 passes. In progress: D5 in review. Blocked: none.

### ios
- Finished: I3-I14, I17, I20 (mobile logging), I15 (notifications screen).
- In progress: I16 profile next. Blocked: none.

### qa
- Finished: merged F51, I20, I15; root typecheck, lint, allocation 39/39, lib tracing 100/100, mobile tsc, eslint, jest 60/60 pass.

### Try on the iPhone now
Follow `docs/mobile-on-iphone.md`: Home dashboard, Meals, Money (bazar, bills, payments), Mess (settlement, members), and More > Notifications.

### Owner decisions
None.

## 2026-11-27: 60% (25/41 done)

### architect
- Finished since last report: none.
- In progress: none. Blocked: none.

### fixer
- Finished: F23 (only supervisors may set `toUserId` on collections), F20 (mobile OpenAPI contract for health and auth routes, `check-openapi.js`).
- In progress: none. F27 (dashboard and groups in the contract) is next, then I5 and D2 unblock.
- Blocked: none.

### android
- Finished: none. In progress: none. D2 waits for I5 and F27.
- Blocked: none.

### ios
- Finished: I4 (Android config wired into `app.config.ts`).
- In progress: none. I5 waits for F27.
- Blocked: none.

### qa
- Finished: merged F20 after typecheck, lint, allocation 39/39, check-openapi 16/16, check-mobile-auth 29/29 passed.

### Try on the iPhone now
Nothing new since the last report; follow `docs/mobile-on-iphone.md`. The dashboard arrives with I5.

### Owner decisions
- F11/F28: block or only warn for bills or payments dated in a closed month? qa's default is block.

## 2026-11-27: 50% (22/41 done)

### architect
- Finished since last report: A5 (ADRs broken into F20, F21, F25-F27, I3-I5, D2).
- In progress: none. Blocked: none.

### fixer
- Finished: F7 (daily charging per day), F9, F10, F13 (closed-group guards, bill edit shares), F14 (POST payment into a closed month rejected), F22 (one fronter offset row per payment, no more 500).
- In progress: none. F23 (P0) is next.
- Blocked: none.

### android
- Finished: D1 (`mobile/config/android.ts`, `docs/mobile-on-android.md`).
- In progress: none. D2 waits for I5. Blocked: none.

### ios
- Finished: I2 (iPhone run guide), I3 (refresh once on 401).
- In progress: none. I4 and I5 queued; I5 waits for F27.
- Blocked: none.

### qa
- Finished: merged F14, F22, I3 after typecheck, lint, allocation 39/39, the new checks and mobile tsc, eslint, jest 9/9 passed.

### Try on the iPhone now
Follow `docs/mobile-on-iphone.md`: run the backend on the laptop, open the app in Expo Go and sign in; an expired token now refreshes silently.

### Owner decisions
- F11/F28: should bills or payments dated in a closed month be blocked, or only warned? qa's default is block, as F14 does for new payments.

## 2026-11-26: 40% (15/35 done)

### architect
- Finished since last report: A4 (ADR-004: `ci.yml` on GitHub-hosted runners, deploy only from `develop`, EAS by owner only).
- In progress: none. A5 (break ADRs into tasks) is now unblocked.
- Blocked: none.

### fixer
- Finished: F12 (audit of collections, found F22-F24), F19 (mobile token auth: `/api/mobile/v1/auth/login`, `refresh`, `logout`, bearer fallback, web login unchanged).
- In progress: none. F13, F14, F22, F23 (P0) are queued.
- Blocked: none.

### android
- Finished: none.
- In progress: none. D1 waits for A5.
- Blocked: A5.

### ios
- Finished: I1 (Expo SDK 58 app in `mobile/`, sign-in and server picker).
- In progress: none. I2 (iPhone run guide) is next.
- Blocked: none.

### qa
- Finished: Q1; merged A4, F19 and I1 after typecheck, lint, allocation, mobile-auth (29/29) and mobile tsc, eslint, jest passed. `check-mail`, `check-meal-rate` and `check-signup-flow` fail the same way on the base branch (need a database or env), not from these merges.

### Try on the iPhone now
Not yet: `docs/mobile-on-iphone.md` (I2) is not written. The app and the login API now exist, so I2 is the next step.

### Owner decisions
- F11 and F14: should edits dated in a closed month be blocked, or only warned?

## 2026-11-26: 30% (11/30 done)

### architect
- Finished: A2 (ADR-002: bearer token beside cookie sessions, `/api/mobile/v1/auth/*`), A3 (ADR-003: standalone `mobile/`, ios leads, android owns `*.android.*`).
- In progress: none. A4 is next.
- Blocked: A5 waits for A4.

### fixer
- Finished: F7 (DAILY mode charges per day), F9 (closed group blocks bill edit/delete), F10 (bill amount edit keeps original share holders).
- In progress: none. F12, F13, F14 (P0) and F19 (mobile auth) are queued.
- Blocked: F8 waits on nothing now (F7 done).

### android
- Finished: none.
- Blocked: D1 waits for A4-based rewrite (A5) and the ios scaffold.

### ios
- Finished: none.
- In progress: none. I1 is unblocked (A1, A2, A3 done); I2 waits for I1.

### qa
- Finished: Q1; merged A3 and F10, all checks pass.
- In progress: none.

### Try on the iPhone now
Nothing yet. The app does not exist until I1 is done.

## 2026-11-26: 20% (6/28 done)

### architect
- Finished: A1 (ADR-001: one Expo React Native app, SDK 58).
- In progress: none. A2 to A4 are next.
- Blocked: A5 waits for A2, A3, A4.

### fixer
- Finished: F3 (bills audit, found F9 to F11), F4 (payments, settlement and closing audit, found F13 to F18).
- In progress: none. F7, F9, F10, F12, F13, F14 (all P0) are queued.
- Blocked: F8 waits for F7.

### android
- Finished: none.
- Blocked: D1 waits for A2, A3.

### ios
- Finished: none.
- Blocked: I1 waits for A2, A3; I2 waits for I1.

### qa
- Finished: Q1 (acceptance checklist at `docs/agents/ACCEPTANCE.md`).
- In progress: none.

### Try on the iPhone now
Nothing yet. The app does not exist until I1 is done.

### Owner decisions
- F11 and F14: should a bill or payment dated in a closed month be blocked, or only warned about?

## 2026-11-26: 10% (2/17 done)

### architect
- Finished: none.
- In progress: A1 sent back to `todo`; ADR-001 must follow the owner message and `MOBILE-REFERENCE.md`.
- Blocked: A2 to A5 not started.

### fixer
- Finished: F1 (typecheck and lint already clean), F2 (meal audit, found F7 and F8).
- In progress: none. F3 to F6 audits and F7 are queued.
- Blocked: F8 waits for F7.

### android
- Finished: none.
- Blocked: D1 waits for A1, A2, A3.

### ios
- Finished: none.
- Blocked: I1 and I2 wait for A1, A2, A3.

### qa
- Finished: none.
- In progress: Q1 acceptance checklist not started.

### Try on the iPhone now
Nothing yet; the mobile app does not exist until I1 is done.

### Owner decisions
None yet.
