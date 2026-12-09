<p align="center">
  <img src="src/assets/banner.jpg" alt="DictaFlow Banner" width="100%">
</p>

# 🎙️ DictaFlow


DictaFlow é um aplicativo desktop de ditado por voz inteligente e minimalista. Ele ouve a sua fala, processa o áudio através de modelos avançados de Inteligência Artificial para corrigir imperfeições (gagueiras, erros de concordância, repetições) e **digita/injeta o resultado formatado diretamente no campo em que seu cursor estava ativo**.

Uma barrinha preta discreta fica no rodapé da tela. Aperte `Ctrl + Alt + D` (ou clique nela), fale e aperte de novo: a onda acompanha sua voz e o texto aparece onde está o cursor. A janela principal, em papel creme, guarda o histórico, o dicionário, os modos e as configurações.

---

## ✨ Funcionalidades principais

- **Motor Local grátis (padrão)**: Whisper `large-v3-turbo` roda no seu PC (GPU NVIDIA ou CPU), sem chave, sem internet e sem custo. Medido: 97,6% de acerto em pt-BR, ~0,5 s por frase numa RTX 5050. O app sobe o motor sozinho ao abrir e fecha ao sair. Sem Ollama, os modos usam regras (`src/cleanup.js`); com [Ollama](https://ollama.com) + `ollama pull qwen2.5:7b`, passam a usar IA local automaticamente.
- **Modos de Transcrição Inteligente**:
  - **Literal**: Exatamente o que o Whisper ouviu, sem IA (o mais rápido).
  - **Lista**: Cada ideia vira um tópico `- `.
  - **Geral**: Correção inteligente de vícios de linguagem mantendo o texto natural.
  - **E-mail**: Formatação corporativa e elegante ideal para mensagens formais.
  - **WhatsApp**: Mensagens em tom amigável e casual.
  - **Programação**: Transforma a fala em especificações estruturadas em Markdown (requisitos, comportamento esperado, critérios de aceite).
  - **Prompt IA**: Converte sua voz diretamente em instruções estruturadas otimizadas para LLMs.
- **Ditado, não assistente**: O que você fala é sempre escrito, nunca respondido. Se você dita uma pergunta ou um pedido ("cria um site…"), sai a pergunta/o pedido revisado, não a resposta. Se a IA devolver as próprias instruções, o app troca de modelo ou entrega a transcrição crua.
- **Vocabulário pronto**: Termos de tecnologia (Claude, Supabase, Vercel, deploy, commit…) já vêm configurados. O campo Vocabulário é só para nomes e siglas seus.
- **Injeção Rápida de Texto**: Insere instantaneamente o texto gerado na janela ativa usando scripts ultra rápidos de simulação de área de transferência (VBScript).
- **Histórico Local**: Ditados agrupados por dia (Hoje, Ontem…), com busca e botão de copiar, mais o total de palavras e ditados.
- **Barrinha flutuante**: Pílula preta mínima acima da barra de tarefas. Passe o mouse para ver o atalho; durante a gravação ela mostra a onda da sua voz ao vivo, o botão de descartar e o de parar. Botão direito nela abre a janela principal.
- **Nunca rouba o foco**: A barrinha é uma janela não-focável. O cursor continua no campo onde você estava digitando, então o texto cai no lugar certo.
- **Janela principal**: Menu lateral com Início, Dicionário, Modos e Configurações. Fechar só esconde: o app continua no ícone da bandeja (botão direito > Sair para fechar de vez).
- **Teclas de Atalho Globais**:
  | Atalho | Ação |
  |---|---|
  | `Ctrl + Alt + D` (ou `Ctrl + Win + Espaço`) | Começa a gravar; pressione de novo para finalizar |
  | `Esc` (durante a gravação) | Descarta o áudio sem transcrever |
  | `Ctrl + Alt + P` | Abre/fecha a janela principal |
- **Provedores de IA flexíveis**: **Local (grátis, padrão)**, ou chaves de API do **Google Gemini**, **OpenAI** (Whisper + GPT) e **Groq** (Whisper + LLaMA).
- **Instância Única**: Prevenção automática de múltiplas janelas abertas simultaneamente.

---

## 🚀 Como Executar o Projeto

Se você quiser rodar o projeto localmente em modo de desenvolvimento ou empacotar o executável, siga os passos abaixo.

### Pré-requisitos
- [Node.js](https://nodejs.org/) instalado.
- Motor Local: Python 3.10+ e ffmpeg no PATH, depois `pip install -r local/requirements.txt` (baixa ~1,5 GB; o modelo, ~1,6 GB, vem no 1º uso). Log do motor: `%TEMP%\dictaflow-local.log`.
- Ou chave de API de algum provedor pago (Gemini, OpenAI ou Groq).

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
