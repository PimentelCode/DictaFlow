<p align="center">
  <img src="src/assets/banner.jpg" alt="DictaFlow Banner" width="100%">
</p>

# 🎙️ DictaFlow

DictaFlow é um app desktop de ditado por voz com IA. Você fala, ele limpa a fala (gagueira, "né", "tipo", repetições, concordância), formata no estilo escolhido e **cola o texto direto no campo onde está o seu cursor**.

O app não fica na tela: ele vive como atalho de teclado. Aperte `Ctrl + Alt + D`, uma pílula translúcida aparece já gravando; quando o texto é colado, ela some sozinha. Nenhum ícone na barra de tarefas, nenhuma notificação, nenhum roubo de foco.

---

## ✨ Funcionalidades

### Modos de escrita
Troque clicando no nome do modo na pílula ou no painel (`Ctrl + Alt + P`). Cada modo já vem configurado, sem precisar ajustar nada.

| Modo | O que sai |
|---|---|
| **Geral** | Texto fiel à fala, limpo e pontuado. Quando você se corrige ("não, quer dizer…"), fica só a versão final. |
| **E-mail** | E-mail profissional: saudação curta, parágrafos curtos, fechamento "Atenciosamente,". Não inventa nome nem assinatura. |
| **WhatsApp** | Mensagem natural e curta, sem formalidade, sem Markdown. |
| **Código** | Spec técnica em Markdown (Título, Problema, Objetivo, Requisitos, Critérios de Aceite), só com as seções que você falou. |
| **Prompt** | Prompt pronto para outro assistente de IA (Claude, ChatGPT…), no imperativo, com objetivo, contexto e requisitos em tópicos. |

### Ditado, não assistente
O que você fala é **sempre escrito, nunca respondido**. Se você dita uma pergunta ou um pedido ("cria um site de padaria…"), sai a pergunta ou o pedido revisado, e não a resposta nem o site. Se a IA devolver as próprias instruções em vez do seu texto, o app detecta, tenta outro modelo e, em último caso, entrega a transcrição sem revisão. O ditado nunca se perde.

### Vocabulário pronto
Termos de tecnologia que a transcrição costuma errar (Claude, Claude Code, Supabase, Vercel, Next.js, deploy, commit, pull request…) já vêm configurados. O campo **Vocabulário** do painel é opcional, só para nomes e siglas seus (cliente, empresa, CNPJ).

### O resto
- **Invisível até ser chamado**: fora da barra de tarefas, do Alt+Tab e das notificações.
- **Nunca rouba o foco**: a pílula não recebe foco, então o texto cai no campo certo.
- **Aparece onde você está**: no monitor em que está o mouse, acima da barra de tarefas.
- **Não gasta API à toa**: silêncio é detectado no próprio computador e nem é enviado. `Esc` descarta a gravação. Gravação para sozinha em 2 minutos.
- **Histórico local**: últimos 50 ditados, com copiar, colar de novo e limpar (com "Desfazer").
- **Configuração salva sozinha**: sem botão Salvar.
- **4 cores de destaque**: Violeta, Esmeralda, Oceano e Mono.
- **Instância única**: abrir o app de novo só dispara a gravação no que já está rodando.

### Atalhos

| Atalho | Ação |
|---|---|
| `Ctrl + Alt + D` (ou `Ctrl + Win + Espaço`) | Mostra a pílula e começa a gravar; aperte de novo para finalizar |
| `Esc` (durante a gravação) | Descarta o áudio sem chamar a API |
| `Ctrl + Alt + P` | Abre/fecha o painel (IA, Histórico, Tema) |

---

## 🤖 Provedores de IA

Você usa a sua própria chave. Se um modelo falhar (fora do ar, sem acesso, limite), o app tenta o próximo da lista sozinho.

| Provedor | Como funciona | Modelos (em ordem de tentativa) | Onde criar a chave |
|---|---|---|---|
| **Google Gemini** (recomendado) | Áudio direto para o modelo, uma chamada só | `gemini-2.5-flash` → `gemini-2.5-flash-lite` → `gemini-2.0-flash-lite` | aistudio.google.com/apikey |
| **OpenAI** | Whisper transcreve, GPT revisa | `whisper-1` + `gpt-4.1-mini` → `gpt-4o-mini` | platform.openai.com/api-keys |
| **Groq** | Whisper transcreve, GPT-OSS revisa | `whisper-large-v3-turbo` + `openai/gpt-oss-20b` → `openai/gpt-oss-120b` | console.groq.com/keys |

A lista de modelos fica em [`src/models.json`](src/models.json). Dá para trocar sem mexer no código.

---

## 📥 Instalar e usar

1. Gere o instalador (veja abaixo) e rode `dist-electron/DictaFlow Setup <versão>.exe`. Ele instala sem perguntas e cria atalho.
2. Aperte `Ctrl + Alt + P`, escolha o provedor e cole a chave de API.
3. Clique no campo onde quer o texto, aperte `Ctrl + Alt + D`, fale e aperte de novo.

> A colagem automática usa VBScript e funciona no **Windows**. Em outros sistemas o texto vai para a área de transferência e você cola com `Ctrl + V`.

---

## 🚀 Desenvolvimento

### Pré-requisitos
- [Node.js](https://nodejs.org/)
- Chave de API de um provedor (Gemini, OpenAI ou Groq)

### Clonar e instalar
```bash
git clone https://github.com/PimentelCode/DictaFlow.git
cd DictaFlow
npm install
```

### Rodar em desenvolvimento
```bash
# Terminal 1: servidor Vite do React
npm run dev

# Terminal 2: janela do Electron (carrega http://localhost:5173)
npm run electron:dev
```

### Gerar o instalador (.exe)
```bash
npm run package
```
Gera `dist-electron/DictaFlow Setup <versão>.exe` (NSIS). Depois de instalado, abre em ~1 s.

> Não volte para o alvo `portable`: ele descompacta ~260 MB na pasta Temp a cada abertura (~7 s de espera).

### Testes
```bash
npm run test:unit
```
Testa os prompts (regras por modo, vocabulário, trava contra responder o ditado, detecção de prompt vazado) e as chamadas de IA com `fetch` simulado (fallback de modelo, Whisper vazio, transcrição separada da instrução). Não usa chave real.

### Estrutura

```
src/
├── main.js              # Processo principal: janela, atalhos globais, colagem, chamada de IA
├── preload.js           # Ponte segura main ↔ interface (window.api)
├── ai.js                # Chamadas a Gemini/OpenAI/Groq com fallback de modelo
├── prompts.js           # Prompts por modo, vocabulário pronto, detecção de prompt vazado
├── models.json          # Lista de modelos por provedor (usada pelo ai.js e pelo painel)
├── renderer.jsx         # Entrada do React
├── index.css            # Visual (pílula, painel, temas)
├── components/          # DictaApp (pílula + painel), HistoryPane, Icons
└── hooks/               # Gravação de áudio, configurações, histórico
tests/unit.test.js       # Testes de unidade (Node puro)
```

---

## 🛠️ Tecnologias

- **Desktop**: [Electron](https://www.electronjs.org/)
- **Interface**: [React](https://react.dev/) + [Vite](https://vite.dev/)
- **Estilo**: CSS puro (vidro escuro, animação de onda durante a gravação), fonte Outfit empacotada no app
- **Empacotamento**: [electron-builder](https://www.electron.build/) (instalador NSIS)

---

## 🔒 Privacidade e Segurança

- Chaves de API, configurações e histórico ficam só no seu computador (`localStorage` do app).
- O áudio vai direto do seu computador para o provedor que você escolheu. Não existe servidor intermediário e nada é coletado.
- A chave do Gemini vai no cabeçalho da requisição, nunca na URL.
- Gravação em silêncio não sai do computador.

---
Feito para escrever na velocidade da fala. 🎙️✨
