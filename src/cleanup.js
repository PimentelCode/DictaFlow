/**
 * Modos sem IA: limpeza por regras do texto cru do Whisper (CommonJS, Node puro).
 * Usado quando não há modelo de texto (motor local sem Ollama) ou quando o refino falha.
 * shortcut: regras não reescrevem frases nem tratam autocorreção ("não, quer dizer…");
 * para isso, instalar o Ollama: src/ai.js passa a usá-lo sozinho.
 */

// \b não funciona com acento: delimita palavra por "não é letra/número".
const word = (alts) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${alts})(?![\\p{L}\\p{N}])`, 'giu');

const FILLERS = word('né|hum+|hm+|ahn+|ah+|eh+|hã+|uhum|tipo assim');
const TIPO_FILLER = /(?<![\p{L}\p{N}])tipo,\s*/giu; // "tipo," é vício; "tipo de arquivo" não
const REPEATED = /(?<![\p{L}\p{N}])([\p{L}\p{N}]+)(?:\s+\1)+(?![\p{L}\p{N}])/giu; // "eu eu" → "eu"

const FORMAL = [
  ['pra', 'para'], ['pras', 'para as'], ['pro', 'para o'], ['pros', 'para os'],
  ['tá', 'está'], ['tô', 'estou'], ['tava', 'estava'], ['cê', 'você'],
  ['num', 'em um'], ['numa', 'em uma'], ['vamo', 'vamos'], ['tamo', 'estamos']
].map(([from, to]) => [word(from), to]);

const GREETING = /^(olá|oi|bom dia|boa tarde|boa noite|prezad[oa]s?|caro|cara)(?![\p{L}])/iu;
const CLOSING = /^(obrigad[oa]|abraços?|atenciosamente|att|grat[oa]|até mais|valeu)(?![\p{L}])/iu;
const CODE_TOKEN = /(?<![`\p{L}])([\w-]+\.(?:js|jsx|ts|tsx|py|json|md|css|html|sql|ya?ml|env)|\w+\(\))(?![`\p{L}])/gu;

const upperFirst = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function tidy(text) {
  return text
    .replace(/\s+([,.;:!?])/g, '$1') // espaço antes de pontuação
    .replace(/([,;:])(?:\s*[,;:])+/g, '$1') // vírgulas seguidas
    .replace(/,\s*([.!?])/g, '$1') // ", ." → "."
    .replace(/^[\s,;:.]+/, '') // pontuação órfã no começo
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/(^|[.!?]\s+)(\p{Ll})/gu, (m, before, c) => before + c.toUpperCase())
    .trim()
    .replace(/([\p{L}\p{N}])$/u, '$1.'); // Whisper às vezes esquece o ponto final
}

function formalize(text) {
  return FORMAL.reduce(
    (t, [re, to]) => t.replace(re, (m) => (m[0] === m[0].toUpperCase() ? upperFirst(to) : to)),
    text
  );
}

const sentences = (text) => text.split(/(?<=[.!?…])\s+/u).filter(Boolean);

function email(text) {
  const parts = sentences(text);
  const greeting = parts.length > 1 && GREETING.test(parts[0]) ? parts.shift().replace(/\.$/, ',') : 'Olá,';
  const closing = parts.length > 1 && CLOSING.test(parts[parts.length - 1]) ? parts.pop() : 'Atenciosamente,';
  const paragraphs = [];
  for (let i = 0; i < parts.length; i += 2) paragraphs.push(parts.slice(i, i + 2).join(' '));
  return [greeting, ...paragraphs, closing].join('\n\n');
}

function list(text) {
  let items = sentences(text);
  if (items.length === 1) items = text.split(/,\s*/); // "pão, leite, ovos" ditado de uma vez
  return items
    .map((s) => s.replace(/[.;,]+$/, '').trim())
    .filter(Boolean)
    .map((s) => `- ${upperFirst(s)}`)
    .join('\n');
}

/** Texto cru do Whisper → texto no formato do modo, só com regras. */
function cleanup(raw, mode) {
  const text = String(raw || '').trim();
  if (mode === 'literal') return text;
  const clean = tidy(text.replace(TIPO_FILLER, '').replace(FILLERS, '').replace(REPEATED, '$1'));
  if (mode === 'general' || !mode) return clean;
  if (mode === 'casual') return clean.replace(/\.$/, ''); // WhatsApp: sem ponto final
  const formal = tidy(formalize(clean));
  if (mode === 'professional') return email(formal);
  if (mode === 'list') return list(formal);
  if (mode === 'programming') return formal.replace(CODE_TOKEN, '`$1`');
  return formal; // prompt e modos sem regra própria
}

module.exports = { cleanup };
