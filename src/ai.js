/**
 * Cliente de IA puro (sem Electron): chamadas aos provedores com fallback de
 * modelo. Separado de src/main.js para poder ser testado por unidade em Node puro.
 *
 * - Cada provedor tem uma lista ordenada de modelos ("melhor disponível e barato"
 *   primeiro). Se um modelo falha (404/429/5xx/rede/resposta vazia), tenta o
 *   próximo. Só falha de verdade quando a lista inteira falha.
 * - temperatura baixa (0.1) para transcrição/refino fiel.
 * - `vocabulary` (opcional) é repassado ao prompt (ver src/prompts.js).
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { audioPrompt, textPrompt, maxOutputTokens, wrapTranscript, stripTags, leaksPrompt, vocabularyTerms } = require('./prompts');
const { cleanup } = require('./cleanup');

const TEMPERATURE = 0.1;
const TOP_P = 0.9;

// Listas ordenadas de fallback. IDs são "melhor esforço": atualizáveis sem mexer
// na lógica de chamada. Gemini cobre contas sem acesso ao modelo principal.
// Fonte única em models.json: a tela de Configurações (src/catalog.js) lê o mesmo arquivo.
const MODELS = require('./models.json');

const ENDPOINTS = {
  // Motor local: Whisper em local/servidor.py; texto pelo Ollama (API compatível com OpenAI), se instalado.
  local: {
    whisper: `http://127.0.0.1:${process.env.DICTAFLOW_PORT || 8765}`, // mesma variável que local/servidor.py lê
    text: 'http://127.0.0.1:11434/v1/chat/completions'
  },
  gemini: (model) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
  openai: {
    whisper: 'https://api.openai.com/v1/audio/transcriptions',
    text: 'https://api.openai.com/v1/chat/completions'
  },
  groq: {
    whisper: 'https://api.groq.com/openai/v1/audio/transcriptions',
    text: 'https://api.groq.com/openai/v1/chat/completions'
  }
};

async function readError(response, label) {
  const errJson = await response.json().catch(() => ({}));
  return new Error(`${label}: ${errJson.error?.message || `HTTP ${response.status}`}`);
}

/** Tenta `attempt(model)` para cada modelo; lança o último erro se todos falharem. */
async function withFallback(models, label, attempt) {
  let lastErr = null;
  for (const model of models) {
    try {
      return await attempt(model);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error(`${label} falhou.`);
}

async function callGemini({ apiKey, mode, base64Audio, audioType, vocabulary }) {
  if (!apiKey) throw new Error('Chave API do Gemini não informada.');

  const prompt = audioPrompt(mode, vocabulary);
  return withFallback(MODELS.gemini, 'Gemini', async (model) => {
    const body = JSON.stringify({
      // systemInstruction mantém a instrução fora do turno de conteúdo: prefixo
      // estável, elegível a cache de contexto, e não é reenviado como texto do usuário.
      systemInstruction: { parts: [{ text: prompt }] },
      contents: [{
        role: 'user',
        parts: [{ inlineData: { mimeType: audioType || 'audio/webm', data: base64Audio } }]
      }],
      generationConfig: {
        temperature: TEMPERATURE,
        topP: TOP_P,
        maxOutputTokens: maxOutputTokens(mode),
        responseMimeType: 'text/plain',
        // 2.5 "pensa" por padrão: atrasa segundos e o raciocínio come o
        // maxOutputTokens (resposta cortada/vazia). Ditado não precisa pensar.
        ...(model.startsWith('gemini-2.5') && { thinkingConfig: { thinkingBudget: 0 } })
      }
    });

    const res = await fetch(ENDPOINTS.gemini(model), {
      method: 'POST',
      // Chave no header, não na URL: não vaza em log de proxy nem em histórico.
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body
    });
    if (!res.ok) throw await readError(res, 'Gemini');

    const data = await res.json();
    const text = stripTags(data.candidates?.[0]?.content?.parts?.[0]?.text || '');
    if (!text) throw new Error('Nenhuma resposta retornada do Gemini.');
    // Devolveu o prompt em vez do ditado: tenta o próximo modelo.
    if (leaksPrompt(text)) throw new Error('Gemini repetiu as instruções em vez do ditado.');
    return { text, model };
  });
}

/** Whisper (OpenAI ou Groq) → texto cru. response_format=text evita o envelope JSON. */
async function transcribeWhisper({ endpoint, apiKey, model, buffer, audioType, label }) {
  const formData = new FormData();
  formData.append('file', new Blob([buffer], { type: audioType || 'audio/webm' }), 'audio.webm');
  formData.append('model', model);
  formData.append('language', 'pt');
  formData.append('response_format', 'text');

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData
  });
  if (!res.ok) throw await readError(res, `${label} Whisper`);
  return (await res.text()).trim();
}

/**
 * Refino textual. Instrução no `system`, transcrição sozinha no `user` entre
 * tags: colados numa mensagem só, o modelo não sabia onde acabava a ordem e
 * começava a fala (e no modo Prompt reescrevia as próprias instruções).
 */
async function refineText({ endpoint, apiKey, model, mode, rawText, vocabulary, label }) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: textPrompt(mode, vocabulary) },
        { role: 'user', content: wrapTranscript(rawText) }
      ],
      temperature: TEMPERATURE,
      max_tokens: maxOutputTokens(mode),
      // gpt-oss raciocina antes de responder: esforço baixo evita gastar max_tokens e voltar vazio.
      ...(model.includes('gpt-oss') && { reasoning_effort: 'low' })
    })
  });
  if (!res.ok) throw await readError(res, label);
  const data = await res.json();
  const text = stripTags(data.choices?.[0]?.message?.content || '');
  if (!text) throw new Error(`Nenhuma resposta retornada de ${label}.`);
  if (leaksPrompt(text, rawText)) throw new Error(`${label} repetiu as instruções em vez do ditado.`);
  return { text, model };
}

/**
 * Refino do texto cru. Modo Literal não passa por IA. Se o refino falhar em todos
 * os modelos (ou não houver modelo, como no motor local sem Ollama), aplica os
 * modos por regras (src/cleanup.js): o ditado não se perde e ainda sai formatado.
 */
async function refineOrClean({ textModels, endpoint, apiKey, mode, rawText, vocabulary, label }) {
  if (mode === 'literal') return { text: rawText, model: 'whisper' };
  try {
    return await withFallback(textModels, `${label} texto`, (model) =>
      refineText({ endpoint, apiKey, model, mode, rawText, vocabulary, label })
    );
  } catch (err) {
    console.error(`Refino ${label} falhou, usando regras:`, err.message);
    return { text: cleanup(rawText, mode), model: 'regras' };
  }
}

/**
 * Whisper → refino. Whisper vazio vira erro (sem fala não há o que refinar: era
 * assim que o prompt sozinho chegava ao modelo e voltava reescrito).
 */
async function transcribeAndRefine({ whisperModels, textModels, endpoints, apiKey, mode, base64Audio, audioType, vocabulary, label }) {
  const buffer = Buffer.from(base64Audio, 'base64');

  const rawText = await withFallback(whisperModels, `${label} Whisper`, (model) =>
    transcribeWhisper({ endpoint: endpoints.whisper, apiKey, model, buffer, audioType, label })
  );
  if (!rawText) throw new Error('Nenhuma fala reconhecida.');

  return refineOrClean({ textModels, endpoint: endpoints.text, apiKey, mode, rawText, vocabulary, label });
}

// ─── Motor local (grátis, offline) ─────────────────────────────
const LOCAL_BOOT_MS = 120000; // 1ª carga do modelo na GPU leva ~10 s; folga para PC lento
let localProc = null;
let localStarting = null;
let reportLocalState = () => {};

/** Recebe 'baixando' / 'carregando' enquanto o ditado espera o motor, e null quando a espera acaba. */
function onLocalState(listener) {
  reportLocalState = listener;
}

/** 'pronto', 'baixando' ou 'carregando' (motor no ar, modelo subindo); null se nada responde na porta. */
async function localState() {
  try {
    const res = await fetch(`${ENDPOINTS.local.whisper}/health`);
    if (res.ok) return 'pronto';
    return (await res.json().catch(() => ({}))).estado || 'carregando';
  } catch {
    return null;
  }
}

/** Sobe local/servidor.py se não estiver no ar e espera o modelo carregar. Chamadas simultâneas esperam a mesma subida. */
function ensureLocalServer() {
  localStarting ??= (async () => {
    let state = await localState();
    if (state === 'pronto') return;
    let spawnError = null;
    // Motor que já responde (ainda baixando ou carregando) não ganha um segundo: ele brigaria pela porta.
    if (state === null && (!localProc || localProc.exitCode !== null)) {
      // Empacotado, o script vai em resources/local (extraResources); em dev, na raiz do projeto.
      const base = __dirname.includes('app.asar') ? process.resourcesPath : path.join(__dirname, '..');
      const logFd = fs.openSync(path.join(os.tmpdir(), 'dictaflow-local.log'), 'a');
      localProc = spawn(process.platform === 'win32' ? 'pythonw' : 'python3', [path.join(base, 'local', 'servidor.py')], {
        windowsHide: true,
        stdio: ['ignore', logFd, logFd],
        env: { ...process.env, DICTAFLOW_MODEL: MODELS.local.whisper[0] }
      });
      localProc.on('error', (err) => { spawnError = err; });
    }
    let shown = null;
    for (let deadline = Date.now() + LOCAL_BOOT_MS; Date.now() < deadline;) {
      state = await localState();
      if (state === 'pronto') return;
      if ((state || 'carregando') !== shown) reportLocalState(shown = state || 'carregando');
      // Modelo sumido do PC = 1,5 GB pela internet: pode passar de 2 min, então o prazo só corre depois do download.
      if (state === 'baixando') deadline = Date.now() + LOCAL_BOOT_MS;
      if (state === null && (spawnError || !localProc || localProc.exitCode !== null)) {
        throw new Error('Motor local não abriu. Instale Python e ffmpeg e rode: pip install faster-whisper (passo a passo no README; log em %TEMP%\\dictaflow-local.log)');
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error('Motor local ainda carregando. Tente de novo em instantes.');
  })().finally(() => {
    localStarting = null;
    reportLocalState(null);
  });
  return localStarting;
}

function stopLocalServer() {
  if (localProc && localProc.exitCode === null) localProc.kill();
}

async function callLocal({ mode, base64Audio, audioType, vocabulary }) {
  await ensureLocalServer();
  const res = await fetch(`${ENDPOINTS.local.whisper}/transcribe`, {
    method: 'POST',
    headers: {
      'Content-Type': audioType || 'audio/webm',
      'X-Vocab': encodeURIComponent(vocabularyTerms(vocabulary).join(', '))
    },
    body: Buffer.from(base64Audio, 'base64')
  });
  if (!res.ok) throw new Error(`Motor local: ${(await res.text()) || `HTTP ${res.status}`}`);
  const rawText = (await res.text()).trim();
  if (!rawText) throw new Error('Nenhuma fala reconhecida.');

  return refineOrClean({
    textModels: MODELS.local.text, endpoint: ENDPOINTS.local.text, apiKey: 'ollama',
    mode, rawText, vocabulary, label: 'Ollama'
  });
}

async function callOpenAi({ apiKey, mode, base64Audio, audioType, vocabulary }) {
  if (!apiKey) throw new Error('Chave API da OpenAI não informada.');
  return transcribeAndRefine({
    whisperModels: MODELS.openai.whisper, textModels: MODELS.openai.text, endpoints: ENDPOINTS.openai,
    apiKey, mode, base64Audio, audioType, vocabulary, label: 'OpenAI'
  });
}

async function callGroq({ apiKey, mode, base64Audio, audioType, vocabulary }) {
  if (!apiKey) throw new Error('Chave API da Groq não informada.');
  return transcribeAndRefine({
    whisperModels: MODELS.groq.whisper, textModels: MODELS.groq.text, endpoints: ENDPOINTS.groq,
    apiKey, mode, base64Audio, audioType, vocabulary, label: 'Groq'
  });
}

/** Despacha para o provedor certo. Lança erro em vez de retornar `success:false`
 *  (o handler do main decide o envelope de resposta). */
async function callProvider({ provider, apiKey, mode, base64Audio, audioType, vocabulary }) {
  switch (provider) {
    case 'local': return callLocal({ mode, base64Audio, audioType, vocabulary });
    case 'gemini': return callGemini({ apiKey, mode, base64Audio, audioType, vocabulary });
    case 'openai': return callOpenAi({ apiKey, mode, base64Audio, audioType, vocabulary });
    case 'groq': return callGroq({ apiKey, mode, base64Audio, audioType, vocabulary });
    default: throw new Error('Provedor desconhecido.');
  }
}

module.exports = { callProvider, ensureLocalServer, stopLocalServer, onLocalState, MODELS, TEMPERATURE };
