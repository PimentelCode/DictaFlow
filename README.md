<p align="center">
  <img src="src/assets/banner.jpg" alt="DictaFlow Banner" width="100%">
</p>

# 🎙️ DictaFlow


DictaFlow é um aplicativo desktop de ditado por voz inteligente e minimalista. Ele ouve a sua fala, processa o áudio através de modelos avançados de Inteligência Artificial para corrigir imperfeições (gagueiras, erros de concordância, repetições) e **digita/injeta o resultado formatado diretamente no campo em que seu cursor estava ativo**.

O app não fica na tela: ele vive como atalho de teclado. Aperte `Ctrl + Alt + D` e um HUD translúcido (**glassmorphic dark mode**) aparece já gravando; quando o texto é colado, ele some sozinho. Nenhum ícone na barra de tarefas, nenhuma notificação, nenhum roubo de foco.

---

## ✨ Funcionalidades principais

- **Modos de Transcrição Inteligente**:
  - **Geral**: Correção inteligente de vícios de linguagem mantendo o texto natural.
  - **E-mail**: Formatação corporativa e elegante ideal para mensagens formais.
  - **WhatsApp**: Mensagens em tom amigável e casual.
  - **Programação**: Transforma a fala em especificações estruturadas em Markdown (requisitos, comportamento esperado, critérios de aceite).
  - **Prompt IA**: Converte sua voz diretamente em instruções estruturadas otimizadas para LLMs.
- **Ditado, não assistente**: O que você fala é sempre escrito, nunca respondido. Se você dita uma pergunta ou um pedido ("cria um site…"), sai a pergunta/o pedido revisado, não a resposta. Se a IA devolver as próprias instruções, o app troca de modelo ou entrega a transcrição crua.
- **Vocabulário pronto**: Termos de tecnologia (Claude, Supabase, Vercel, deploy, commit…) já vêm configurados. O campo Vocabulário é só para nomes e siglas seus.
- **Injeção Rápida de Texto**: Insere instantaneamente o texto gerado na janela ativa usando scripts ultra rápidos de simulação de área de transferência (VBScript).
- **Histórico Local**: Veja os ditados recentes gerados, com botões rápidos para copiar ou injetar/colar novamente.
- **Invisível até ser chamado**: O app não tem janela permanente, não aparece na barra de tarefas, no Alt+Tab, na busca do Windows nem em notificações. Ele existe só como atalho de teclado — o HUD surge ao gravar e desaparece sozinho quando o texto é entregue.
- **Nunca rouba o foco**: O HUD é uma janela não-focável. O cursor continua no campo onde você estava digitando, então a injeção do texto acerta o destino certo sem piscar janela.
- **Teclas de Atalho Globais**:
  | Atalho | Ação |
  |---|---|
  | `Ctrl + Alt + D` (ou `Ctrl + Win + Espaço`) | Mostra o HUD e começa a gravar; pressione de novo para finalizar |
  | `Esc` (durante a gravação) | Descarta o áudio sem chamar a API — não gasta crédito |
  | `Ctrl + Alt + P` | Abre/fecha o painel de configurações, histórico e tema |
- **Design Premium**: Interface minimalista com 4 opções de temas visuais (Neon Violet, Emerald Cyber, Ocean Blue e Monochrome).
- **Provedores de IA flexíveis**: Suporta integração direta com chaves de API do **Google Gemini (recomendado)**, **OpenAI** (Whisper + GPT) e **Groq** (Whisper + LLaMA).
- **Instância Única**: Prevenção automática de múltiplas janelas abertas simultaneamente.

---

## 🚀 Como Executar o Projeto

Se você quiser rodar o projeto localmente em modo de desenvolvimento ou empacotar o executável, siga os passos abaixo.

### Pré-requisitos
- [Node.js](https://nodejs.org/) instalado.
- Chave de API de algum provedor suportado (Gemini, OpenAI ou Groq).

### 1. Clonar o repositório
```bash
git clone https://github.com/PimentelCode/DictaFlow.git
cd DictaFlow
```

### 2. Instalar dependências
```bash
npm install
```

### 3. Rodar em desenvolvimento
```bash
# Inicie o servidor Vite para o React
npm run dev

# (Em outro terminal) Inicie a janela do Electron
npm run electron:dev
```

### 4. Gerar o instalador (.exe)
Gera `dist-electron/DictaFlow Setup <versão>.exe`. Instala uma vez (sem perguntas) e depois abre em ~1 s:
```bash
npm run package
```
> Não use o alvo `portable`: ele descompacta ~260 MB na pasta Temp a cada abertura (~7 s de espera).

### 5. Testes
```bash
npm run test:unit
```

---

## 🛠️ Tecnologias Utilizadas

- **Framework Desktop**: [Electron](https://www.electronjs.org/)
- **Frontend**: [React.js](https://react.dev/) + [Vite](https://vite.dev/)
- **Estilização**: Vanilla CSS (Design personalizado com efeitos de glassmorphism e animações wave para áudio)
- **Compilador**: [Electron Builder](https://www.electron.build/)

---

## 🔒 Privacidade e Segurança
Todas as suas chaves de API e o histórico de textos transcritos são salvos estritamente de maneira local no `localStorage` do seu computador. O aplicativo se conecta diretamente aos endpoints oficiais dos provedores escolhidos e não coleta ou envia nenhuma informação para servidores terceiros.

---
Desenvolvido com carinho para melhorar a produtividade através de comandos de voz inteligentes. 🎙️✨
