# AI Mocking System Design Report

This report analyzes the API calling mechanism of **DictaFlow** and designs a robust, networkless mocking system for testing and development.

---

## 1. API Calling Mechanism Analysis

The voice-to-text and AI correction cycle uses a multi-layered IPC (Inter-Process Communication) bridge between the Electron Renderer (Frontend) and Main Process (Backend).

### A. Invocation in Frontend Components
There are two components that invoke the AI API:
1. **`src/components/DictaApp.jsx` (Lines 183–189):**
   ```javascript
   const response = await window.api.callAiApi({
     provider: savedProvider,
     apiKey,
     mode: modeRef.current,
     base64Audio,
     audioType: audioType
   });
   ```
2. **`src/components/FloatingBar.jsx` (Lines 105–111):**
   ```javascript
   const response = await window.api.callAiApi({
     provider,
     apiKey,
     mode: modeRef.current,
     base64Audio,
     audioType: audioType
   });
   ```

*Note: In both cases, the API keys are fetched from `localStorage` (`dictaflow_gemini_key`, `dictaflow_openai_key`, `dictaflow_groq_key`), the audio is captured as a Blob, read via `FileReader` as Base64, and passed along with the current correction mode (`general`, `professional`, `casual`, `programming`, `prompt`).*

### B. Preload Bridge (`src/preload.js` Line 12)
The IPC channel is exposed safely under context isolation via:
```javascript
callAiApi: (params) => ipcRenderer.invoke('call-ai-api', params),
```

### C. Main Process Handler (`src/main.js` Lines 174–324)
The backend registers a handler for `call-ai-api`:
1. **Temporary File Setup**: It converts the incoming `base64Audio` to a buffer and writes it to a temporary location:
   ```javascript
   const buffer = Buffer.from(base64Audio, 'base64');
   const tempAudioPath = path.join(app.getPath('temp'), `dictaflow_input_${Date.now()}.webm`);
   fs.writeFileSync(tempAudioPath, buffer);
   ```
2. **Provider-Specific Requests**:
   - **Google Gemini**: Performs a direct `fetch` to `generativelanguage.googleapis.com` using the audio inline data.
   - **OpenAI**: First transcribes the temporary audio via Whisper API (`/v1/audio/transcriptions`), then submits the result to Chat Completions (`/v1/chat/completions`) using the selected mode's prompt.
   - **Groq**: Similar to OpenAI, performs transcription via Groq's Whisper API (`/v1/audio/transcriptions`), and then sends the transcription to Chat Completions using LLaMA.
3. **Cleanup**: It deletes the temporary audio file using `fs.unlinkSync(tempAudioPath)` in try/catch blocks.
4. **Response**: Returns `{ success: true, text }` or `{ success: false, error }`.

---

## 2. Interception and Mocking Strategies

To prevent making actual HTTP network calls to AI endpoints during automated tests or local development, three interception models are compared below.

### Strategy 1: IPC-level Interception in Main Process (Recommended)
This approach intercepts the request inside the `call-ai-api` IPC handler in `src/main.js`. If a mock state is detected (via API keys starting with `mock-` or an environment variable), it redirects to a local mock resolver instead of invoking fetches.

*   **How it works**:
    ```javascript
    // src/main.js
    const isMock = process.env.MOCK_AI === 'true' || apiKey?.startsWith('mock-');
    if (isMock) {
      const mockResolver = require('./mocks/mockResolver');
      return mockResolver.getMockResponse(provider, mode);
    }
    ```
*   **Pros**:
    *   Tests the full communication flow (Frontend state -> Preload -> IPC layer -> Main Process logic).
    *   No external testing libraries or HTTP proxies required.
    *   Extremely lightweight and fast.
*   **Cons**:
    *   Requires editing `src/main.js` to branch logic.

### Strategy 2: Preload/Renderer Window-level Mocking (Frontend Mocking)
This approach overrides the exposed `window.api.callAiApi` method in the browser environment before the test suite runs.

*   **How it works**:
    ```javascript
    // In test setup / browser context injection
    window.api.callAiApi = async ({ mode, provider }) => {
      return { success: true, text: getMockTextForMode(mode) };
    };
    ```
*   **Pros**:
    *   Zero modifications required in backend code or main process files (`src/main.js`).
    *   Easy to set up for frontend unit/component tests.
*   **Cons**:
    *   Completely bypasses Electron's IPC bridge, preload script, backend file buffering, and cleanups.
    *   Cannot verify if backend serialization or temp file errors happen.

### Strategy 3: HTTP Request Mocking (Network Mocking)
This approach uses a mock library like `nock` or patches Node's global `fetch` object to catch outbound API requests and return fake JSON payloads.

*   **How it works**:
    ```javascript
    // In test run context
    const nock = require('nock');
    nock('https://api.openai.com')
      .post('/v1/audio/transcriptions')
      .reply(200, { text: 'Ditado mockado original.' });
    nock('https://api.openai.com')
      .post('/v1/chat/completions')
      .reply(200, { choices: [{ message: { content: 'Texto formatado mockado.' } }] });
    ```
*   **Pros**:
    *   Maintains the absolute integrity of the codebase (zero code changes for mocks).
    *   Tests backend request serialization and response parsing structure.
*   **Cons**:
    *   Increases setup complexity (dealing with form-data multipart boundaries, API endpoints, error shapes).
    *   Requires extra dev dependencies.

---

## 3. Configuration Strategy

A dual-trigger system is proposed to make mocking simple for both automated test runners (CI/CD) and manual developer verification.

1.  **Environment Variable (`MOCK_AI=true`)**:
    *   When set, forces mock responses globally across all providers.
    *   Ideal for running E2E integration test commands (e.g., `cross-env MOCK_AI=true npm run electron:dev`).
2.  **Mock API Keys (Prefix `mock-`)**:
    *   If a developer configures the API key in the settings panel (e.g., `mock-gemini-key`, `mock-openai-key`, `mock-groq-key`), the backend intercepts calls for that provider specifically.
    *   Ideal for testing different mock providers directly inside the graphical UI without restarting the application.

---

## 4. Proposed Mock System Architecture (Detailed Specification)

The recommended solution involves creating a separate, dedicated resolver file `src/mocks/mockResolver.js` to isolate all fake data.

### A. Mock Resolver Module (`src/mocks/mockResolver.js`)
This module handles requests for each provider and mode, producing structured, realistic mock outputs.

```javascript
// src/mocks/mockResolver.js
const mockResponses = {
  general: {
    text: "Olá, este é um teste de ditado geral para o DictaFlow. O sistema está funcionando corretamente e o texto foi corrigido conforme o esperado."
  },
  professional: {
    text: "Prezados,\n\nGostaria de informar que os testes com o DictaFlow foram concluídos com sucesso. O sistema de reconhecimento de voz demonstra excelente precisão e tempo de resposta.\n\nPermanecemos à disposição para eventuais esclarecimentos.\n\nAtenciosamente,\nEquipe de Desenvolvimento."
  },
  casual: {
    text: "Fala galera! Passando pra avisar que o ditado tá funcionando redondo por aqui. Ficou bem massa o resultado! Qualquer coisa me mandem um alô. Valeu!"
  },
  programming: {
    text: `# Refatoração do Handler do IPC 'call-ai-api'

## Problema
As chamadas reais para as APIs do Gemini, OpenAI e Groq inviabilizam testes locais e de CI de ponta a ponta.

## Objetivo
Introduzir um mecanismo de mock integrado que intercepte e simule as respostas das APIs sem conexões de rede.

## Requisitos
- Interceptar chamadas quando a chave for iniciada com 'mock-' ou MOCK_AI for true
- Retornar respostas específicas para cada um dos 5 modos de ditado

## Comportamento Atual vs Comportamento Esperado
- **Atual**: Sempre faz requisições HTTP reais
- **Esperado**: Desvia chamadas mockadas para o gerador de mock local

## Critérios de Aceite
- Integração com os 3 provedores
- Retorno em Markdown estruturado

## Stack & Etapas Sugeridas
1. Modificar main.js para checar chaves.
2. Criar mockResolver.js.`
  },
  prompt: {
    text: "Você é um engenheiro de software sênior. Reescreva a seguinte função do Node.js focando em performance e legibilidade, adicionando JSDoc completo e tratando exceções com blocos try-catch apropriados. Saída esperada: apenas o código refatorado."
  }
};

function getMockResponse(provider, mode) {
  const selectedMode = mockResponses[mode] || mockResponses.general;
  const suffix = ` [Mocked ${provider.toUpperCase()}]`;
  return {
    success: true,
    text: selectedMode.text + suffix
  };
}

module.exports = { getMockResponse };
```

### B. Integration into `src/main.js` (IPC Handler)
Update the top of the `call-ai-api` handler to check if mocking is active:

```javascript
// src/main.js - Update inside ipcMain.handle('call-ai-api', ...)
ipcMain.handle('call-ai-api', async (event, { provider, apiKey, mode, base64Audio, audioType }) => {
  try {
    // 1. Mock Check
    const isMock = process.env.MOCK_AI === 'true' || apiKey?.toLowerCase().startsWith('mock-');
    if (isMock) {
      // Simulate short delay to mimic network latency (e.g. 500ms)
      await new Promise(resolve => setTimeout(resolve, 500));
      const mockResolver = require('./mocks/mockResolver');
      return mockResolver.getMockResponse(provider, mode);
    }

    // 2. Normal pipeline (rest of original code follows...)
    const promptText = SYSTEM_PROMPTS[mode] || SYSTEM_PROMPTS.general;
    // ...
```

This ensures complete robustness, zero external dependencies for local testing, and high developer control directly via Settings UI.
