import MODELS from './models.json';

// Modos e provedores, lidos pela pílula e pela janela principal.
export const MODES = [
  { id: 'literal', label: 'Literal', desc: 'Palavra por palavra, do jeito que você falou.' },
  { id: 'general', label: 'Geral', desc: 'Tira “né”, “tipo” e repetições, e arruma a pontuação.' },
  { id: 'professional', label: 'E-mail', desc: 'Texto formal, com saudação e despedida.' },
  { id: 'casual', label: 'WhatsApp', desc: 'Leve e direto, sem ponto final.' },
  { id: 'list', label: 'Lista', desc: 'Cada ideia vira um tópico.' },
  { id: 'programming', label: 'Código', desc: 'Arquivos e funções entre crases.' },
  { id: 'prompt', label: 'Prompt', desc: 'Instrução clara para mandar a uma IA.' }
];

// Modelo exibido = primário de cada lista em src/models.json (a mesma que src/ai.js usa).
export const PROVIDERS = [
  { id: 'local', label: 'Local', model: `Whisper ${MODELS.local.whisper[0]}, no seu computador. Grátis e sem chave.` },
  { id: 'gemini', label: 'Gemini', model: MODELS.gemini[0], placeholder: 'AIzaSy…', keyUrl: 'aistudio.google.com/apikey' },
  { id: 'openai', label: 'OpenAI', model: `${MODELS.openai.whisper[0]} + ${MODELS.openai.text[0]}`, placeholder: 'sk-proj-…', keyUrl: 'platform.openai.com/api-keys' },
  { id: 'groq', label: 'Groq', model: `${MODELS.groq.whisper[0]} + ${MODELS.groq.text[0]}`, placeholder: 'gsk_…', keyUrl: 'console.groq.com/keys' }
];

export const modeLabel = (id) => (MODES.find((m) => m.id === id) || MODES[1]).label;
export const providerOf = (id) => PROVIDERS.find((p) => p.id === id) || PROVIDERS[0];
