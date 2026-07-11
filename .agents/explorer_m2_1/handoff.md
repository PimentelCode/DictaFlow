# Handoff Report — M2 Bug Investigation

This report presents a structured analysis of the 8 bugs identified in the DictaFlow codebase for Milestone M2.

---

## 1. Observation

Direct observations made in the codebase (`d:\PROJETOS\FREELANCE\PROJETOS_PROPRIOS\saas\VozAI-DictaFlow\`):

### Issue 1: Capsule hover/collapse
*   **File**: `src/components/DictaApp.jsx`
    *   Line 250-265:
        ```javascript
        const handleMouseEnter = () => {
          if (collapseTimerRef.current) {
            clearTimeout(collapseTimerRef.current);
            collapseTimerRef.current = null;
          }
          
          // Enable mouse events/clicks instantly when mouse moves over the window
          if (window.api && window.api.setIgnoreMouseEvents) {
            window.api.setIgnoreMouseEvents(false);
          }

          // Set delay of 1.5 seconds (1500ms) before expanding the capsule visually
          expandTimerRef.current = setTimeout(() => {
            setIsExpanded(true);
          }, 1500);
        };
        ```
    *   Line 267-282:
        ```javascript
        const handleMouseLeave = () => {
          if (expandTimerRef.current) {
            clearTimeout(expandTimerRef.current);
            expandTimerRef.current = null;
          }

          // If recording, processing, or dashboard is open, do not collapse or ignore mouse events
          if (status !== 'Idle' || showDashboard) return;

          collapseTimerRef.current = setTimeout(() => {
            setIsExpanded(false);
            if (window.api && window.api.setIgnoreMouseEvents) {
              window.api.setIgnoreMouseEvents(true, { forward: true });
            }
          }, 400);
        };
        ```
*   **File**: `src/index.css`
    *   Line 59-66:
        ```css
        .capsule-container:hover,
        .capsule-container.active-status {
          width: 360px;
          padding: 0 16px;
          background: var(--bg-glass-hover);
          border-color: rgba(255, 255, 255, 0.12);
          box-shadow: 0 10px 40px 0 rgba(139, 92, 246, 0.15);
        }
        ```
    *   Line 194-203:
        ```css
        .capsule-container:not(:hover):not(.active-status) .status-text,
        .capsule-container:not(:hover):not(.active-status) .mode-selector,
        .capsule-container:not(:hover):not(.active-status) .settings-btn {
          opacity: 0;
          pointer-events: none;
          width: 0;
          margin: 0;
          padding: 0;
          border: none;
        }
        ```

### Issue 2: Duplicate global shortcut in main.js
*   **File**: `src/main.js`
    *   Line 91-97:
        ```javascript
        globalShortcut.register('Super+Control+Space', () => {
          if (mainWindow) mainWindow.webContents.send('toggle-record');
        });

        globalShortcut.register('Control+Super+Space', () => {
          if (mainWindow) mainWindow.webContents.send('toggle-record');
        });
        ```

### Issue 3: SYSTEM_PROMPTS duplication and mismatch
*   **File**: `src/components/DictaApp.jsx`
    *   Line 4-19: `const SYSTEM_PROMPTS = { ... }` is defined, but grep search shows it is never used in the file.
*   **File**: `src/main.js`
    *   Line 24-30: `const SYSTEM_PROMPTS = { ... }` is defined and active inside the `call-ai-api` IPC handler.
    *   Line 28 vs `DictaApp.jsx` Line 8-17: The `programming` prompt in `main.js` is simpler, whereas `DictaApp.jsx` defines a highly structured specification format in Markdown.
    *   Line 29 vs `DictaApp.jsx` Line 18: The `prompt` prompt in `main.js` is also different in phrasing.

### Issue 4: Dead files: FloatingBar.jsx and Settings.jsx
*   **Files**: `src/components/FloatingBar.jsx` and `src/components/Settings.jsx`.
*   Grep searches show no imports/references to either file in `src/renderer.jsx`, `src/components/DictaApp.jsx`, or any active application modules.

### Issue 5: Audio resource leak
*   **File**: `src/components/DictaApp.jsx`
    *   Line 132: `const stream = await navigator.mediaDevices.getUserMedia({ audio: true });`
    *   Line 145 (inside `mediaRecorder.onstop`): `stream.getTracks().forEach(track => track.stop());`
    *   There is no component cleanup hook (`useEffect` unmount) or window event handler (`beforeunload`) to stop recording or close the media stream tracks if the app window is closed or reloaded.

### Issue 6: Unnecessary temp files
*   **File**: `src/main.js`
    *   Line 179-180:
        ```javascript
        const tempAudioPath = path.join(app.getPath('temp'), `dictaflow_input_${Date.now()}.webm`);
        fs.writeFileSync(tempAudioPath, buffer);
        ```
    *   Line 191 (Gemini request): Uses the base64-encoded audio directly.
    *   Line 215 (OpenAI Whisper request): Uses a memory-based `fileBlob` made from `buffer` directly.
    *   Line 268 (Groq request): Reads the written file from disk `fs.readFileSync(tempAudioPath)` back into memory.

### Issue 7: alert() and window.confirm() are blocking
*   **File**: `src/components/DictaApp.jsx`
    *   Line 242: `alert(`Erro no Ditado:\n${msg}`);`
    *   Line 330: `if (window.confirm('Deseja limpar o histórico?')) {`

### Issue 8: Dead preload APIs: openSettings and closeSettings
*   **File**: `src/preload.js`
    *   Line 9-10:
        ```javascript
        openSettings: () => ipcRenderer.send('open-settings'),
        closeSettings: () => ipcRenderer.send('close-settings'),
        ```
    *   Grep search for `open-settings` and `close-settings` in `src/main.js` returned zero results.

---

## 2. Logic Chain

1. **Issue 1 (Capsule Hover Mismatch)**:
    *   *Observation*: JS hover handlers define delays (1.5s for expand, 400ms for collapse) before setting React's `isBarExpanded` state.
    *   *Observation*: CSS defines immediate styles on `.capsule-container:hover`.
    *   *Reasoning*: Because CSS `:hover` rule triggers immediately on pointer entry, the UI visually expands instantly. This completely overrides and bypasses the 1500ms delay defined in React.
    *   *Reasoning*: Additionally, Electron's window click-through state is toggled programmatically on the 1.5s delay. This results in the window being visually expanded but click-through (non-interactive) for the first 1.5s of entry, and visually collapsed but solid (blocking click-through) for the 400ms delay upon leaving.
    *   *Conclusion*: Consolidating all expand/collapse styles to depend only on the React-set `.active-status` class (and removing all CSS `:hover` states on `.capsule-container`) fixes the layout/logic desync.

2. **Issue 2 (Duplicate Shortcuts)**:
    *   *Observation*: Both modifier combinations `Super+Control+Space` and `Control+Super+Space` map to the same physical keys.
    *   *Reasoning*: Electron normalizes global keyboard combinations internally.
    *   *Conclusion*: Registering the exact same combination twice under two string variations is redundant, wastes cycles, and prints warnings. One must be removed.

3. **Issue 3 (SYSTEM_PROMPTS Duplication)**:
    *   *Observation*: `SYSTEM_PROMPTS` is defined in both the main process and the renderer.
    *   *Observation*: The renderer (`DictaApp.jsx`) never reads `SYSTEM_PROMPTS`.
    *   *Observation*: The API request (where prompts are actually sent) occurs entirely within the main process (`main.js`).
    *   *Conclusion*: The copy in `DictaApp.jsx` is dead code. However, its contents for `programming` and `prompt` are more descriptive and structured than the ones in `main.js`. We should merge these comprehensive prompts into `main.js` and delete the definition in `DictaApp.jsx`.

4. **Issue 4 (Dead UI Files)**:
    *   *Observation*: `FloatingBar.jsx` and `Settings.jsx` are not imported or referenced by any active component.
    *   *Conclusion*: They are leftovers from the legacy multi-window system and can be safely deleted.

5. **Issue 5 (Audio Resource Leak)**:
    *   *Observation*: getUserMedia streams are started inside `startRecording`'s local scope.
    *   *Observation*: Tracks are only stopped in `mediaRecorder.onstop`.
    *   *Reasoning*: If the app is closed, reloaded, or the component is unmounted while `status === 'Recording'`, `mediaRecorder.onstop` is never called, leaving the microphone hardware stream open/active.
    *   *Conclusion*: Storing the stream in a React ref and implementing a `beforeunload` window handler + a React cleanup function resolves the leak.

6. **Issue 6 (Unnecessary Temp Files)**:
    *   *Observation*: A WebM file is always written to disk using `fs.writeFileSync(tempAudioPath, buffer)`.
    *   *Observation*: Gemini does not read `tempAudioPath`. OpenAI does not read `tempAudioPath`. Groq reads it back into memory with `fs.readFileSync(tempAudioPath)`.
    *   *Reasoning*: Groq can construct its Blob using the memory `buffer` directly, identical to how OpenAI does.
    *   *Conclusion*: There is no need for disk I/O in any API provider. We can bypass file creation and write/read calls completely.

7. **Issue 7 (Blocking Dialogs)**:
    *   *Observation*: `alert()` and `window.confirm()` run synchronously on the browser thread.
    *   *Reasoning*: Chromium blocks all event execution (including JS intervals, timeouts, and Electron window focus listeners) while modal dialogs are open, which disrupts the responsive floating layout.
    *   *Conclusion*: These must be replaced with non-blocking React-based solutions (like the toast module already present).

8. **Issue 8 (Dead Preload APIs)**:
    *   *Observation*: `openSettings` and `closeSettings` are exposed to the window context but are never listened to in `main.js`.
    *   *Conclusion*: Since the settings panel is now an integrated React drawer, these preload APIs are obsolete and can be deleted.

---

## 3. Caveats

*   **Platform Behavior**: Audio device locks and ignore-mouse-events details may vary slightly on macOS vs. Windows. However, explicitly calling `.stop()` on MediaStream tracks is standard web behavior and ensures safety across all platforms.
*   **VScript/Paste Behavior**: The paste logic on line 73-74 of `main.js` writes a temporary VBScript file (`dictaflow_paste.vbs`). This script is kept in place to handle pasting on Windows systems and is not part of the audio WebM temporary file cleanup.

---

## 4. Conclusion

All 8 issues have been analyzed, and their root causes have been traced to specific files and line numbers. Implementing the proposed fixes in the implementer agent phase will:
1. Simplify visual states and prevent layout-focus desyncs.
2. Clean up dead files and dead preload APIs.
3. Optimize API calls by using memory buffers instead of writing to disk.
4. Prevent audio device locks during abrupt app closure.
5. Standardize user prompts and prevent blocking UI hangs.

---

## 5. Verification Method

To verify these issues independently:
1.  **Vite Build**: Execute `npm run build` in the root workspace directory. Ensure it succeeds.
2.  **Layout/CSS Inspections**: Check `src/index.css` to confirm that all instances of `.capsule-container:hover` are deleted.
3.  **File Existence**: Verify that `src/components/FloatingBar.jsx` and `src/components/Settings.jsx` are absent.
4.  **Process Inspection**: Run the app using `npm run start`. Inspect the console log for any duplicate shortcut registration errors or warnings.
5.  **Temp Dir Monitoring**: Monitor the temporary files folder (e.g. `%TEMP%` on Windows) during recording to ensure that no `dictaflow_input_*.webm` files are created.
