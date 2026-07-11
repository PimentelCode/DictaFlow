# DictaFlow M2 Bug Investigation & Analysis Report

This report documents the root cause analysis, exact locations, and proposed solutions for the 8 bugs identified in the DictaFlow codebase for Milestone M2.

---

## Summary of Core Findings
1. **Capsule Hover Conflict**: Visually expands instantly due to CSS `:hover` rules, bypassing JS timers, which creates a mismatch with Electron's ignore-mouse-events state.
2. **Duplicate Shortcuts**: Both `Super+Control+Space` and `Control+Super+Space` represent the identical physical key combination. Registering them separately is redundant and causes Electron warnings.
3. **Duplicated Prompts**: `SYSTEM_PROMPTS` is defined in both files, but the React UI never uses it. The prompt text in the React component is more descriptive.
4. **Dead UI Files**: `FloatingBar.jsx` and `Settings.jsx` are leftover modules from a previous multi-window design and are not imported anywhere.
5. **Audio Stream Leak**: Active MediaStream tracks are only closed when recording stops normally; if the window is closed during recording, the mic stream leaks.
6. **Unnecessary Disk I/O**: The application creates a temporary WebM file on disk for API calls, but all providers can process the base64 string or in-memory buffers directly.
7. **Blocking Dialogs**: `alert()` and `confirm()` block the single-threaded JS runtime, halting timers and desyncing hover/interaction states.
8. **Dead Preload APIs**: `openSettings` and `closeSettings` send IPC messages that are never listened to in `main.js`.

---

## Detailed Bug Analysis

### 1. Capsule Hover/Collapse Mismatch
- **Root Cause**: 
  - There is a conflict between React-managed stateful timers (which enforce a 1500ms delay before expanding and a 400ms delay before collapsing) and CSS rules using the `:hover` pseudo-class.
  - The CSS rules `.capsule-container:hover` and `.capsule-container:not(:hover):not(.active-status)` apply layout changes immediately. This results in the capsule expanding visually the moment the mouse enters, bypassing the 1500ms delay.
  - Furthermore, Electron's ignore-mouse-events state is toggled programmatically via `window.api.setIgnoreMouseEvents`. Since JS ignores events for the first 1500ms, the capsule is visually expanded but non-interactive. When the mouse leaves, the CSS collapses the capsule instantly, but the window remains interactive for another 400ms, blocking user interactions with applications behind the capsule.
- **Affected Files & Lines**:
  - `src/components/DictaApp.jsx`: Lines 250-282 (`handleMouseEnter` and `handleMouseLeave`), Lines 337-339 (`isBarExpanded` logic).
  - `src/index.css`: Lines 59-66 (`.capsule-container:hover`), Lines 194-203 (`.capsule-container:not(:hover):not(.active-status)` selectors).
- **Proposed Solution (JS-Only Control)**:
  - Remove all `:hover` pseudo-class selectors for the capsule container from `src/index.css`.
  - In `src/index.css`, replace `.capsule-container:hover, .capsule-container.active-status` with `.capsule-container.active-status`.
  - Replace `.capsule-container:not(:hover):not(.active-status)` with `.capsule-container:not(.active-status)`.
  - Update `DictaApp.jsx` to ensure `isBarExpanded` controls all visual expansions.

---

### 2. Duplicate Global Shortcut in main.js
- **Root Cause**:
  - `globalShortcut.register` is called twice with the same key modifiers: `Super+Control+Space` and `Control+Super+Space`.
  - Electron normalizes modifier orders internally. Registering both separately is redundant and causes a console warning or registration failure for the second shortcut.
- **Affected Files & Lines**:
  - `src/main.js`: Lines 91-97.
- **Proposed Solution**:
  - Delete one of the duplicate registrations (e.g., delete lines 91-93) and retain only one registration:
    ```javascript
    globalShortcut.register('Control+Super+Space', () => {
      if (mainWindow) mainWindow.webContents.send('toggle-record');
    });
    ```

---

### 3. Duplicate and Mismatched SYSTEM_PROMPTS
- **Root Cause**:
  - `SYSTEM_PROMPTS` is defined in both `src/components/DictaApp.jsx` and `src/main.js`.
  - The transcription and LLM processing calls occur exclusively in the main process (`main.js`). The React UI (`DictaApp.jsx`) does not use the `SYSTEM_PROMPTS` variable anywhere, making the declaration in the renderer process dead code.
  - The prompts for `programming` and `prompt` modes differ. The version in `DictaApp.jsx` is more specific (e.g., requesting a structured Markdown output with specific headers for programming demand specifications).
- **Affected Files & Lines**:
  - `src/components/DictaApp.jsx`: Lines 4-19 (Unused definition).
  - `src/main.js`: Lines 24-30 (Active but simpler prompt texts).
- **Proposed Solution**:
  - Delete the entire `SYSTEM_PROMPTS` declaration (lines 4-19) from `src/components/DictaApp.jsx`.
  - Update `SYSTEM_PROMPTS` in `src/main.js` to use the more comprehensive and structured prompt texts from `DictaApp.jsx`.

---

### 4. Dead UI Files: FloatingBar.jsx and Settings.jsx
- **Root Cause**:
  - These two files were part of an older, multi-window layout where the floating toolbar and settings panel were separate windows.
  - The application now uses `DictaApp.jsx` which contains both the capsule and settings drawer inside a single, unified Electron window. Neither `FloatingBar.jsx` nor `Settings.jsx` is imported or rendered anywhere in the active code.
- **Affected Files & Lines**:
  - `src/components/FloatingBar.jsx` (entire file, 262 lines).
  - `src/components/Settings.jsx` (entire file, 230 lines).
- **Proposed Solution**:
  - Delete `src/components/FloatingBar.jsx` and `src/components/Settings.jsx` from the workspace directory.

---

### 5. Audio Resource Leak (MediaStream Tracks)
- **Root Cause**:
  - The audio stream is requested using `navigator.mediaDevices.getUserMedia` inside the local scope of `startRecording`.
  - Under normal conditions, the stream tracks are stopped inside `mediaRecorder.onstop` using `stream.getTracks().forEach(track => track.stop())`.
  - If the user closes the app, reloads, or unmounts the component during active recording, the `onstop` handler is never fired. Because the `stream` object is local, it cannot be cleaned up externally, leaving the microphone channel active.
- **Affected Files & Lines**:
  - `src/components/DictaApp.jsx`: Lines 129-157.
- **Proposed Solution**:
  - Add a React Ref to store the active stream:
    ```javascript
    const activeStreamRef = useRef(null);
    ```
  - In `startRecording`, assign the stream to the ref:
    ```javascript
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    activeStreamRef.current = stream;
    ```
  - Implement a `useEffect` hook to clean up resources during unmount or on window `beforeunload`:
    ```javascript
    useEffect(() => {
      const releaseResources = () => {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
        if (activeStreamRef.current) {
          activeStreamRef.current.getTracks().forEach(track => track.stop());
          activeStreamRef.current = null;
        }
      };

      window.addEventListener('beforeunload', releaseResources);
      return () => {
        window.removeEventListener('beforeunload', releaseResources);
        releaseResources();
      };
    }, []);
    ```

---

### 6. Unnecessary Temp File Write
- **Root Cause**:
  - The code in the main process always writes the base64-encoded audio chunk into a temporary WebM file on disk: `dictaflow_input_[timestamp].webm`.
  - Gemini accepts the base64 data directly inside the API request body.
  - OpenAI Whisper accepts a file `Blob` constructed from the in-memory `Buffer`.
  - Groq Whisper reads the file back from disk using `fs.readFileSync(tempAudioPath)` to build the Blob. This could be done directly using the in-memory `buffer` variable, which contains the exact same data.
  - Writing files to disk is slow, causes unnecessary wear, and leaves orphaned files in the temp directory if the application crashes or exits unexpectedly.
- **Affected Files & Lines**:
  - `src/main.js`: Lines 179-180 (creation), 198 (Gemini cleanup), 230 and 253 (OpenAI cleanup), 268 (Groq read), 283 and 306 (Groq cleanup), 318 (fallback cleanup).
- **Proposed Solution**:
  - Remove the temporary file creation lines (lines 179-180) from `src/main.js`.
  - Update the Groq handler (line 268) to construct the `Blob` from the `buffer` in memory:
    ```javascript
    const fileBlob = new Blob([buffer], { type: audioType || 'audio/webm' });
    ```
  - Remove all `fs.unlinkSync(tempAudioPath)` calls.

---

### 7. Blocking Dialogs: alert() and window.confirm()
- **Root Cause**:
  - `alert()` and `confirm()` are synchronous, blocking dialogs. They stop the JavaScript execution thread in the browser process.
  - While they are open, all timers, hover callbacks, and IPC calls are paused.
  - Additionally, they look like standard, un-themed browser dialogs, which break the design language of the dark mode desktop app.
- **Affected Files & Lines**:
  - `src/components/DictaApp.jsx`: Line 242 (in `handleError`), Line 330 (in `clearHistory`).
- **Proposed Solution**:
  - Replace `alert` in `handleError` with the application's existing `triggerToast` method, or render an error message state directly inside the status bar/drawer.
  - Replace `window.confirm` in `clearHistory` with a React-controlled confirmation overlay or toggle state inside the history tab (e.g. replacing the button with "Confirmar Limpeza" / "Cancelar" inline buttons once clicked).

---

### 8. Dead Preload APIs: openSettings and closeSettings
- **Root Cause**:
  - `openSettings` and `closeSettings` are exposed through the `contextBridge` in the preload script.
  - They send IPC signals `open-settings` and `close-settings` to the main process.
  - The main process (`main.js`) has no IPC listeners set up for these messages. These APIs were used in the old multi-window layout and are now obsolete.
- **Affected Files & Lines**:
  - `src/preload.js`: Lines 9-10.
- **Proposed Solution**:
  - Safely delete lines 9-10 from `src/preload.js` to keep the preload API clean.
