# Handoff Report - explorer_m2_3

## 1. Observation
We observed the following in the codebase:
- **Bug 1 (Capsule Hover/Collapse):**
  - File `src/components/DictaApp.jsx` implements delay timers:
    - Line 262: `expandTimerRef.current = setTimeout(() => { setIsExpanded(true); }, 1500);`
    - Line 276: `collapseTimerRef.current = setTimeout(() => { setIsExpanded(false); ... }, 400);`
  - File `src/index.css` overrides this via:
    - Line 59–60: `.capsule-container:hover, .capsule-container.active-status { width: 360px; ... }`
    - Line 194–196: `.capsule-container:not(:hover):not(.active-status) .status-text, ... { width: 0; opacity: 0; ... }`
- **Bug 2 (Duplicate Shortcut):**
  - File `src/main.js` registers modifiers separately:
    - Line 91: `globalShortcut.register('Super+Control+Space', ...)`
    - Line 95: `globalShortcut.register('Control+Super+Space', ...)`
- **Bug 3 (Duplicate SYSTEM_PROMPTS):**
  - File `src/components/DictaApp.jsx` line 4–19 defines `SYSTEM_PROMPTS` locally with a structured markdown prompt format for `programming`.
  - File `src/main.js` line 24–30 defines `SYSTEM_PROMPTS` locally with a different text-only format for `programming`.
  - File `src/main.js` line 176 reads: `const promptText = SYSTEM_PROMPTS[mode] || SYSTEM_PROMPTS.general;` inside the IPC listener. No reference to the React `SYSTEM_PROMPTS` exists.
- **Bug 4 (Dead Files):**
  - `src/components/FloatingBar.jsx` and `src/components/Settings.jsx` exist but are not referenced in `src/renderer.jsx` or any active file.
- **Bug 5 (Audio Leak):**
  - File `src/components/DictaApp.jsx` requests a microphone stream:
    - Line 132: `const stream = await navigator.mediaDevices.getUserMedia({ audio: true });`
    - Line 145: `stream.getTracks().forEach(track => track.stop());` (only in `onstop` callback).
- **Bug 6 (Temp File Creation):**
  - File `src/main.js` writes a file at the start of any request:
    - Line 179: `const tempAudioPath = path.join(app.getPath('temp'), \`dictaflow_input_\${Date.now()}.webm\`);`
    - Line 180: `fs.writeFileSync(tempAudioPath, buffer);`
    - Lines 198, 230, 253, 283, 306, 318: calls `fs.unlinkSync(tempAudioPath)`.
    - Line 191 (Gemini): Uses `base64Audio` in memory.
    - Line 215 (OpenAI): Uses `new Blob([buffer], ...)` in memory.
    - Line 268 (Groq): Uses `new Blob([fs.readFileSync(tempAudioPath)], ...)` from file.
- **Bug 7 (Blocking Calls):**
  - File `src/components/DictaApp.jsx`:
    - Line 242: `alert(\`Erro no Ditado:\\n\${msg}\`);`
    - Line 330: `if (window.confirm('Deseja limpar o histórico?'))`
- **Bug 8 (Dead Preload APIs):**
  - File `src/preload.js` exposes:
    - Line 9: `openSettings: () => ipcRenderer.send('open-settings')`
    - Line 10: `closeSettings: () => ipcRenderer.send('close-settings')`
  - File `src/main.js` contains no `open-settings` or `close-settings` IPC handlers.

## 2. Logic Chain
- **Bug 1:** Since the CSS `.capsule-container:hover` selector applies visual layout changes (width, child element visibilities) immediately when the mouse enters, the 1.5s delay in `handleMouseEnter` inside `DictaApp.jsx` is rendered ineffective. Similarly, when the mouse leaves, the absence of `:hover` state instantly collapses the container if `isExpanded` is still false, creating a UI mismatch.
- **Bug 2:** Electron registers modifier combos as order-insensitive (e.g. `Control` + `Super` is logically identical to `Super` + `Control`). Hence, registering them as separate combinations results in a redundant registration error/warning.
- **Bug 3:** Because transcription processing occurs in the main process (`main.js`), any definitions of `SYSTEM_PROMPTS` in the renderer process (`DictaApp.jsx`) are unreachable and unused, making them duplicate dead code.
- **Bug 4:** Since `src/renderer.jsx` renders `<DictaApp />` directly and there are no imports or references to `FloatingBar` or `Settings` in the workspace, these files are completely dead code.
- **Bug 5:** Since stream track cleanup is only inside the `onstop` callback, which fires when recording is manually toggled off, closing the application window during active recording bypasses this cleanup, resulting in audio resource leaks.
- **Bug 6:** Since Gemini uses the base64 string, OpenAI uses the memory buffer blob, and Groq reads the written file to create a blob (which could have been constructed directly from the memory buffer as done for OpenAI), the creation of a temporary disk file `dictaflow_input_*.webm` is unnecessary.
- **Bug 7:** Native `alert()` and `confirm()` block the JavaScript execution thread in the browser renderer, freezing the UI and pausing timers like the one that resets status to "Idle" after 4000ms.
- **Bug 8:** Preload APIs send `open-settings` and `close-settings` messages to the main process. Since the main process does not listen to these channels, the preload APIs are dead endpoints.

## 3. Caveats
- No caveats. We analyzed 100% of the relevant code lines and compared definitions and files in full.

## 4. Conclusion
1. Unify capsule hover control to JS-only by removing the `:hover` rules from `src/index.css` and relying strictly on the `.active-status` class toggled by React.
2. Remove the duplicate shortcut registration in `src/main.js`.
3. Consolidate `SYSTEM_PROMPTS` in `src/main.js` and delete the duplicate version in `src/components/DictaApp.jsx`.
4. Delete `FloatingBar.jsx` and `Settings.jsx`.
5. Release audio resources on window exit by storing the stream in a React Ref and stopping tracks on `beforeunload`.
6. Eliminate temp audio file creation in `main.js` and have Groq use the in-memory buffer blob.
7. Replace blocking dialogs (`alert()`, `confirm()`) with non-blocking custom UI modals/toasts.
8. Delete `openSettings` and `closeSettings` from `src/preload.js`.

## 5. Verification Method
- **Static Analysis Verification:** Check file paths and line numbers referenced in the observations section.
- **Build Check:** Run `npm run build` in the project root folder (`d:\PROJETOS\FREELANCE\PROJETOS_PROPRIOS\saas\VozAI-DictaFlow`) to verify that the project is syntactically sound and builds correctly before and after proposed updates.
