# FoodTrust End-to-End Physical Android Testing Checklist

> **Important**: All physical tests below start as `NOT TESTED`. Do not mark `PASS` until executed on a physical Android device or emulator.

## 10–15 Minute Quick Smoke Test
1. **T-01 / T-02**: Launch app → verify Splash → select `English` / `हिन्दी` / `मराठी`.
2. **T-03 / T-04**: Login with `9000000000` and OTP `123456`.
3. **T-22 → T-28**: From Dashboard, tap **Food safety knowledge exam** → tap **Dev Test Launcher** → run **B. Quick exam test (5 Q · 2 min)**.
4. **T-29 → T-33**: Select an option, clear selection, mark for review, switch language mid-exam, open Question Navigator, jump to Q5 → **Review answers**.
5. **T-37**: Tap **Submit examination** → confirm **Submit exam** → verify **Exam submitted** screen → tap **Back to dashboard**.
6. **T-36 (30s Expiry)**: Re-open **Dev Test Launcher** → run **C. Expiry test (5 Q · 30 sec)** → wait 30s → verify auto-freeze and transition to **Exam submitted**.

---

## Complete 38-Point Application Checklist

| Test ID | Area | Action | Expected Result | Actual Result | Status | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| T-01 | Splash screen | Cold-start app in Expo Go | Clean white/brand splash, routes to language or home | | NOT TESTED | |
| T-02 | Language selection | Switch EN / HI / MR | Immediate UI translation update | | NOT TESTED | |
| T-03 | Dummy login | Enter `9000000000` and continue | Navigates to OTP screen | | NOT TESTED | |
| T-04 | OTP verification | Enter `123456` in 6 boxes | Verifies and advances | | NOT TESTED | |
| T-05 | Owner details | Fill name, role, adult confirm | Saves draft cleanly | | NOT TESTED | |
| T-06 | Experience slider | Drag & tap all 5 stops | Accurate stop selection, no jump | | NOT TESTED | |
| T-07 | Business details | Fill business name, year, handlers | Advances to timings | | NOT TESTED | |
| T-08 | Working days & timings | Toggle days and edit 12h time | No UI freeze or time jump | | NOT TESTED | |
| T-09 | Business categories | Search & select primary/secondary | SVG illustrations render cleanly | | NOT TESTED | |
| T-10 | Food selection | Select veg/non-veg & foods | Conditional practice questions update | | NOT TESTED | |
| T-11 | Address & location | Use GPS or enter PIN + address | Validated without crash | | NOT TESTED | |
| T-12 | Profile review | Confirm accuracy & submit | Saves locally and queues sync | | NOT TESTED | |
| T-13 | Registration | Choose FSSAI / Street Vendor / None | Saves status without loop error | | NOT TESTED | |
| T-14 | PDF document upload | Pick PDF from Android Downloads/Drive | Saves to app storage, no READ error | | NOT TESTED | |
| T-15 | Gallery image upload | Pick JPG/PNG from Gallery | Saves & previews without false corruption | | NOT TESTED | |
| T-16 | Camera document capture | Capture document photo | Saves cleanly | | NOT TESTED | |
| T-17 | Document replacement | Replace existing uploaded doc | Updates cleanly; keeps old on cancel | | NOT TESTED | |
| T-18 | Premises photographs | Capture required shop photos | Saves thumbnail & main photo | | NOT TESTED | |
| T-19 | GPS permissions | Grant/deny location during photo | Records coordinates or honest unavailable | | NOT TESTED | |
| T-20 | Hygiene questionnaire | Answer & toggle follow-ups | Progress updates accurately | | NOT TESTED | |
| T-21 | Dashboard | View Home & Assessment tabs | Shows Knowledge Exam entry row | | NOT TESTED | |
| T-22 | Exam overview | Open Knowledge Exam | Shows 25 Q, 20 Min, No negative marking | | NOT TESTED | |
| T-23 | Examination instructions | Tap View exam instructions | 2×2 surroundings grid + rules | | NOT TESTED | |
| T-24 | White-wall instructions | Check text & illustration | Clear, unclipped in EN/HI/MR | | NOT TESTED | |
| T-25 | Camera permission | Tap Allow camera / Deny / Settings | Live front preview or recovery path | | NOT TESTED | |
| T-26 | Microphone permission | Tap Allow microphone | Updates status without recording audio | | NOT TESTED | |
| T-27 | Device readiness | Check all 3 self-confirmations | Continue enables when requirements met | | NOT TESTED | |
| T-28 | Examination start | Accept declaration & tap Start | Opens player and starts timer | | NOT TESTED | |
| T-29 | MCQ selection | Tap A/B/C/D, change, Clear selection | Instant selection, no auto-advance | | NOT TESTED | |
| T-30 | Timer | Observe timer & urgency colours | Counts down smoothly; amber ≤5m, red ≤1m | | NOT TESTED | |
| T-31 | Question navigation | Previous, Next, Palette grid jump | Preserves answers & scrolls to top | | NOT TESTED | |
| T-32 | Language switching | Switch EN/HI/MR inside player | Same question/option order & timer | | NOT TESTED | |
| T-33 | Mark for review | Toggle Mark for review | Amber bookmark persists on palette | | NOT TESTED | |
| T-34 | Offline recovery | Enable Airplane mode, answer, reconnect | Shows offline banner, syncs on reconnect | | NOT TESTED | |
| T-35 | Application restart | Force-close & reopen active exam | Restores answers, flags, current index | | NOT TESTED | |
| T-36 | Automatic expiry | Run 30s Expiry test (Scenario C) | Disables edits at 00:00 & submits | | NOT TESTED | |
| T-37 | Examination submission | Review → Submit → Confirm sheet | Shows Exam submitted (no fake score) | | NOT TESTED | |
| T-38 | Dashboard return | Tap Back to dashboard & press Back | Returns home; cannot reopen submitted exam | | NOT TESTED | |
