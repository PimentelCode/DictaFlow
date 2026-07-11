## 2026-07-10T16:21:49Z

You are the Worker for Milestone M2: Critical Bug Fixes (R1).
Your working directory is: d:\PROJETOS\FREELANCE\PROJETOS_PROPRIOS\saas\VozAI-DictaFlow\.agents\worker_m2

You must implement the following fixes:
1. CSS/JS Hover conflict:
   - In `src/index.css`, remove the `:hover` pseudo-class from `.capsule-container:hover` so that width/padding changes only apply under `.capsule-container.active-status`.
   - In `src/index.css`, change `.capsule-container:not(:hover):not(.active-status)` selectors to `.capsule-container:not(.active-status)`.
2. Duplicate global shortcut:
   - In `src/main.js`, remove the duplicate `Super+Control+Space` global shortcut registration, leaving only `Control+Super+Space`.
3. Consolidate SYSTEM_PROMPTS:
   - Delete `SYSTEM_PROMPTS` definition from `src/components/DictaApp.jsx`.
   - In `src/main.js`, keep and update the `SYSTEM_PROMPTS` object. Ensure the `programming` and `prompt` instructions in `main.js` are updated to match the richer definitions previously found in `DictaApp.jsx`.
4. Delete dead files:
   - Delete `src/components/FloatingBar.jsx`.
   - Delete `src/components/Settings.jsx`.
5. Release audio MediaStream tracks:
   - In `src/components/DictaApp.jsx`, add a ref `streamRef = useRef(null);` and save the microstream to it when starting a recording.
   - Stop all tracks in unmount and `beforeunload` event listeners.
6. Avoid temp file creation:
   - In `src/main.js` L179-180, do not write the buffer to a temporary file (`dictaflow_input_*.webm`).
   - Remove the `fs.unlinkSync(tempAudioPath)` cleanup references in all handlers.
   - For Groq, construct `fileBlob` using `new Blob([buffer], { type: audioType || 'audio/webm' })` just like OpenAI, passing it to `groq.audio.transcriptions.create`.
7. Non-blocking alerts:
   - In `src/components/DictaApp.jsx`, replace `alert(\`Erro no Ditado:\\n\${msg}\`)` inside `handleError` with `triggerToast(\`Erro: \${msg}\`)`.
   - Replace `window.confirm('Deseja limpar o histórico?')` inside `clearHistory` with an inline UI confirmation (e.g. changing the button text to "Confirmar?" and triggering clear on second click within 3 seconds, or toggling state).
8. Remove dead preload APIs:
   - In `src/preload.js`, remove `openSettings` and `closeSettings` from the window.api context.

Run `npm run build` to verify that the project builds successfully. Update progress.md in your working directory with the details and write a handoff.md report.

MANDATORY INTEGRITY WARNING:
DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.
