<p align="center">
  <img src="docs/images/banner.png" alt="DictaFlow: fale e o texto aparece no cursor" width="100%">
</p>

<p align="center">
  <a href="https://github.com/PimentelCode/DictaFlow/releases/latest"><img src="https://img.shields.io/github/v/release/PimentelCode/DictaFlow?label=baixar&color=1a1a1a" alt="Última versão"></a>
  <img src="https://img.shields.io/badge/Windows-10%20%7C%2011-1a1a1a" alt="Windows 10 e 11">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-MIT-1a1a1a" alt="Licença MIT"></a>
  <a href="https://dictaflow-v2.vercel.app"><img src="https://img.shields.io/badge/site-dictaflow-1a1a1a" alt="Site"></a>
</p>

# DictaFlow

Ditado por voz para o Windows, grátis e de código aberto. Clique em qualquer campo de texto, aperte `Ctrl + Alt + D`, fale e aperte de novo: o texto aparece onde está o cursor, já sem "né", "tipo" e repetições.

A transcrição roda **no seu computador** com o Whisper `large-v3-turbo`. Não precisa de chave de API, não tem mensalidade e o áudio não sai da sua máquina. Num teste com voz sintética em português, acertou **97,6%** das palavras, em cerca de meio segundo por frase numa placa NVIDIA.

---

## Como é

Uma barrinha preta fica no rodapé da tela. Passe o mouse para ver o atalho; enquanto você fala, ela mostra a onda da sua voz ao vivo.

<p align="center">
  <img src="docs/images/pilula-hover.png" alt="Barrinha com o atalho" width="45%">
  <img src="docs/images/pilula-gravando.png" alt="Barrinha gravando, com a onda da voz" width="45%">
</p>

A janela principal guarda tudo o que você ditou e as configurações.

| Início | Modos |
|---|---|
| ![Início com totais e histórico](docs/images/hub-inicio.png) | ![Os sete modos](docs/images/hub-modos.png) |
| **Dicionário** | **Configurações** |
| ![Dicionário de termos](docs/images/hub-dicionario.png) | ![Configurações e atalhos](docs/images/hub-configuracoes.png) |

## O que ele faz

- **Cola no cursor.** O texto vai direto para o campo onde você estava, em qualquer programa. A barrinha nunca rouba o foco.
- **Sete modos.** Escolha como o texto sai (veja a tabela abaixo).
- **Dicionário.** Ensine nomes, siglas e palavras suas. Termos de tecnologia (Claude, Supabase, deploy, commit…) já vêm prontos.
- **Histórico por dia**, com busca e botão de copiar, mais o total de palavras ditadas.
- **Descartar sem custo.** `Esc` durante a gravação joga o áudio fora.
- **Silêncio não vira texto.** Se não houver voz, nada é transcrito.
- **Fica na bandeja.** Fechar a janela só esconde; a barrinha continua disponível.

### Modos

| Modo | O que sai |
|---|---|
| Literal | Palavra por palavra, do jeito que você falou |
| Geral | Tira vícios de fala e repetições, arruma a pontuação |
| E-mail | Texto formal, com saudação e despedida |
| WhatsApp | Leve e direto, sem ponto final |
| Lista | Cada ideia vira um tópico |
| Código | Arquivos e funções entre crases |
| Prompt | Instrução clara para mandar a uma IA |

Sem o Ollama, os modos usam regras simples (tirar vícios, montar e-mail e lista). Com o [Ollama](https://ollama.com) e o modelo `qwen2.5:7b` instalados, uma IA no seu computador reescreve o texto, sem você mudar nada no app.

### Atalhos

| Atalho | Ação |
|---|---|
| `Ctrl + Alt + D` (ou `Ctrl + Win + Espaço`) | Começar ou parar o ditado |
| `Esc` (gravando) | Descartar a gravação |
| `Ctrl + Alt + P` | Abrir ou fechar a janela principal |
| Botão direito na barrinha | Abrir a janela principal |

---

## Instalar

### 1. Baixe o app

Baixe o **[DictaFlow-Setup.exe](https://github.com/PimentelCode/DictaFlow/releases/latest/download/DictaFlow-Setup.exe)** e abra. Ele instala sozinho, sem perguntas.

> O instalador ainda não é assinado. Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações** e depois em **Executar assim mesmo**.

### 2. Instale o motor de transcrição (uma vez só)

O motor local usa Python e ffmpeg. No PowerShell:

```powershell
winget install Python.Python.3.12 Gyan.FFmpeg
```

Feche e abra o PowerShell de novo, e instale o Whisper:

```powershell
pip install faster-whisper nvidia-cublas-cu12 "nvidia-cudnn-cu12==9.*"
```

- **Sem placa NVIDIA?** Instale só `pip install faster-whisper`. Funciona na CPU, só fica mais lento (alguns segundos por frase).
- Na primeira vez o app baixa o modelo (cerca de 1,6 GB) e a pílula mostra "Baixando o modelo de voz". Depois funciona sem internet. Se o modelo sumir do PC (limpeza de disco apagou `%USERPROFILE%\.cache\huggingface`), ele baixa de novo sozinho.

### 3. Dite

Abra o DictaFlow, clique num campo de texto, aperte `Ctrl + Alt + D` e fale.

### Prefere a nuvem?

Em **Configurações**, troque o motor para **Gemini**, **OpenAI** ou **Groq** e cole sua chave de API. Assim você não precisa do Python, mas paga o uso ao provedor.

### Atualizações

O DictaFlow se atualiza sozinho. Ele confere se há versão nova ao abrir e a cada 4 horas, baixa em segundo plano e instala assim que fica 1 minuto sem gravar: nunca no meio de um ditado. O app reabre em silêncio e o Windows avisa "DictaFlow atualizado". Se quiser na hora, clique em **Reiniciar e atualizar** no ícone da bandeja.

> Instalou a versão 2.0.0? Ela ainda não tinha esse recurso: baixe o instalador acima uma vez e, daí em diante, as atualizações chegam sozinhas.

---

## Privacidade

- Com o motor **Local**, o áudio e o texto nunca saem do seu computador.
- Histórico, dicionário e chaves ficam só no seu PC (`localStorage` do app).
- Com Gemini, OpenAI ou Groq, o áudio vai direto do seu PC para o provedor que você escolheu. Nada passa por servidores do DictaFlow, porque eles não existem.

## Problemas comuns

| O que acontece | O que fazer |
|---|---|
| "Motor local não abriu" | Confira se `python --version` e `ffmpeg -version` funcionam no PowerShell e se o `pip install` deu certo |
| Primeiro ditado demora | Download do modelo (~1,6 GB, a pílula avisa) ou motor ligando (alguns segundos depois de abrir o app). O log em `%TEMP%\dictaflow-local.log` mostra a hora de cada etapa |
| Ditado lento | Sem GPU NVIDIA o Whisper roda na CPU; um motor de nuvem é mais rápido |
| Quero ver o erro | O log do motor fica em `%TEMP%\dictaflow-local.log` |

---

## Para desenvolvedores

Requisitos: [Node.js](https://nodejs.org/) 20+ e, para o motor local, Python 3.10+ com ffmpeg no PATH.

```bash
git clone https://github.com/PimentelCode/DictaFlow.git
cd DictaFlow
npm install
pip install -r local/requirements.txt

npm run dev            # Vite (tela)
npm run electron:dev   # em outro terminal: abre o app
npm run test:unit      # testes
npm run package        # gera dist-electron/DictaFlow-Setup.exe
```

### Lançar uma versão nova

Com o [GitHub CLI](https://cli.github.com/) logado (`gh auth status`) e tudo commitado:

```bash
npm run release            # correção: 2.1.0 -> 2.1.1
npm run release -- minor   # novidade: 2.1.0 -> 2.2.0
```

O comando roda os testes, sobe a versão, gera o instalador, envia ao GitHub e publica a release com o `latest.yml`. Os apps instalados encontram a versão nova sozinhos (ao abrir e a cada 4 horas).

### Como o código se organiza

```
src/main.js            processo principal: janelas, atalhos, bandeja, colar no cursor
src/ai.js              chama o motor (local ou nuvem) e aplica o modo
src/cleanup.js         modos por regras, quando não há Ollama
src/prompts.js         instruções dos modos para a IA
src/components/Pill    a barrinha flutuante (gravar, onda, transcrever)
src/components/Hub     a janela principal (Início, Dicionário, Modos, Configurações)
local/servidor.py      servidor do Whisper local (faster-whisper, porta 8765)
website/               o site do projeto (Vite + React)
```

Feito com Electron, React e Vite. A barrinha e a janela principal são o mesmo bundle: `index.html#pill` e `index.html#hub`.

Contribuições são bem-vindas: abra uma issue contando a ideia ou o problema antes de mandar um pull request grande.

## Licença

[MIT](LICENSE). Use, modifique e distribua à vontade.
