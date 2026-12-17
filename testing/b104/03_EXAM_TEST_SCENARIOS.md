# Examination Test Scenarios (B10.4)

## Accessing the Development Test Launcher
1. Run the app in development mode (`npx expo start`).
2. Open **Dashboard** → tap **Food safety knowledge exam** (`/(exam)/overview`).
3. Scroll below the language selector and tap **Dev Test Launcher** (visible only when `__DEV__` is `true`).

## Synthetic Scenarios Available
- **A. Standard practice (`A_STANDARD_25`)**: 25 synthetic questions, 20-minute timer.
- **B. Quick exam test (`B_QUICK_5`)**: 5 synthetic questions, 2-minute timer.
- **C. Expiry test (`C_EXPIRY_30S`)**: 5 synthetic questions, 30-second timer — triggers the 30s warning immediately and auto-freezes/submits at `00:00`.
- **D. Resume test (`D_RESUME`)**: Starts at Q3 with Q1 pre-answered and Q2 marked for review.
- **E. Network recovery test (`E_OFFLINE_RECOVERY`)**: Starts with the non-blocking offline banner active while saving locally.
- **F. Long text test (`F_LONG_TEXT`)**: Long EN/HI/MR question and multiline options to verify wrapping and scrolling.

## Resetting Synthetic Drafts
Tap **Reset synthetic exam drafts** inside the Dev Test Launcher modal to clear only `dev_preview_*` drafts without touching owner profile, documents, photos, or questionnaire data.
