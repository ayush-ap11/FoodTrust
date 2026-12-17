# Complete Regression Checklist

- [ ] Existing 134 automated tests + new B10.4 tests pass (`node --test src/__tests__/*.mjs`).
- [ ] `npx tsc --noEmit` exits with `0`.
- [ ] `npx eslint --no-cache .` exits with `0`.
- [ ] `npx expo export --platform android` bundles cleanly.
- [ ] No `backend/b101` or answer keys present in `src/` bundle.
- [ ] Existing onboarding, document upload, photo evidence, and hygiene questionnaire flows unchanged.
- [ ] Real production examinations remain disabled while questions are `REVIEW_PENDING`.
