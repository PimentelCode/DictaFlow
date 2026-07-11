# DictaFlow Milestone M2 Bug Investigation & Analysis Report

This report documents the root causes, exact code locations, and proposed resolutions for the 8 bugs identified in the DictaFlow codebase for Milestone M2.

---

## 1. Capsule Hover/Collapse: JS Timers vs CSS `:hover` Conflict

### Observation & Root Cause
There is a conflict between the JavaScript-controlled delay timers and the CSS `:hover` rules on the floating capsule.
- **JavaScript Control:** In `src/components/DictaApp.jsx` (lines 250–282), `handleMouseEnter` and `handleMouseLeave` implement safety delays before visually expanding (`1500ms` delay) or collapsing (`400ms` delay) the capsule. This is designed to prevent accidental hover expansion.
- **CSS Control:** In `src/index.css` (lines 59–66), the container immediately expands to `360px` when hovered because of:
  ```css
  .capsule-container:hover,
  .capsule-container.active-status {
    width: 360px;
    ...
  }
  ```
  Additionally, child elements like `.status-text`, `.mode-selector`, and `.settings-btn` are instantly collapsed when the container is not hovered and not in `active-status`:
  ```css
  .capsule-container:not(:hover):not(.active-status) .status-text, ... {
    width: 0;
    opacity: 0;
    ...
  }
  ```
- **The Conflict:** When the user hovers, the CSS `:hover` rule triggers immediately, causing the capsule to expand visually to `360px` and show the child elements instantly. The JS delay of `1500ms` is completely bypassed. If the mouse leaves before `1500ms`, the CSS immediately collapses the container (since `isExpanded` is still false, meaning `active-status` is not applied), creating a jarring jitter.

### Exact Locations
- **`src/components/DictaApp.jsx`:**
  - Lines 250–265: `handleMouseEnter` setting `isExpanded` after 1500ms.
  - Lines 267–282: `handleMouseLeave` setting `isExpanded` to false after 400ms.
  - Lines 344–345: `onMouseEnter` and `onMouseLeave` event handlers on the root `.main-layout` div.
- **`src/index.css`:**
  - Lines 59–60: `.capsule-container:hover, .capsule-container.active-status` selectors.
  - Lines 194–196: `.capsule-container:not(:hover):not(.active-status)` selectors.

### Proposed Solution: JS-Only Control
Unify the control of the capsule expansion to JS-only by removing CSS `:hover` selectors:
1. In `src/index.css`, change line 59–60 to only use the active class:
   ```css
   .capsule-container.active-status {
   ```
2. Change line 194–196 to:
   ```css
   .capsule-container:not(.active-status) .status-text,
   .capsule-container:not(.active-status) .mode-selector,
   .capsule-container:not(.active-status) .settings-btn {
   ```
This ensures the capsule only expands after the `1500ms` JS timer completes and sets `isExpanded` to true (which triggers the `active-status` class), and remains open for `400ms` after mouse exit.

---

## 2. Duplicate Global Shortcut in `main.js`

### Observation & Root Cause
In `src/main.js`, the main process registers two identical global keyboard shortcuts (differing only in modifier order, which Electron resolves to the same logical combination):
```js
globalShortcut.register('Super+Control+Space', ...)
globalShortcut.register('Control+Super+Space', ...)
```
In Electron, modifier order in shortcut strings does not distinguish separate combinations. The registration of `Control+Super+Space` is redundant and can cause errors or console warnings due to attempting to double-register the same keybinding.

### Exact Locations
- **`src/main.js`:**
  - Lines 91–97:
    ```js
    globalShortcut.register('Super+Control+Space', () => {
      if (mainWindow) mainWindow.webContents.send('toggle-record');
    });

    globalShortcut.register('Control+Super+Space', () => {
      if (mainWindow) mainWindow.webContents.send('toggle-record');
    });
    ```

### Proposed Solution
Consolidate to a single shortcut registration. Keep either `Control+Super+Space` or `Super+Control+Space` (along with `Control+Alt+D` on lines 99–101) and delete the duplicate one.

---

## 3. Duplicated `SYSTEM_PROMPTS` Between `main.js` and `DictaApp.jsx`

### Observation & Root Cause
There are two different definitions of the `SYSTEM_PROMPTS` configuration dictionary:
1. In `src/components/DictaApp.jsx` (lines 4–19).
2. In `src/main.js` (lines 24–30).

The text values for `programming` and `prompt` modes differ significantly:
- **`DictaApp.jsx` `programming` prompt:** Instructs the AI to act as a senior software analyst and return a structured markdown template (`# [Título]`, `## Problema`, `## Objetivo`, etc.).
- **`main.js` `programming` prompt:** Instructs the AI to act as a communication specialist and rephrase audio to a clear, professional technical instruction (line-by-line).
- **Unused Code:** Because the actual AI completion call occurs in the main process (`ipcMain.handle('call-ai-api', ...)`), only the prompts in `src/main.js` are used during transcription. The prompts in `DictaApp.jsx` are dead code, meaning any intended adjustments in `DictaApp.jsx` are completely ignored.

### Exact Locations
- **`src/components/DictaApp.jsx`:** Lines 4–19 (defined but never referenced in the React components).
- **`src/main.js`:** Lines 24–30 (referenced in the `call-ai-api` handler at line 176).

### Proposed Solution
1. Remove `SYSTEM_PROMPTS` definition from `src/components/DictaApp.jsx` entirely to eliminate dead code.
2. In `src/main.js`, adopt the richer/correct prompt structures (such as the structured Markdown format for `programming` or the refined text for `prompt` from `DictaApp.jsx` if that is the product team's desired behavior).

---

## 4. Dead Files: `FloatingBar.jsx` and `Settings.jsx`

### Observation & Root Cause
- `src/components/FloatingBar.jsx` and `src/components/Settings.jsx` exist in the codebase but are never imported or rendered.
- The entry point `src/renderer.jsx` renders `<DictaApp />` directly (lines 11).
- `DictaApp` manages the settings panel visual state locally via the `showDashboard` drawer state (lines 402–508) and does not import either of these components.

### Exact Locations
- **`src/components/FloatingBar.jsx`:** Unused file.
- **`src/components/Settings.jsx`:** Unused file.

### Proposed Solution
Both files can be safely deleted from the codebase.

---

## 5. Audio Resource Leak on App Close During Recording

### Observation & Root Cause
When recording starts in `startRecording` (lines 129–157), a media stream is requested:
```js
const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
```
This stream tracks are only released when recording stops normally:
```js
mediaRecorder.onstop = async () => {
  ...
  stream.getTracks().forEach(track => track.stop());
  ...
}
```
If the user closes the app (e.g. via Alt+F4 or window close) while recording is active, the `onstop` callback might not complete, or the renderer process might be terminated abruptly without stopping the microphone tracks. On macOS, since closing all windows does not quit the application by default (lines 121–125 in `main.js`), the main process remains alive and the microphone stream can leak, keeping the OS recording indicator active.

### Exact Locations
- **`src/components/DictaApp.jsx`:**
  - Lines 132–147: Local stream variable in `startRecording` block.
  - Lines 159–163: `stopRecording` function (does not handle stream tracks).

### Proposed Solution
1. Store the active stream in a React Ref (e.g., `mediaStreamRef.current = stream;`) inside `startRecording`.
2. Add a `beforeunload` window event listener in a `useEffect` inside `DictaApp.jsx` to stop all active stream tracks:
   ```js
   useEffect(() => {
     const handleCleanup = () => {
       if (mediaStreamRef.current) {
         mediaStreamRef.current.getTracks().forEach(track => track.stop());
       }
       if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
         mediaRecorderRef.current.stop();
       }
     };
     window.addEventListener('beforeunload', handleCleanup);
     return () => {
       window.removeEventListener('beforeunload', handleCleanup);
       handleCleanup();
     };
   }, []);
   ```

---

## 6. Unnecessary Temp File `dictaflow_input_*.webm` Creation in `main.js`

### Observation & Root Cause
In `src/main.js` (lines 179–180), a temp file is created for every audio transcription request:
```js
const tempAudioPath = path.join(app.getPath('temp'), `dictaflow_input_${Date.now()}.webm`);
fs.writeFileSync(tempAudioPath, buffer);
```
This file is unnecessary:
- **Gemini:** The API payload is constructed using `base64Audio` in memory (line 191). The temp file is written and then immediately unlinked at line 198 without being read.
- **OpenAI:** The Whisper API body uses a `Blob` created from the in-memory `buffer` (line 215). The temp file is written and then unlinked at lines 230 and 253 without being read.
- **Groq:** Groq does read the file via `fs.readFileSync(tempAudioPath)` at line 268, but this is redundant because the in-memory `buffer` already contains the exact same data.

This results in useless disk I/O for all providers and leads to orphaned files in the OS temp directory if the application crashed or if `fs.unlinkSync` calls fail.

### Exact Locations
- **`src/main.js`:**
  - Line 179–180: Writing the temp file.
  - Lines 198, 230, 253, 283, 306, 318: Repeated `fs.unlinkSync(tempAudioPath)` cleanup handlers.

### Proposed Solution
1. Remove all file-writing and unlinking logic from `src/main.js` (lines 179–180 and all `unlinkSync` calls).
2. For Groq, read directly from the memory buffer instead of the file (similar to OpenAI):
   ```js
   const fileBlob = new Blob([buffer], { type: audioType || 'audio/webm' });
   ```

---

## 7. Blocking `alert()` and `confirm()` Dialogs in `DictaApp.jsx`

### Observation & Root Cause
- **`alert()` in `handleError`:** Blocking UI thread. When an error pops up, `alert()` pauses JavaScript execution. This blocks state transition timers (e.g., the `4000ms` timeout to reset the status text to "Pronto" at line 243).
- **`confirm()` in `clearHistory`:** Blocks execution until the user accepts/declines, pausing all other events and renderer interactions.
These synchronous APIs freeze the renderer, causing potential issues with Electron click-through / window event loops and providing a sub-optimal native user experience.

### Exact Locations
- **`src/components/DictaApp.jsx`:**
  - Line 242: `alert(\`Erro no Ditado:\\n\${msg}\`);`
  - Line 330: `if (window.confirm('Deseja limpar o histórico?')) {`

### Proposed Solution
1. Replace the blocking `alert()` in `handleError` with a non-blocking visual feedback mechanism (such as the existing custom `toast` message via `triggerToast(msg)` or a modal overlay).
2. Replace `window.confirm` with a custom React modal dialog, an inline confirmation button state (e.g., clicking "Limpar" changes button to "Confirmar?"), or use Electron's asynchronous dialog API via IPC.

---

## 8. Dead Preload APIs: `openSettings` and `closeSettings`

### Observation & Root Cause
In `src/preload.js`, two API calls are exposed to the renderer window:
- `openSettings: () => ipcRenderer.send('open-settings')`
- `closeSettings: () => ipcRenderer.send('close-settings')`

However, `src/main.js` does not implement any IPC handlers for `open-settings` or `close-settings`.
These were remnants from an older window architecture where settings were opened in a separate window (as referenced in the dead `Settings.jsx` file). In the consolidated single-window layout (`DictaApp.jsx`), settings are rendered inline in the dashboard drawer, making these IPC definitions completely dead.

### Exact Locations
- **`src/preload.js`:** Lines 9–10.

### Proposed Solution
Remove `openSettings` and `closeSettings` from `src/preload.js` to clean up the IPC contract interface.
