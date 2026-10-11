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

const { audioPrompt, textPrompt, maxOutputTokens, wrapTranscript, stripTags, leaksPrompt } = require('./prompts');

const TEMPERATURE = 0.1;
const TOP_P = 0.9;

// Listas ordenadas de fallback. IDs são "melhor esforço": atualizáveis sem mexer
// na lógica de chamada. Gemini cobre contas sem acesso ao modelo principal.
// Fonte única em models.json: o painel IA (DictaApp.jsx) lê o mesmo arquivo.
const MODELS = require('./models.json');

const ENDPOINTS = {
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
 * Whisper → refino. Whisper vazio vira erro (sem fala não há o que refinar: era
 * assim que o prompt sozinho chegava ao modelo e voltava reescrito). Se o refino
 * falhar em todos os modelos, entrega a transcrição crua: o ditado não se perde.
 */
async function transcribeAndRefine({ whisperModels, textModels, endpoints, apiKey, mode, base64Audio, audioType, vocabulary, label }) {
  const buffer = Buffer.from(base64Audio, 'base64');

  const rawText = await withFallback(whisperModels, `${label} Whisper`, (model) =>
    transcribeWhisper({ endpoint: endpoints.whisper, apiKey, model, buffer, audioType, label })
  );
  if (!rawText) throw new Error('Nenhuma fala reconhecida.');

  try {
    return await withFallback(textModels, `${label} texto`, (model) =>
      refineText({ endpoint: endpoints.text, apiKey, model, mode, rawText, vocabulary, label })
    );
  } catch (err) {
    console.error(`Refino ${label} falhou, entregando transcrição crua:`, err.message);
    return { text: rawText, model: 'whisper' };
  }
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
    case 'gemini': return callGemini({ apiKey, mode, base64Audio, audioType, vocabulary });
    case 'openai': return callOpenAi({ apiKey, mode, base64Audio, audioType, vocabulary });
    case 'groq': return callGroq({ apiKey, mode, base64Audio, audioType, vocabulary });
    default: throw new Error('Provedor desconhecido.');
  }
}

module.exports = { callProvider, MODELS, TEMPERATURE };
