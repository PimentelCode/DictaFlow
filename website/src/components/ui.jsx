export const DOWNLOAD_URL = 'https://github.com/PimentelCode/DictaFlow/releases/latest/download/DictaFlow-Setup.exe';
export const GITHUB_URL = 'https://github.com/PimentelCode/DictaFlow';

const svg = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

export const DownloadIcon = () => (
  <svg {...svg}><path d="M12 4v11" /><path d="m7 10.5 5 5 5-5" /><path d="M5 19.5h14" /></svg>
);
export const CopyIcon = () => (
  <svg {...svg} width={16} height={16}><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" /></svg>
);
export const CheckIcon = ({ size = 16 }) => (
  <svg {...svg} width={size} height={size}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);
export const ArrowDown = () => (
  <svg {...svg}><path d="M12 5v14" /><path d="m6.5 13.5 5.5 5.5 5.5-5.5" /></svg>
);
export const GithubIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2.2Z" />
  </svg>
);

export function Keys({ keys }) {
  return (
    <span className="keys">
      {keys.map((k) => <kbd key={k}>{k}</kbd>)}
    </span>
  );
}

// Mesmo desenho da barrinha do app: 9 barras, a do meio mais alta.
const BAR_SHAPE = [0.42, 0.58, 0.76, 0.9, 1, 0.9, 0.76, 0.58, 0.42];
export function Bars() {
  return (
    <span className="bars" aria-hidden="true">
      {BAR_SHAPE.map((s, i) => <i key={i} style={{ '--s': s, '--i': i }} />)}
    </span>
  );
}

// Texto com `trechos` entre crases vira <code>, como o modo Código entrega.
export function RichText({ text }) {
  return text.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));
}
