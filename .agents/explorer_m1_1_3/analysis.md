# E2E Test Environment Analysis for Milestone M1.1

## 1. Executive Summary
This report defines the End-to-End (E2E) testing infrastructure, environment setup, test case format, and exit criteria for milestone **M1.1 (Test Infra & Mocks)** of the DictaFlow application. DictaFlow is an Electron-based desktop voice dictation application that interfaces with Google Gemini, OpenAI, and Groq APIs. The E2E tests must validate UI transitions, local storage settings, API mock integrations, history mechanisms, and window state transitions inside a containerized or automated test runner.

---

## 2. E2E Test Environment Setup
To build an automated, opaque-box, and predictable E2E test suite, the environment must configure:
1. **Application Launch and Lifecycle Management**: Using **Playwright** (`@playwright/test`) due to its native support for Electron.
2. **Audio Input Simulation (Fake Media Stream)**: Playwright launches Electron with Chrome command-line arguments to simulate a microphone, bypassing the OS-level microphone prompt.
3. **API Call Mocking (Node.js network layer)**: Since API calls are executed in the **Main Process** using standard Node.js global `fetch` (which bypasses Playwright's browser-context `page.route` interceptor), network mocking must be handled at the Node.js level.

### 2.1 Playwright Electron Launcher Configuration
Playwright requires launching the application from the main script (`src/main.js`). The launch configuration must inject specific Chromium flags to simulate audio capture.

```javascript
// Example Playwright Config Launch snippet
const { _electron: electron } = require('playwright');
const path = require('path');

const electronApp = await electron.launch({
  args: [
    path.join(__dirname, '../src/main.js'),
    '--use-fake-device-for-media-stream', // Emulates a microphone device
    '--use-fake-ui-for-media-stream',     // Automatically grants media access permissions
  ],
  env: {
    ...process.env,
    NODE_ENV: 'test',
  }
});

const page = await electronApp.firstWindow();
```

### 2.2 Network Mocking for Main Process Fetch Requests
Because the Main process fetches external AI APIs, we cannot mock them from the Renderer's browser context. The following strategies are proposed:
* **Option A: Mock HTTP requests using `nock` or MSW (Mock Service Worker for Node.js)**
  * **How it works**: By importing `nock` or setting up MSW in the main process when `process.env.NODE_ENV === 'test'`, we can intercept calls to:
    * Gemini: `https://generativelanguage.googleapis.com`
    * OpenAI: `https://api.openai.com`
    * Groq: `https://api.groq.com`
  * **Pros**: Transparent to the application code, maintains full end-to-end integration logic.
* **Option B: IPC Handler Interception in Tests**
  * **How it works**: Playwright allows evaluating scripts in the main process context to override IPC handlers.
    ```javascript
    await electronApp.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('call-ai-api');
      ipcMain.handle('call-ai-api', async () => {
        return { success: true, text: 'Transcrição mockada de teste.' };
      });
    });
    ```
  * **Pros**: Highly reliable, easy to programmatically change mock response per test case.
  * **Cons**: Skips the Main Process fetch execution logic.
* **Recommendation**: **Option B** is recommended for unit-like E2E tests validating the Renderer UI behavior, while **Option A** (using a tool like `nock`) should be set up to test the Main Process API handlers without hitting real endpoints.

---

## 3. Local Storage States Configuration
The Renderer process relies on `localStorage` to persist user settings and transcription history. The test suite needs to pre-set or verify these values.

### 3.1 Local Storage Keys and Schema
| Local Storage Key | Expected Types / Values | Purpose |
|-------------------|-------------------------|---------|
| `dictaflow_provider` | `'gemini' \| 'openai' \| 'groq'` | Active AI Provider |
| `dictaflow_gemini_key` | `string` | API Key for Gemini |
| `dictaflow_openai_key` | `string` | API Key for OpenAI |
| `dictaflow_groq_key` | `string` | API Key for Groq |
| `dictaflow_default_mode` | `'general' \| 'professional' \| 'casual' \| 'programming' \| 'prompt'` | Default dictation mode |
| `dictaflow_theme` | `'neon-purple' \| 'cyber-green' \| 'ocean-blue' \| 'monochrome'` | Visual UI theme applied to CSS variables |
| `dictaflow_history` | `Array<HistoryItem>` (JSON encoded) | Array of past transcriptions |

#### HistoryItem JSON Schema:
```json
[
  {
    "id": 1720627200000,
    "text": "Texto transcrevido e formatado.",
    "mode": "general",
    "timestamp": "13:20"
  }
]
```

### 3.2 Pre-setting Local Storage
Playwright allows setting local storage in the page context before starting tests or during setup:
```javascript
// Pre-set provider and fake key
await page.evaluate(() => {
  localStorage.setItem('dictaflow_provider', 'gemini');
  localStorage.setItem('dictaflow_gemini_key', 'AIzaSyFakeKey123');
  localStorage.setItem('dictaflow_theme', 'cyber-green');
  localStorage.setItem('dictaflow_history', JSON.stringify([
    { id: 1, text: 'Texto de teste 1', mode: 'general', timestamp: '12:00' }
  ]));
});
// Reload to apply initial settings
await page.reload();
```

### 3.3 Verifying Local Storage Changes
After UI actions (e.g., changing active provider, entering keys, clicking "Salvar"), the test must verify the storage matches expected changes:
```javascript
const savedProvider = await page.evaluate(() => localStorage.getItem('dictaflow_provider'));
expect(savedProvider).toBe('openai');
```

---

## 4. UI Assertions and Transitions

### 4.1 Transitions & Hover Animations
The Capsule component (`.capsule-container`) expands from 60px to 360px on hover.
* **The Hover Action**:
  ```javascript
  const capsule = page.locator('.capsule-container');
  await capsule.hover();
  ```
* **CSS Transition Validation**:
  * Since Bug 1 (CSS vs JS timer conflict) is active, unrolling expansion requires asserting proper transitions.
  * The transition duration is `0.35s` (cubic-bezier).
  * Wait for the transition to finish:
    ```javascript
    await expect(capsule).toHaveCSS('width', '360px');
    ```
  * Assert child components (status text, mode selector, settings button) become visible:
    ```javascript
    await expect(page.locator('.status-text')).toBeVisible();
    await expect(page.locator('.mode-selector')).toBeVisible();
    ```

### 4.2 Recording & Processing Animations
* **Recording**:
  * Trigger: click `.record-btn` or dispatch shortcut `Control+Alt+D`.
  * Assert record button has class `.recording` and displays waves.
  * Status text updates: `await expect(page.locator('.status-text')).toHaveText('Gravando...');`
* **Processing**:
  * Status text updates: `await expect(page.locator('.status-text')).toHaveText('Processando IA...');`
  * Spinner/loading element (R3.1) must be asserted for visibility.

### 4.3 Window Resizing
When the settings/dashboard panel is toggled, the main window bounds change:
* **Dashboard Closed (Capsule)**: `380px` wide, `70px` high.
* **Dashboard Open**: `380px` wide, `460px` high.

Since page viewport size is controlled by Electron window bounds, the test must query the native BrowserWindow bounds to verify resizing:
```javascript
const bounds = await electronApp.evaluate(async ({ BrowserWindow }) => {
  const win = BrowserWindow.getAllWindows()[0];
  return win.getBounds();
});
expect(bounds.width).toBe(380);
expect(bounds.height).toBe(460); // Or 70 depending on state
```

### 4.4 History Entries
To verify history rendering and management:
* Pre-populate history via local storage (see Section 3.2).
* Open Dashboard and navigate to History Tab:
  ```javascript
  await page.locator('.settings-btn').click();
  await page.locator('.tab-btn:has-text("Histórico")').click();
  ```
* Assert that the correct number of `.history-card` elements are rendered:
  ```javascript
  const cards = page.locator('.history-card');
  await expect(cards).toHaveCount(1);
  await expect(cards.locator('.history-card-body')).toHaveText('Texto de teste 1');
  ```
* **Clipboard copy validation**:
  * Click "Copiar" button on the history card.
  * Verify system clipboard content using Electron's clipboard API evaluated in the main process:
    ```javascript
    const clipboardText = await electronApp.evaluate(({ clipboard }) => clipboard.readText());
    expect(clipboardText).toBe('Texto de teste 1');
    ```
* **Inject / Paste action validation**:
  * Clicking "Colar" triggers IPC event `paste-text`.
  * We can spy/mock `ipcRenderer.send` or verify that the window hides/shows and clipboard contains the string.

---

## 5. Test Runner Status Reporting & Exit Criteria

### 5.1 Test Execution Reporting
The E2E test suite will be launched with a single script target in `package.json`:
```json
"scripts": {
  "test:e2e": "playwright test"
}
```

Playwright provides three primary reporting channels:
1. **Console (List/Line/Dot Reporter)**: Provides immediate feedback in standard output (stdout/stderr).
2. **HTML Reporter**: Produces an interactive report (`playwright-report/index.html`) with screenshots and trace videos, showing failing assertions and logs.
3. **JUnit XML Reporter**: Outputs `results.xml` for CI pipelines to parse test results automatically.

### 5.2 Test Runner Command Output Examples
A successful run:
```bash
$ npm run test:e2e

Running 45 tests using 4 workers
  45 passed (4.2s)
```
Exit code: `0`

A failed run:
```bash
$ npm run test:e2e

Running 45 tests using 4 workers
  42 passed
  3 failed

Failures:
  1) [E2E] Settings Panel > should save and display gemini API key
     Error: expect(received).toBe(expected) // Object.is equality
     Expected: "AIzaSySavedKey123"
     Received: ""

Exit code: 1
```

### 5.3 Exit Criteria for M1.1
1. **E2E Infrastructure Readiness**: Test runner configured with Playwright and capable of launching Electron with fake media stream flags.
2. **Deterministic Mock Servers**: Mock endpoints or IPC intercepts operational, allowing audio processing to complete without hitting real APIs.
3. **Successful Execution**: Running the test script executing empty/skeleton tests results in a clean exit code `0` with standard reporting formats generated.
