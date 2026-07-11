# Milestone M2 Codebase Bug Analysis Report

This report presents the findings from a read-only investigation of the DictaFlow codebase. It covers the root causes, file locations, line numbers, and proposed resolutions for 8 identified issues.

---

## Summary of Findings

| ID | Issue | Location | Root Cause | Proposed Solution |
|---|---|---|---|---|
| **1** | Capsule hover/collapse conflict | `src/components/DictaApp.jsx`<br>`src/index.css` | CSS `:hover` triggers instant visual expansion, bypassing the 1500ms delay and 400ms collapse delay managed by React/JS timers. | Remove `:hover` from capsule selectors in CSS; make visual states depend purely on the `.active-status` class toggled by JS. |
| **2** | Duplicate global shortcut registration | `src/main.js` (lines 91-97) | Duplicate global shortcut registrations for the same key combination (`Super+Control+Space` and `Control+Super+Space`). | Keep only one registration (e.g. `Control+Super+Space`) and delete the duplicate. |
| **3** | Duplicated/differing `SYSTEM_PROMPTS` | `src/components/DictaApp.jsx`<br>`src/main.js` | `SYSTEM_PROMPTS` is defined in both files, but the version in `DictaApp.jsx` is completely unused. Also, the prompt texts for `programming` and `prompt` differ between the two files. | Delete the unused definition in `DictaApp.jsx`. Consolidate the prompt texts in `main.js`, upgrading them to the more comprehensive versions if appropriate. |
| **4** | Dead files | `src/components/FloatingBar.jsx`<br>`src/components/Settings.jsx` | These files were replaced by the inline dashboard/drawer design in `DictaApp.jsx` but were left in the repository. | Safely delete both files. |
| **5** | Audio resource leak on window close | `src/components/DictaApp.jsx` | The `MediaStream` object is a local variable inside `startRecording` and isn't stopped on component unmount or window close. | Store `stream` in a React `useRef` and implement a listener for the `beforeunload` event to stop all stream tracks on exit/unmount. |
| **6** | Unnecessary temp audio file creation | `src/main.js` (lines 179-180) | `dictaflow_input_*.webm` is written to disk for every request, but Gemini uses inline base64, OpenAI uses memory buffers, and Groq reads it back but could easily use memory buffers instead. | Remove temp file write/cleanup operations. Modify Groq transcription call to pass the in-memory buffer blob directly. |
| **7** | Blocking `alert()` and `confirm()` dialogs | `src/components/DictaApp.jsx` | `alert()` in `handleError` and `window.confirm()` in `clearHistory` synchronously block the renderer's JS thread, freezing the UI. | Replace with custom, styled React modals/toast states or use non-blocking native Electron dialogs via asynchronous IPC. |
| **8** | Dead preload APIs | `src/preload.js` (lines 9-10)<br>`src/main.js` | `openSettings` and `closeSettings` are exposed to the renderer but have no IPC handlers in `main.js` (legacy hooks from dead files). | Delete these obsolete API methods from `src/preload.js`. |

---

## Detailed Investigation

### 1. Capsule Hover/Collapse Conflict

#### Observations
- **React Component**: `src/components/DictaApp.jsx` (lines 250-282, 337-339, 342-348)
- **CSS File**: `src/index.css` (lines 59-60, 194-196)
- **JS Event Handlers**:
  - `handleMouseEnter`: Disables Electron ignore-mouse-events immediately, then sets a 1500ms delay timer (`expandTimerRef.current`) to visually expand the capsule (`isExpanded = true`).
  - `handleMouseLeave`: Clears expansion timer, then sets a 400ms delay timer (`collapseTimerRef.current`) to visually collapse the capsule (`isExpanded = false`) and enables Electron ignore-mouse-events.
- **CSS Selectors**:
  - `index.css:59-60` matches `.capsule-container:hover` to immediately set `width: 360px` and adjust padding/background.
  - `index.css:194-196` matches `.capsule-container:not(:hover):not(.active-status)` to collapse text and selectors (`opacity: 0`, `width: 0`).

#### Root Cause
There is a conflict between CSS `:hover` and JavaScript state timers. When the user hovers over the capsule:
1. CSS immediately matches `:hover`, expanding the container to `width: 360px`.
2. JS timer doesn't fire until 1500ms later. If the user clicks on the expanded area before 1500ms has elapsed, the click will register correctly because `setIgnoreMouseEvents(false)` was run immediately on hover start, but the JS state `isExpanded` is still `false`.
3. If the user hovers for less than 1500ms and leaves, CSS immediately collapses the capsule (since `:hover` is lost), but JS waits 400ms to set ignore-mouse-events back to true.
4. This creates visual jank (instant expansion and instant collapse when hovering briefly, but delayed collapse when hovering for longer than 1.5s).

#### Proposed Fix (JS-only Control)
Remove CSS `:hover` control to let the JS timers govern all animations and size changes.
1. In `src/index.css`, change the hover rule:
   ```css
   /* Before */
   .capsule-container:hover,
   .capsule-container.active-status {
     width: 360px;
     ...
   }
   
   /* After */
   .capsule-container.active-status {
     width: 360px;
     ...
   }
   ```
2. In `src/index.css`, change the collapse elements rule:
   ```css
   /* Before */
   .capsule-container:not(:hover):not(.active-status) .status-text,
   ...
   
   /* After */
   .capsule-container:not(.active-status) .status-text,
   ...
   ```

---

### 2. Duplicate Global Shortcut in `main.js`

#### Observations
- **File**: `src/main.js` (lines 91-97)
- **Code**:
  ```javascript
  91:   globalShortcut.register('Super+Control+Space', () => {
  92:     if (mainWindow) mainWindow.webContents.send('toggle-record');
  93:   });
  94: 
  95:   globalShortcut.register('Control+Super+Space', () => {
  96:     if (mainWindow) mainWindow.webContents.send('toggle-record');
  97:   });
  ```

#### Root Cause
Electron's accelerator registration matches combinations. Both `Super+Control+Space` and `Control+Super+Space` map to the same hotkey combination (Ctrl + Win + Space). Registering both separately is redundant and causes double-handling under the hood or warning flags in Electron's accelerator registry.

#### Proposed Fix
Delete one of the duplicate registrations:
```javascript
  // Keep only one registration (Control+Super+Space is standard)
  globalShortcut.register('Control+Super+Space', () => {
    if (mainWindow) mainWindow.webContents.send('toggle-record');
  });
```

---

### 3. `SYSTEM_PROMPTS` Duplication/Differences

#### Observations
- **Files**: `src/components/DictaApp.jsx` (lines 4-19) and `src/main.js` (lines 24-30)
- **Status in Renderer**: `SYSTEM_PROMPTS` is defined in `DictaApp.jsx` but never referenced (unused code).
- **Text Comparison**:
  - `general`, `professional`, and `casual` are identical in both files.
  - `programming` prompt:
    - **`DictaApp.jsx` version**: Highly structured. Instructs the AI to act as a senior software requirements analyst and output a structured Markdown document with specific sections (`# Título`, `## Problema`, `## Objetivo`, `## Requisitos`, `## Comportamento Atual vs Comportamento Esperado`, `## Critérios de Aceite`, `## Stack & Etapas Sugeridas`).
    - **`main.js` version**: Rewrites dictation into a clear, professional technical instruction list without markdown structuring.
  - `prompt` prompt:
    - **`DictaApp.jsx` version**: Refines audio into a prompt engineering context ready to paste.
    - **`main.js` version**: Simpler description for prompt optimization.

#### Root Cause
During development, `SYSTEM_PROMPTS` was copied to the main process because API execution was moved to `main.js` (via IPC invoke). However, the legacy definition in `DictaApp.jsx` was left behind, and the prompts in both files diverged.

#### Proposed Fix
1. Delete the `SYSTEM_PROMPTS` constant from `src/components/DictaApp.jsx` (lines 4-19).
2. Consolidate the prompt texts in `src/main.js`. Since the `DictaApp.jsx` version of `programming` generates structured requirements specifications (which is highly valuable for code-to-specification features), we should replace the text in `src/main.js` with the more comprehensive prompt texts from `DictaApp.jsx`:
   - Replace the `programming` and `prompt` definitions in `src/main.js` with the equivalents from `DictaApp.jsx`.

---

### 4. Dead Files: `FloatingBar.jsx` and `Settings.jsx`

#### Observations
- **Files**: `src/components/FloatingBar.jsx` and `src/components/Settings.jsx`
- **Imports**: No files in the codebase (including `src/renderer.jsx`, `src/components/DictaApp.jsx`, and `src/main.js`) import these files.
- **Project Structure**: `src/renderer.jsx` renders `<DictaApp />` which integrates settings, history, and theme configurations inline using a drawer panel inside the main window.

#### Root Cause
These two components are relics of an earlier layout design where settings were displayed in a separate Electron window and the record interface was a separate floating bar.

#### Proposed Fix
Delete both files safely:
- `src/components/FloatingBar.jsx`
- `src/components/Settings.jsx`

---

### 5. Audio Resource Leak

#### Observations
- **File**: `src/components/DictaApp.jsx` (lines 132-147)
- **Code**:
  ```javascript
  132:       const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  133:       
  134:       const mediaRecorder = new MediaRecorder(stream);
  ...
  143:       mediaRecorder.onstop = async () => {
  144:         const audioBlob = new Blob(audioChunksRef.current, { type: mediaRecorder.mimeType || 'audio/webm' });
  145:         stream.getTracks().forEach(track => track.stop());
  146:         processAudio(audioBlob);
  147:       };
  ```

#### Root Cause
1. The `stream` object is stored in a local variable inside the `startRecording` scope. It is not saved in a React Ref or state.
2. If the user closes the app (or the component unmounts) while the app is in the `Recording` state, `mediaRecorder.stop()` is never called, and the `onstop` callback never runs.
3. Because the stream tracks are only stopped inside the `onstop` callback, the microphone recording tracks are never released, leading to an audio device leak (the OS may show the microphone icon active indefinitely, and the device remains locked).

#### Proposed Fix
1. Add a ref for the stream:
   ```javascript
   const streamRef = useRef(null);
   ```
2. In `startRecording`, store the stream:
   ```javascript
   const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
   streamRef.current = stream;
   ```
3. Release the stream in the unmount lifecycle of the main `useEffect` and on `beforeunload`:
   ```javascript
   useEffect(() => {
     const handleBeforeUnload = () => {
       if (streamRef.current) {
         streamRef.current.getTracks().forEach(track => track.stop());
       }
     };
     window.addEventListener('beforeunload', handleBeforeUnload);
     
     return () => {
       window.removeEventListener('beforeunload', handleBeforeUnload);
       if (streamRef.current) {
         streamRef.current.getTracks().forEach(track => track.stop());
       }
     };
   }, []);
   ```

---

### 6. Unnecessary Temp Audio File Creation

#### Observations
- **File**: `src/main.js` (lines 179-180, 198, 230, 253, 268, 283, 306, 318)
- **Code**:
  ```javascript
  177:     const buffer = Buffer.from(base64Audio, 'base64');
  178:     
  179:     const tempAudioPath = path.join(app.getPath('temp'), `dictaflow_input_${Date.now()}.webm`);
  180:     fs.writeFileSync(tempAudioPath, buffer);
  ```
- **Usage by Provider**:
  - **Gemini**: The request uses the `base64Audio` argument inline directly (`inlineData: { mimeType: audioType, data: base64Audio }`). It does not read `tempAudioPath`.
  - **OpenAI**: The request constructs the transcription file blob using the memory buffer directly:
    ```javascript
    const fileBlob = new Blob([buffer], { type: audioType || 'audio/webm' });
    ```
    It does not read `tempAudioPath`.
  - **Groq**: The request reads the file from disk:
    ```javascript
    const fileBlob = new Blob([fs.readFileSync(tempAudioPath)], { type: audioType || 'audio/webm' });
    ```
    This is redundant because it already has `buffer` in memory.

#### Root Cause
The main process blindly writes the audio data to a temporary file (`dictaflow_input_*.webm`) at the start of the `call-ai-api` handler. However, none of the API clients require a physical file path; all three can transmit the audio payload directly from memory.

#### Proposed Fix
1. Remove the write step (lines 179-180) from `src/main.js`.
2. Update the Groq transcription logic to load the blob directly from the `buffer` variable in memory (matching the OpenAI implementation):
   ```javascript
   const fileBlob = new Blob([buffer], { type: audioType || 'audio/webm' });
   ```
3. Remove all references to `tempAudioPath` and delete all `fs.unlinkSync(tempAudioPath)` calls.

---

### 7. Blocking `alert()` and `confirm()` Dialogs

#### Observations
- **File**: `src/components/DictaApp.jsx` (line 242 in `handleError`, line 330 in `clearHistory`)
- **Code**:
  ```javascript
  242:     alert(`Erro no Ditado:\n${msg}`);
  ...
  330:     if (window.confirm('Deseja limpar o histórico?')) {
  ```

#### Root Cause
`alert()` and `window.confirm()` are synchronous blocking APIs in Chromium. When called inside an Electron renderer process:
1. They freeze the JavaScript event loop in that window.
2. They prevent CSS transitions, React rendering updates, and background tasks (like timers and pending state cleanups) from running.
3. They look like legacy web browser components rather than styled native applications.

#### Proposed Fix
**Option A: Custom React Components (Recommended)**
Use state-driven overlays or toasts within `DictaApp.jsx`:
- For errors, display the error details in a toast (e.g. leveraging `triggerToast(msg)`) or style a dedicated error drawer banner.
- For confirmation, implement a boolean confirmation state:
  ```javascript
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  ```
  And render a small confirmation UI inline or inside a modal:
  ```jsx
  {showClearConfirm ? (
    <div className="confirm-container">
      <span>Confirmar limpeza?</span>
      <button onClick={doClearHistory}>Sim</button>
      <button onClick={() => setShowClearConfirm(false)}>Não</button>
    </div>
  ) : (
    <button onClick={() => setShowClearConfirm(true)}>Limpar</button>
  )}
  ```

**Option B: Asynchronous Electron IPC Dialogs**
Route dialog calls through IPC to Electron's main process, which calls `dialog.showMessageBox` asynchronously, preventing the renderer process thread from freezing:
1. Expose helpers in `preload.js`:
   ```javascript
   showConfirm: (message) => ipcRenderer.invoke('show-confirm', message),
   showError: (message) => ipcRenderer.send('show-error', message)
   ```
2. Handle in `main.js`:
   ```javascript
   ipcMain.handle('show-confirm', async (event, message) => {
     const { response } = await dialog.showMessageBox({
       type: 'question',
       buttons: ['Cancelar', 'Confirmar'],
       message: message,
       defaultId: 1
     });
     return response === 1;
   });
   ```

---

### 8. Dead Preload APIs

#### Observations
- **File**: `src/preload.js` (lines 9-10)
- **Code**:
  ```javascript
  9:   openSettings: () => ipcRenderer.send('open-settings'),
  10:   closeSettings: () => ipcRenderer.send('close-settings'),
  ```

#### Root Cause
There are no corresponding `ipcMain.on('open-settings')` or `ipcMain.on('close-settings')` listeners in `src/main.js`. These IPC channels are leftover from early design iterations where `Settings.jsx` and `FloatingBar.jsx` were used to spawn a separate window.

#### Proposed Fix
Delete the dead `openSettings` and `closeSettings` lines from `src/preload.js`.
