# Scope: E2E Testing Track

## Objective
Design, build, and run a comprehensive, requirement-driven, opaque-box test suite for DictaFlow, covering Tiers 1-4. Publish `TEST_READY.md` upon completion.

## Architecture
- The test suite must be opaque-box, verifying features from `ORIGINAL_REQUEST.md` (e.g. Recording, AI Integration, Global Shortcuts, UI Themes, Settings, History).
- The test runner must be executable via a single command (e.g., `npm run test:e2e`).
- The test suite should mock the AI API calls (Gemini/OpenAI/Groq) to avoid hitting real endpoints, or use mock keys.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1.1 | Test Infra & Mocks | Set up the test runner, mock AI API servers/interceptors, and setup test environment | None | DONE |
| M1.2 | Tier 1: Feature Coverage | Write >=5 test cases per feature (7 features, total >=35 cases) | M1.1 | DONE |
| M1.3 | Tier 2: Boundary & Corner | Write >=5 boundary/edge case tests per feature (total >=35 cases) | M1.2 | DONE |
| M1.4 | Tier 3 & 4: Combinations & Scenarios | Write pairwise cross-feature tests (>=7) and real-world workloads (>=5) | M1.3 | DONE |
| M1.5 | Publish TEST_READY.md | Verify all tests pass, compile coverage summary, and write `TEST_READY.md` | M1.4 | DONE |
