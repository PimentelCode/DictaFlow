# E2E Test Runner Analysis for Electron (DictaFlow)

This report presents a self-contained, dependency-free E2E test runner design for the Electron application **DictaFlow**. The design operates entirely offline in **CODE_ONLY** mode and relies solely on Node.js built-in APIs and Chromium/Electron features.

---

## 1. Running Electron Programmatically

To run Electron programmatically without third-party frameworks (such as Playwright or Spectron), we can launch Electron as a child process using Node.js's built-in `child_process.spawn`.

### Binary Resolution
In a standard npm workspace where `electron` is listed as a developer dependency (in `package.json`), the path to the Electron binary can be resolved directly inside Node.js using:
```javascript
const electronPath = require('electron'); // Returns the absolute path to the Electron executable
```
This avoids hardcoding paths, making the runner cross-platform.

### Process Isolation and Single-Instance Lock
By default, `src/main.js` contains a single-instance lock to prevent multiple windows from spawning:
```javascript
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  process.exit(0);
}
```
If a developer runs the test suite while the main application is running, the test instance will exit immediately. To solve this, we pass a custom user data directory to the test process:
- Electron switch: `--user-data-dir=...`
- Node process setup:
  ```javascript
  const { spawn } = require('child_process');
  const path = require('path');
  const electronPath = require('electron');

  const testUserData = path.join(__dirname, '../.test-user-data');
  const child = spawn(electronPath, [
    path.join(__dirname, '../src/main.js'),
    '--test-mode',
    `--user-data-dir=${testUserData}`
  ], {
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'test' }
  });
  ```
Because `app.requestSingleInstanceLock()` is scoped to the user data directory, this isolated instance acquires its own lock, permitting parallel execution without interference.

---

## 2. Test Execution Loop Architecture

The test execution loop consists of a CLI coordinator (main process side) and an injector (renderer process side).

```
  +------------------+                   +----------------------+
  |  E2E CLI Script  |                   | Electron Main        |
  |  (run-e2e.js)    | --(spawns proc)-->| (src/main.js)        |
  +------------------+                   +-----------+----------+
          ^                                          |
          | (reads results JSON)           (injects scripts via
          |                                 executeJavaScript)
          |                                          |
          |                                          v
  +-------+----------+                   +-----------+----------+
  |   results.json   |<--(writes file)---|  Electron Renderer   |
  |  (Test Report)   |                   | (Vite/React App)     |
  +------------------+                   +----------------------+
```

### Main Process Setup (`src/main.js`)
When started with the `--test-mode` flag, the Main Process adapts its configuration:
1. **Mocking Permissions**: Bypasses browser-level microphone permission prompts.
2. **IPC Integration**: Overrides the `call-ai-api` channel to intercept calls and return pre-configured mock AI output.
3. **Execution Trigger**: Once the window loads (`did-finish-load`), the Main Process reads the test helper (`tests/test-helper.js`) and test suite (`tests/suite.js`) from disk and evaluates them inside the browser context using `webContents.executeJavaScript`.

```javascript
// Inside src/main.js createMainWindow()
mainWindow.webContents.on('did-finish-load', async () => {
  if (process.argv.includes('--test-mode')) {
    const helper = fs.readFileSync(path.join(__dirname, '../tests/test-helper.js'), 'utf8');
    const suite = fs.readFileSync(path.join(__dirname, '../tests/suite.js'), 'utf8');
    
    // Inject runner and assertions
    await mainWindow.webContents.executeJavaScript(helper);
    await mainWindow.webContents.executeJavaScript(suite);
  }
});
```

---

## 3. Simulating Clicks, Verifying State, and Mocking

### DOM Manipulation and Click Simulation
Because React registers event listeners on virtual roots, standard DOM `.click()` may sometimes fail to trigger elements expecting detailed pointer sequences. We dispatch custom `MouseEvent` wrappers:
```javascript
// tests/test-helper.js utility
window.__testUtils = {
  waitForSelector: async (selector, timeout = 5000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const el = document.querySelector(selector);
      if (el) return el;
      await new Promise(r => setTimeout(r, 100));
    }
    throw new Error(`Timeout waiting for selector: ${selector}`);
  },

  click: async (selector) => {
    const el = await window.__testUtils.waitForSelector(selector);
    const evt = new MouseEvent('click', { bubbles: true, cancelable: true });
    el.dispatchEvent(evt);
  }
};
```

### Simulating Inputs and Selecting Options in React
React overrides standard DOM setters (e.g., `input.value = 'X'`). To trigger input events in React, we call the native value setter prototype:
```javascript
window.__testUtils.type = async (selector, text) => {
  const el = await window.__testUtils.waitForSelector(selector);
  const prototype = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
  nativeSetter.call(el, text);
  el.dispatchEvent(new Event('input', { bubbles: true }));
};

window.__testUtils.select = async (selector, value) => {
  const el = await window.__testUtils.waitForSelector(selector);
  el.value = value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
};
```

### Mocking Media Streams (Audio Capture)
Since E2E tests need to run headless or in non-interactive CI environments without microphones, we utilize Chromium command line flags to simulate media hardware:
- `--use-fake-device-for-media-stream`: Automatically provisions a virtual loopback audio input (generates a synthesized beep) so `navigator.mediaDevices.getUserMedia` succeeds.
- `--use-fake-ui-for-media-stream`: Automatically bypasses and approves browser-level microphone access alerts.
- `--use-file-for-fake-audio-capture=path/to/voice.wav`: (Optional) Feeds a pre-recorded WAV file as input to test audio flows realistically.

These flags are passed to Chromium programmatically when initializing the Electron process or added inside `src/main.js` before ready:
```javascript
if (process.argv.includes('--test-mode')) {
  app.commandLine.appendSwitch('use-fake-device-for-media-stream');
  app.commandLine.appendSwitch('use-fake-ui-for-media-stream');
}
```

### Mocking AI API Calls
In offline mode, network requests to external AI APIs (Gemini, OpenAI, Groq) will fail. To mock these:
```javascript
// src/main.js
if (process.argv.includes('--test-mode')) {
  ipcMain.handle('call-ai-api', async (event, params) => {
    // Intercept requests and return mock data based on parameters
    return {
      success: true,
      text: "Transcrição e correção simulada offline de DictaFlow."
    };
  });
}
```

### Transmitting Test Results and Generating Reports
To transmit test results from the Renderer context back to the Main Process without updating preloads or using third-party sockets, we can listen for `console-message` in the main process:

```javascript
// Renderer Test Suite (tests/suite.js)
const results = { passed: [], failed: [] };
// ... run tests ...
console.log('TEST_RESULTS:' + JSON.stringify(results));
```

```javascript
// Main Process (src/main.js)
mainWindow.webContents.on('console-message', (event, level, message) => {
  if (message.startsWith('TEST_RESULTS:')) {
    const results = JSON.parse(message.substring('TEST_RESULTS:'.length));
    
    // Write output to a JSON report file
    fs.writeFileSync(
      path.join(__dirname, '../tests/results.json'),
      JSON.stringify(results, null, 2)
    );
    
    // Terminate Electron process with exit code depending on test results
    const exitCode = results.failed.length === 0 ? 0 : 1;
    app.exit(exitCode);
  }
});
```

This pipeline provides a completely isolated, highly reproducible, offline E2E test suite.
