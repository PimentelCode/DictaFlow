# DictaFlow Project Plan

This document outlines the execution plan for the quality review, optimization, and UX improvements of DictaFlow.

## Dual-Track Strategy
The project is split into two concurrent tracks:
1. **E2E Testing Track**: Designed to run independently of implementation specifics. Focuses on setting up a requirement-driven testing harness and writing opaque-box tests covering Tiers 1-4. Upon completion, publishes `TEST_READY.md`.
2. **Implementation Track**: Implements code corrections (R1), token optimizations (R2), UX improvements (R3), refactoring (R4), and cross-platform preparation (R5). In its final phase, integrates with the E2E test suite and runs white-box adversarial coverage hardening (Tier 5).

## Milestones Summary

| Milestone | Name | Owner | Dependencies | Status |
|-----------|------|-------|--------------|--------|
| **M1** | E2E Testing Track Setup | `sub_orch_e2e_testing` | None | DONE |
| **M2** | Critical Bug Fixes (R1) | `sub_orch_implementation` | M1 | IN_PROGRESS |
| **M3** | Token & API Optimization (R2) | `sub_orch_implementation` | M1, M2 | PLANNED |
| **M4** | UX & Interface Improvements (R3) | `sub_orch_implementation` | M1, M3 | PLANNED |
| **M5** | Refactoring & Code Quality (R4) | `sub_orch_implementation` | M1, M4 | PLANNED |
| **M6** | Cross-Platform Prep (R5) | `sub_orch_implementation` | M1, M5 | PLANNED |
| **M7** | E2E Integration & Hardening (Tier 5) | `sub_orch_implementation` | M1, M6 | PLANNED |

## Detailed Tasks

### Track 1: E2E Testing
- **Task M1.1**: Initialize testing framework (Vitest/Jest, standard Node, or customized testing script). Set up mock servers for Gemini, OpenAI, and Groq APIs.
- **Task M1.2**: Write Tier 1 tests (Feature Coverage): >=5 test cases per feature for 7 identified features (Recording, AI Integration, Modes, Text Injection, Shortcut, UI Theme, History).
- **Task M1.3**: Write Tier 2 tests (Boundary & Corner Cases): >=5 boundary test cases per feature (e.g. empty key, invalid api responses, massive text content, recording timeouts).
- **Task M1.4**: Write Tier 3 tests (Cross-Feature Combinations) and Tier 4 tests (Real-World Application workloads).
- **Task M1.5**: Run tests, check coverage, and publish `TEST_READY.md` containing verification commands.

### Track 2: Implementation & Fixes
- **Task M2**: Fix critical bugs:
  - capsule hover/collapse conflict (JS-only control, disable css :hover expansion visual competition).
  - duplicate global shortcut in `main.js`.
  - duplicate `SYSTEM_PROMPTS` between `main.js` and `DictaApp.jsx` (consolidate in `main.js`).
  - remove dead code: `FloatingBar.jsx`, `Settings.jsx`.
  - release `MediaStream` tracks on unmount/close.
  - avoid temp file creation for provider Gemini and OpenAI, read buffer directly for Groq.
  - replace blocking `alert()` and `window.confirm()` with non-blocking inline toasts or modal UI elements.
  - remove dead preload APIs (`openSettings`, `closeSettings`).
- **Task M3**: Optimize tokens:
  - encurt system prompts to save cost while keeping quality.
  - remove redundant instruction in Gemini provider call.
  - update Gemini model to more cost-effective option if available (e.g. `gemini-2.0-flash-lite`).
- **Task M4**: UX & UI Improvements:
  - loading animation spinner for "Processing" status.
  - toast entry/exit transition animations.
  - close dashboard drawer when mouse leaves the dashboard area.
  - styling indicator of active mode in dropdown.
  - show date in history list items.
  - custom scrollbar in dashboard content.
- **Task M5**: Refactoring & Code Quality:
  - extract custom hooks: `useAudioRecorder`, `useSettings`, `useHistory`, `useTheme`.
  - extract hardcoded values into named constants.
  - eliminate direct `localStorage` read in `processAudio` (use state instead).
- **Task M6**: Cross-platform preparation:
  - check operating system platform.
  - document and write fallback clipboard copy logic for non-Windows platforms.
- **Task M7**: End-to-end integration and adversarial coverage hardening:
  - verify all implemented changes pass 100% of the E2E test suite.
  - run adversarial white-box testing (Tier 5) using Challenger subagents to hunt for gaps and address code/performance issues.
