# Project: DictaFlow Quality, Optimization, and UX Review

## Architecture
- **Main Process (`src/main.js`)**: Owns the app lifecycle and the *invisibility contract* — the window is born hidden (`show: false`), stays out of the taskbar and Alt+Tab (`skipTaskbar`, `type: 'toolbar'`), is non-focusable by default so it never steals the caret from the target app, and is revealed with `showInactive()` only by a global shortcut. Also handles window sizing/positioning (`resize-window`), focus toggling (`set-focusable`), hiding (`hide-window`), dynamic `Escape` registration while recording (`recording-state`), clipboard paste injection (`paste-text`), and AI provider requests (`call-ai-api`).
- **Prompts (`src/prompts.js`)**: Single source of truth for system prompts, composed as `HEAD (channel) + RULE (mode) + TAIL (shared)` plus per-mode `maxOutputTokens`. Separate `audioPrompt()` / `textPrompt()` channels so the post-Whisper refine step is never told to "transcribe audio" it does not have.
- **Preload Script (`src/preload.js`)**: Exposes IPC under `window.api`: `onToggleRecord`, `onTogglePanel`, `onCancelRecord`, `pasteText`, `callAiApi`, `hideWindow`, `setFocusable`, `setRecordingState`, `setIgnoreMouseEvents`, `resizeWindow`.
- **Renderer Process (`src/renderer.jsx`, `src/components/DictaApp.jsx`)**: One HUD pill (record button, status + elapsed clock, mode cycler, panel toggle) and one optional panel (IA / Histórico / Tema). No long-press, no multi-stage capsule resizing. Audio capture lives in `useAudioRecorder` (mono 16 kHz Opus, cancel, 120 s cap), settings in `useSettings`, history in `useHistory`. Styles in `src/index.css`.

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
- `window.api.onToggleRecord(cb)`: Fired by the global shortcuts `Control+Alt+D` / `Super+Control+Space`. Main calls `showHud()` before sending, so one keypress reveals the HUD *and* starts recording.
- `window.api.onTogglePanel(cb)`: Fired by `Control+Alt+P`.
- `window.api.onCancelRecord(cb)`: Fired by `Escape`, which is registered globally *only* while recording (see `setRecordingState`) so it never hijacks Esc system-wide.
- `window.api.setRecordingState(bool)`: Registers/unregisters the `Escape` global shortcut in main.
- `window.api.setFocusable(bool)`: HUD is non-focusable; the panel turns focus on so API-key inputs accept keystrokes, and off again on close.
- `window.api.hideWindow()`: Hides the window (also drops focusability) once a dictation is delivered.
- `window.api.pasteText(text)`: Copies to clipboard, then injects via VBScript `SendKeys ^v` on Windows (clipboard-only fallback elsewhere). Hides/restores the window only when the panel had focus.
- `window.api.callAiApi({ provider, apiKey, mode, base64Audio, audioType })`: Returns `{ success: true, text }` or `{ success: false, error }`.
- `window.api.setIgnoreMouseEvents(ignore, options)`: Click-through toggle for the transparent canvas.
- `window.api.resizeWindow(width, height)`: HUD is 320×56; with the panel open, 320×486. Main re-centers at the bottom of the work area on every resize.

## Code Layout
- `src/main.js` - Electron Main Process code.
- `src/prompts.js` - System prompts and per-mode output-token caps (CommonJS, main-only).
- `src/preload.js` - Electron Preload Script.
- `src/renderer.jsx` - React entry point.
- `src/index.css` - UI and layout styles.
- `src/components/DictaApp.jsx` - HUD + panel layout.
- `src/hooks/` - `useAudioRecorder`, `useSettings`, `useHistory`.
- `tests/` - Directory for E2E tests, unit tests, and test runner configurations.
