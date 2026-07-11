# Project: DictaFlow Quality, Optimization, and UX Review

## Architecture
- **Main Process (`src/main.js`)**: Coordinates the application lifecycle, system window positioning, sizing (`resize-window`), mouse event ignoring (`set-ignore-mouse-events`), global keyboard shortcut registration (`toggle-record`), clipboard operations with pasting, and AI service provider requests (`call-ai-api`).
- **Preload Script (`src/preload.js`)**: Exposes IPC channels under a unified `window.api` namespace for context isolation: `onToggleRecord`, `pasteText`, `callAiApi`, `setIgnoreMouseEvents`, and `resizeWindow`.
- **Renderer Process (`src/renderer.jsx`, `src/components/DictaApp.jsx`)**: Manages the user interface, recording state, recording timer, audio stream acquisition via MediaRecorder, local history and settings storage in `localStorage`, styles in `src/index.css`, theme variables, and layout rendering.

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | E2E Testing Track Setup | Design test infra/runner, write E2E tests for Tiers 1-4, publish `TEST_READY.md` | None | DONE |
| M2 | Critical Bug Fixes (R1) | Resolve capsule hover, duplicate shortcuts, duplicate prompts, dead files, MediaStream leaks, temp audio files, blocking alerts | M1 | IN_PROGRESS (Conv: 1d57b02d-b1f2-4d9b-af4e-73ccaf3e6676) |
| M3 | Token & API Optimization (R2) | Simplify system prompts, remove redundance, update Gemini model, optimize audio payload size | M1, M2 | PLANNED |
| M4 | UX & Interface Improvements (R3) | Loading animations, toast entry/exit transition, dashboard mouseout close, active mode styling, date in history, scrollbar custom | M1, M3 | PLANNED |
| M5 | Refactoring & Code Quality (R4) | Extract hooks, name constants, eliminate localStorage read in processAudio, preload API cleanup | M1, M4 | PLANNED |
| M6 | Cross-Platform Prep (R5) | Platform checks, fallback clipboard paste documentation/logic | M1, M5 | PLANNED |
| M7 | Final E2E Pass & Hardening (Tier 5) | Ensure 100% test pass on Tiers 1-4, execute white-box adversarial testing, verify layout | M1, M6 | PLANNED |

## Interface Contracts
### Renderer Process ↔ Preload ↔ Main Process
- `window.api.onToggleRecord(callback)`: Registers a callback in the Renderer triggered when the main process registers the global shortcut `Super+Control+Space` or `Control+Alt+D`.
- `window.api.pasteText(text)`: Tells main process to copy text, hide window, execute paste action (VBScript on Windows, clipboard fallback on others), and restore window visibility.
- `window.api.callAiApi({ provider, apiKey, mode, base64Audio, audioType })`: Invokes main process handler `call-ai-api` to make API calls to Gemini/OpenAI/Groq. Returns `{ success: true, text }` or `{ success: false, error }`.
- `window.api.setIgnoreMouseEvents(ignore, options)`: Toggles main window ignoring mouse clicks to allow clicking items below the transparent window canvas.
- `window.api.resizeWindow(width, height)`: resizes the main window to adapt between Capsule (380x70) and Dashboard (380x460).

## Code Layout
- `src/main.js` - Electron Main Process code.
- `src/preload.js` - Electron Preload Script.
- `src/renderer.jsx` - React entry point.
- `src/index.css` - UI and layout styles.
- `src/components/DictaApp.jsx` - Core React layout (to be refactored into hooks).
- `src/components/hooks/` - Directory to store extracted hooks.
- `tests/` - Directory for E2E tests, unit tests, and test runner configurations.
