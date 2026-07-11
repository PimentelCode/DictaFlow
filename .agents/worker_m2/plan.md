# Implementation and Verification Plan - M2 Critical Bug Fixes

## Fix 1: CSS/JS Hover conflict
- **Task**: 
  - Remove `:hover` from `.capsule-container:hover` in `src/index.css` so that width/padding changes only apply under `.capsule-container.active-status`.
  - Change `.capsule-container:not(:hover):not(.active-status)` selectors to `.capsule-container:not(.active-status)` in `src/index.css`.
- **Verification**: Inspect `src/index.css` rules. Verify there is no `:hover` on `.capsule-container:hover` and all `:not(:hover):not(.active-status)` matches are cleaned.

## Fix 2: Duplicate global shortcut
- **Task**: In `src/main.js`, remove duplicate `Super+Control+Space` global shortcut registration, leaving only `Control+Super+Space`.
- **Verification**: Inspect `src/main.js` and verify only one global shortcut is registered.

## Fix 3: Consolidate SYSTEM_PROMPTS
- **Task**:
  - Delete `SYSTEM_PROMPTS` definition from `src/components/DictaApp.jsx`.
  - Update `src/main.js`'s `SYSTEM_PROMPTS` object so the `programming` and `prompt` instructions match the richer definitions previously found in `DictaApp.jsx`.
- **Verification**: Compare values of `SYSTEM_PROMPTS` and verify proper definition in `src/main.js` and deletion in `src/components/DictaApp.jsx`.

## Fix 4: Delete dead files
- **Task**: Delete `src/components/FloatingBar.jsx` and `src/components/Settings.jsx`.
- **Verification**: Verify files are deleted from the disk.

## Fix 5: Release audio MediaStream tracks
- **Task**:
  - In `src/components/DictaApp.jsx`, add a ref `streamRef = useRef(null);` and save the microstream to it when starting a recording.
  - Stop all tracks in unmount and `beforeunload` event listeners.
- **Verification**: Trace references of the stream ref, verify unmount/beforeunload event listeners stop all tracks.

## Fix 6: Avoid temp file creation
- **Task**:
  - In `src/main.js` L179-180, do not write the buffer to a temporary file (`dictaflow_input_*.webm`).
  - Remove the `fs.unlinkSync(tempAudioPath)` cleanup references in all handlers.
  - In `src/main.js`, for Groq, construct `fileBlob` using `new Blob([buffer], { type: audioType || 'audio/webm' })` just like OpenAI, passing it to `groq.audio.transcriptions.create`.
- **Verification**: Ensure no `fs.writeFileSync` or `fs.unlinkSync` for `dictaflow_input_` remains. Verify Blob construction and transcription api call.

## Fix 7: Non-blocking alerts
- **Task**:
  - In `src/components/DictaApp.jsx`, replace `alert(\`Erro no Ditado:\\n\${msg}\`)` inside `handleError` with `triggerToast(\`Erro: \${msg}\`)`.
  - Replace `window.confirm('Deseja limpar o histórico?')` inside `clearHistory` with an inline UI confirmation (e.g., change the button text to "Confirmar?" and trigger clear on second click within 3 seconds, or toggle state).
- **Verification**: Verify code changes, ensure no `alert` or `window.confirm` remains in `src/components/DictaApp.jsx`.

## Fix 8: Remove dead preload APIs
- **Task**: In `src/preload.js`, remove `openSettings` and `closeSettings` from the window.api context.
- **Verification**: Verify `openSettings` and `closeSettings` are removed from `src/preload.js`.

## Build Verification
- **Task**: Run `npm run build` and ensure it completes successfully.
