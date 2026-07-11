# Scope: Implementation Track

## Objective
Implement all bug fixes (R1), token optimizations (R2), UX/UI improvements (R3), code quality/refactoring (R4), and cross-platform preparation (R5) for DictaFlow. Verify that all modifications pass the E2E test suite and undergo adversarial hardening.

## Architecture
- Refactor the React UI (`src/components/DictaApp.jsx`) to use custom hooks (`useAudioRecorder`, `useSettings`, `useHistory`, `useTheme`).
- Consolidate configurations and constants.
- Avoid any side-effects, resource leaks, or blocking UI calls.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M2 | Critical Bug Fixes (R1) | Resolve capsule hover, duplicate shortcuts, duplicate prompts, dead files, MediaStream leaks, temp audio files, blocking alerts | None | IN_PROGRESS |
| M3 | Token & API Optimization (R2) | Simplify system prompts, remove redundance, update Gemini model, optimize audio payload size | M2 | PLANNED |
| M4 | UX & Interface Improvements (R3) | Loading animations, toast entry/exit transition, dashboard mouseout close, active mode styling, date in history, scrollbar custom | M3 | PLANNED |
| M5 | Refactoring & Code Quality (R4) | Extract hooks, name constants, eliminate localStorage read in processAudio, preload API cleanup | M4 | PLANNED |
| M6 | Cross-Platform Prep (R5) | Platform checks, fallback clipboard paste documentation/logic | M5 | PLANNED |
| M7 | E2E Integration & adversarial verification (Tier 5) | Integrate with the E2E test suite, pass 100% of Tiers 1-4, execute white-box adversarial testing (Tier 5) | M6 | PLANNED |
