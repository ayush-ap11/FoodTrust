# Known Limitations (As of B10.4)

1. **Content Approval**: All 200 B10.1 questions remain `REVIEW_PENDING` for human subject-matter and EN/HI/MR language review. Production exams are intentionally locked until questions are approved.
2. **Grading & Certificates (B10.5)**: No exam scores, pass/fail grades, star ratings, or digital certificates are computed or displayed yet.
3. **Live Proctoring (B11)**: Camera/microphone permissions and text-selection disabling are implemented, but continuous camera/audio recording, AI face/wall/person detection, and OS-level screenshot blocking belong to B11.
4. **Hosted Supabase Execution**: B10.1, B10.2, and B10.4 SQL migrations have been verified in an isolated local PostgreSQL (PGlite) instance; they must still be executed manually in the hosted Supabase SQL Editor.
5. **Physical Device Testing**: Physical Android verification in Expo Go has not yet been performed and is tracked in `01_ANDROID_TEST_CHECKLIST.md`.
