# Handoff Report - explorer_m2_2

## 1. Observation

### Bug 1: Capsule hover/collapse
* **File paths and line numbers**: `src/index.css:59-60`, `src/index.css:194-196`, `src/components/DictaApp.jsx:250-282`, `src/components/DictaApp.jsx:337-339`, `src/components/DictaApp.jsx:342-348`.
* **Verbatim Code (CSS Hover)**:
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
* **Verbatim Code (CSS Un-hover/Collapse)**:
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
* **Verbatim Code (JS timers)**:
  ```javascript
  const handleMouseEnter = () => {
    if (collapseTimerRef.current) {
      clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
    
    if (window.api && window.api.setIgnoreMouseEvents) {
      window.api.setIgnoreMouseEvents(false);
    }

    expandTimerRef.current = setTimeout(() => {
      setIsExpanded(true);
    }, 1500);
  };
  ```

### Bug 2: Duplicate global shortcut in main.js
* **File path and line numbers**: `src/main.js:91-97`.
* **Verbatim Code**:
  ```javascript
  globalShortcut.register('Super+Control+Space', () => {
    if (mainWindow) mainWindow.webContents.send('toggle-record');
  });

  globalShortcut.register('Control+Super+Space', () => {
    if (mainWindow) mainWindow.webContents.send('toggle-record');
  });
  ```

### Bug 3: SYSTEM_PROMPTS duplicated between main.js and DictaApp.jsx
* **File paths and line numbers**: `src/components/DictaApp.jsx:4-19`, `src/main.js:24-30`.
* **Verbatim Code (DictaApp.jsx definition)**:
  ```javascript
  const SYSTEM_PROMPTS = {
    general: `Você é um assistente de ditado inteligente. Transcreva o áudio corrigindo gagueiras, repetições, erros de concordância e vícios de linguagem. Mantenha o texto limpo, fluido e pontuado de maneira natural. Retorne APENAS o texto corrigido final.`,
    professional: `Você é um redator profissional. Transforme o áudio falado em um e-mail ou mensagem corporativa impecável. Ajuste o tom para formal, corrija pontuação, organize parágrafos e remova gagueiras/expressões informais. Retorne APENAS o texto formatado final.`,
    casual: `Você é um assistente de conversação informal. Ajuste o áudio para uma mensagem amigável e natural do WhatsApp. Remova repetições desnecessárias e gagueiras, mas mantenha a simplicidade e a informalidade natural de uma conversa. Retorne APENAS o texto final.`,
    programming: `Você é um analista de requisitos de software sênior. Transforme o áudio em uma especificação técnica estruturada em Markdown para um programador ou IA programadora.
  Formate a saída com as seguintes seções exatamente:
  # [Título Sucinto da Demanda]
  ## Problema
  ## Objetivo
  ## Requisitos
  ## Comportamento Atual vs Comportamento Esperado
  ## Critérios de Aceite
  ## Stack & Etapas Sugeridas
  Remova qualquer ambiguidade. Retorne APENAS a documentação técnica estruturada final.`,
    prompt: `Você é um engenheiro de prompts especialista. Refine o áudio fornecido em um prompt de IA altamente eficaz, claro, com instruções precisas, contexto e variáveis se necessário. Retorne APENAS o prompt final pronto para ser colado em ferramentas como ChatGPT/Claude/Gemini.`
  };
  ```
* **Verbatim Code (main.js definition)**:
  ```javascript
  const SYSTEM_PROMPTS = {
    general: `Você é um assistente de ditado inteligente. Transcreva o áudio corrigindo gagueiras, repetições, erros de concordância e vícios de linguagem. Mantenha o texto limpo, fluido e pontuado de maneira natural. Retorne APENAS o texto corrigido final.`,
    professional: `Você é um redator profissional. Transforme o áudio falado em um e-mail ou mensagem corporativa impecável. Ajuste o tom para formal, corrija pontuação, organize parágrafos e remova gagueiras/expressões informais. Retorne APENAS o texto formatado final.`,
    casual: `Você é um assistente de conversação informal. Ajuste o áudio para uma mensagem amigável e natural do WhatsApp. Remova repetições desnecessárias e gagueiras, mas mantenha a simplicidade e a informalidade natural de uma conversa. Retorne APENAS o texto final.`,
    programming: `Você é um especialista em comunicação técnica para engenharia de software. Reescreva o texto original ditado para torná-lo uma instrução técnica clara, livre de ambiguidades, bem pontuada e profissional, adequada para um programador ou ferramenta de IA (como Github Copilot/Cursor). Substitua termos informais por jargões técnicos adequados (ex: "muda o visual" por "atualizar a folha de estilo CSS"). Remova gagueiras e hesitações. Retorne APENAS o texto técnico refinado final.`,
    prompt: `Você é um engenheiro de prompts especialista. Reescreva o texto ditado para transformá-lo em uma instrução (prompt) clara, direta, bem estruturada e altamente eficaz para ser usada em ferramentas de IA (como ChatGPT, Claude, Gemini). Melhore a clareza da instrução, adicione contexto implícito relevante se necessário e mantenha o comando acionável. Retorne APENAS o prompt otimizado final.`
  };
  ```

### Bug 4: Dead files (FloatingBar.jsx and Settings.jsx)
* **File paths**: `src/components/FloatingBar.jsx`, `src/components/Settings.jsx`.
* **Observations**: These files contain full React components (`FloatingBar()` and `Settings()`), but a grep search for imports of these components returns zero results. `src/renderer.jsx` renders only `<DictaApp />` (lines 3, 11).

### Bug 5: Audio resource leak
* **File path and line numbers**: `src/components/DictaApp.jsx:132-147`.
* **Observations**:
  - The MediaStream is allocated locally as `const stream = await navigator.mediaDevices.getUserMedia(...)`.
  - The stream is not saved in a ref or state.
  - The stream tracks are stopped inside `mediaRecorder.onstop`.
  - If the window is closed during recording, `onstop` is never fired in time, and the stream tracks are not released.

### Bug 6: Temp file creation
* **File path and line numbers**: `src/main.js:179-180`.
* **Verbatim Code**:
  ```javascript
  const tempAudioPath = path.join(app.getPath('temp'), `dictaflow_input_${Date.now()}.webm`);
  fs.writeFileSync(tempAudioPath, buffer);
  ```
* **Observations**:
  - Gemini: reads `base64Audio` argument inline directly. Does not read `tempAudioPath`.
  - OpenAI: builds blob using `new Blob([buffer])`. Does not read `tempAudioPath`.
  - Groq: builds blob using `new Blob([fs.readFileSync(tempAudioPath)])`. Could easily use `buffer` instead.

### Bug 7: alert() and confirm() are blocking
* **File path and line numbers**: `src/components/DictaApp.jsx:242` and `src/components/DictaApp.jsx:330`.
* **Verbatim Code (alert)**:
  ```javascript
  alert(`Erro no Ditado:\n${msg}`);
  ```
* **Verbatim Code (confirm)**:
  ```javascript
  if (window.confirm('Deseja limpar o histórico?')) {
  ```

### Bug 8: Dead preload APIs
* **File path and line numbers**: `src/preload.js:9-10`.
* **Verbatim Code**:
  ```javascript
  openSettings: () => ipcRenderer.send('open-settings'),
  closeSettings: () => ipcRenderer.send('close-settings'),
  ```
* **Observations**: Grepping `src/main.js` for `open-settings` or `close-settings` returns zero results.

---

## 2. Logic Chain

### Bug 1: Capsule hover/collapse
1. CSS rule `.capsule-container:hover` matches instantly when the mouse enters the capsule's area, modifying CSS visual rules to `width: 360px` immediately.
2. In contrast, `handleMouseEnter` triggers a delay of 1500ms before setting the React state `isExpanded` to `true` (which applies `.active-status`).
3. This creates a synchronization lag: CSS expands the element instantly, but the state `isExpanded` is still `false`. If the user leaves before 1500ms, the CSS instantly collapses it, but the JS handler delays for 400ms before restoring `setIgnoreMouseEvents(true)`.
4. Visual inconsistency and mouse event click-through bugs arise because the visual layout does not match the active mouse-ignoring window area.
5. **Conclusion**: The CSS `:hover` selector must be removed, letting React state (`active-status` class) drive the visual transition synchronously with JS timers.

### Bug 2: Duplicate global shortcut in main.js
1. `Super+Control+Space` and `Control+Super+Space` represent the same physical combination of modifier keys and Space.
2. Registering them separately creates duplicate hotkey bindings in Electron, which can cause warnings or double-firing of command handlers.
3. **Conclusion**: One registration should be deleted.

### Bug 3: SYSTEM_PROMPTS duplicated between main.js and DictaApp.jsx
1. The constant `SYSTEM_PROMPTS` is defined in `DictaApp.jsx` but has no usage references in that file.
2. In `main.js`, `SYSTEM_PROMPTS` is used to send prompt directives to AI API calls.
3. The texts for the `programming` and `prompt` modes differ between the two files. The `DictaApp.jsx` version provides a highly structured requirements specification template.
4. **Conclusion**: Delete the unused definition in `DictaApp.jsx` and consolidate the prompt texts in `main.js` (copying over the structured requirements prompts from `DictaApp.jsx` if they are the desired product templates).

### Bug 4: Dead files
1. `FloatingBar.jsx` and `Settings.jsx` are not imported or rendered anywhere in the codebase.
2. All settings, history, and recording states are now handled inline by `DictaApp.jsx`.
3. **Conclusion**: They are dead assets and can be safely deleted.

### Bug 5: Audio resource leak
1. The microphone's `MediaStream` is created as a local scope variable inside `startRecording` and is not stored in a React Ref.
2. The track stops are only called in `mediaRecorder.onstop`.
3. If the user closes the app during recording, the window terminates immediately and `onstop` does not run. The media stream tracks are not clean-released.
4. **Conclusion**: Store the stream in a React Ref and invoke `track.stop()` during unmount and on the `beforeunload` event.

### Bug 6: Temp file creation
1. `tempAudioPath` is written to disk for every request.
2. Gemini uses base64 string directly; OpenAI uses memory buffer; Groq reads the disk file back into a buffer.
3. Because all API calls can use the buffer/base64 directly from memory, writing the file to disk is redundant.
4. **Conclusion**: Remove the temp file writing and cleanup code. Load the Groq blob directly from the in-memory `buffer`.

### Bug 7: alert() and confirm() are blocking
1. Synchronous dialog calls like `alert()` and `confirm()` block Chrome's renderer JavaScript event loop.
2. This freezes UI animations, CSS transitions, and blocks Electron IPC messaging.
3. **Conclusion**: Replace with custom React overlay components (e.g. styled modal/confirm dialogs) or asynchronous Electron dialog APIs via IPC.

### Bug 8: Dead preload APIs
1. `openSettings` and `closeSettings` are defined in `preload.js` but have no corresponding IPC handlers in `main.js`.
2. These APIs are legacy references used by the dead `FloatingBar.jsx` and `Settings.jsx` components.
3. **Conclusion**: Delete these definitions from `preload.js`.

---

## 3. Caveats
* **Assumptions**: We assume the structured requirements prompt template in `DictaApp.jsx`'s `programming` key is the desired product behavior. If the shorter prompt in `main.js` is preferred, the consolidation should use that version instead.
* **Electron OS integration**: Disabling `setIgnoreMouseEvents` must happen instantly on pointer move over the window. Using JS-only hover depends on Electron forwarding mouse moves. The current config `mainWindow.setIgnoreMouseEvents(true, { forward: true })` does forward mouse moves, which allows this JS-only strategy to work correctly.

---

## 4. Conclusion
All 8 bugs have concrete root causes located in specific files and line numbers. The bugs can be resolved cleanly without breaking core functionality. A comprehensive implementation plan has been written to `analysis.md` in the working directory `d:\PROJETOS\FREELANCE\PROJETOS_PROPRIOS\saas\VozAI-DictaFlow\.agents\explorer_m2_2`.

---

## 5. Verification Method
To independently verify the bugs and proposed resolutions:
1. **Compilation Check**: Run `npm run build` to confirm the React/Vite assets compile without syntax errors.
2. **Launch Check**: Run `npm start` or `npm run electron:dev` to ensure the application starts and can open its main view.
3. **Inspector Check**:
   - Inspect `src/components/DictaApp.jsx` to verify if `SYSTEM_PROMPTS` is referenced outside line 4 (it is not).
   - Inspect `src/main.js` to locate duplicate `globalShortcut.register` calls.
   - Inspect `src/main.js` `call-ai-api` IPC handler to confirm `tempAudioPath` file writing is unnecessary.
