# E2E Test Suite Ready

DictaFlow's End-to-End testing infrastructure has been established. The test suite contains **82 test cases** covering all 7 features of the application, structured across 4 testing tiers.

## Architecture & Infrastructure

1. **Test Runner (`tests/runner.js`)**:
   - Spawns Electron programmatically.
   - Bypasses Electron's single-instance lock using a unique `--user-data-dir`.
   - Bypasses user media permissions and mocks microphone/audio inputs using Chromium flags:
     - `--use-fake-device-for-media-stream`
     - `--use-fake-ui-for-media-stream`
   - Configures the execution environment with `NODE_ENV=test`.
   - Listens to renderer stdout console logs for test progress.
   - Automatically terminates the process and saves results to `tests/results.json` upon completion.
   - Returns exit code `0` on success or `1` on failure.

2. **Test Harness (`tests/test-harness.js`)**:
   - Injected directly into the renderer process when running in test mode.
   - Mocks blocking dialog functions (`window.alert` and `window.confirm`) to prevent execution hangs.
   - Provides DOM and state query helpers (`click`, `setValueReact`, `waitFor`, `waitForText`).
   - Executes all test cases sequentially and logs details.

3. **Test Cases (`tests/test-cases.js`)**:
   - Defines the 82 structured test cases covering 7 core features:
     - **Recording**: Start/stop recording, wave visualization, mic error handling.
     - **AI Integration**: call-ai-api verification for Gemini, OpenAI, Groq, handling invalid credentials.
     - **System Prompts & Modes**: Validating prompts for general, professional, casual, programming, and prompt modes.
     - **Capsule UI & Window Management**: Initial size, ignoring mouse events, hover visual expansion/collapse delay thresholds, dashboard toggle resizing window.
     - **Settings & Storage**: LocalStorage persistence, switching providers, changing themes, handling storage quotas.
     - **History**: Adding successful transcriptions, rendering card elements, copy/paste triggers, clearing history.
     - **Global Shortcuts & Paste**: toggle-record simulation, pasting text triggers, window visibility toggles.

## How to Run the Tests

To execute the entire E2E test suite:

```bash
npm run test:e2e
```

The script will automatically build the project (`npm run build`) and run all 82 E2E test cases in an Electron instance, outputting logs to the terminal and saving final results to `tests/results.json`.
