// Textos do site em português e inglês. Os exemplos de ditado são ilustrativos.
const translations = {
  'pt-BR': {
    meta: {
      title: 'DictaFlow: ditado por voz grátis para Windows',
      description: 'Fale e o texto aparece no cursor, em qualquer programa. Whisper rodando no seu computador: grátis, sem chave de API e de código aberto.',
    },
    nav: {
      how: 'Como funciona',
      modes: 'Modos',
      app: 'O app',
      local: 'Privacidade',
      install: 'Instalar',
      download: 'Baixar',
      menu: 'Navegação',
      lang: 'Idioma',
    },
    hero: {
      title: 'Fale. O texto aparece no cursor.',
      lede: 'Ditado por voz para o Windows que roda no seu computador. Aperte um atalho, fale, e o texto entra no campo onde você estava, já sem “né”, “tipo” e repetições.',
      download: 'Baixar para Windows',
      github: 'Ver o código',
      facts: ['Grátis', 'Roda no seu PC', 'Sem chave de API', 'Código aberto'],
      note: 'Windows 10 e 11 · se atualiza sozinho',
    },
    demo: {
      label: 'Demonstração do ditado',
      heard: 'Você falou',
      recording: 'Gravando',
      processing: 'Transcrevendo',
      mode: 'Modo',
      scenes: [
        {
          where: 'Mensagem para Marcos',
          mode: 'WhatsApp',
          spoken: 'é… oi Marcos tipo confirmo a reunião de amanhã às dez né levo o relatório',
          fillers: ['é…', 'tipo', 'né'],
          text: 'Oi, Marcos! Confirmo a reunião de amanhã às 10h, levo o relatório',
        },
        {
          where: 'Novo e-mail · Equipe',
          mode: 'E-mail',
          spoken: 'pessoal hum o deploy de hoje foi adiado pra sexta porque o cliente pediu mais um ajuste',
          fillers: ['hum'],
          text: 'Olá, pessoal,\n\nO deploy de hoje foi adiado para sexta-feira, porque o cliente pediu mais um ajuste.\n\nAtenciosamente,',
        },
        {
          where: 'Pedido para a IA',
          mode: 'Código',
          spoken: 'ajusta a função parse vocabulary no use settings ponto js pra aceitar ponto e vírgula',
          fillers: [],
          text: 'Ajuste a função `parseVocabulary()` em `useSettings.js` para aceitar ponto e vírgula como separador.',
        },
      ],
    },
    how: {
      title: 'Três gestos. Nenhum copiar e colar.',
      steps: [
        { title: 'Clique onde vai escrever', text: 'Qualquer campo de qualquer programa: e-mail, WhatsApp, Word, o chat de uma IA, o seu editor de código.' },
        { title: 'Aperte e fale', text: 'A barrinha no rodapé da tela acende e mostra a onda da sua voz. Esc descarta a gravação.', keys: ['Ctrl', 'Alt', 'D'] },
        { title: 'Aperte de novo', text: 'O texto aparece no cursor, com pontuação e sem vícios de fala. A barrinha nunca rouba o foco.' },
      ],
      restCaption: 'Parada, a barrinha mostra o atalho.',
      recCaption: 'Gravando, mostra a onda da sua voz.',
    },
    modes: {
      title: 'O mesmo pensamento, do jeito que cada lugar pede.',
      lede: 'Escolha o modo uma vez. Cada ditado sai pronto para onde vai.',
      spoken: 'Você falou',
      out: 'Saiu assim',
      note: 'Exemplos ilustrativos. Sem o Ollama, os modos usam regras simples; com o Ollama e o modelo qwen2.5:7b instalados, uma IA no seu computador reescreve o texto.',
      items: [
        { id: 'literal', label: 'Literal', desc: 'Palavra por palavra, do jeito que você falou.', spoken: 'então o orçamento fica em doze mil né e a entrega em março', out: 'Então o orçamento fica em doze mil né e a entrega em março.' },
        { id: 'general', label: 'Geral', desc: 'Tira vícios e repetições, arruma a pontuação.', spoken: 'então o orçamento fica em doze mil né e a entrega a entrega em março', out: 'O orçamento fica em 12 mil e a entrega, em março.' },
        { id: 'professional', label: 'E-mail', desc: 'Formal, com saudação e despedida.', spoken: 'oi Carla queria saber se a nota fiscal de novembro já saiu', out: 'Olá, Carla,\n\nGostaria de saber se a nota fiscal de novembro já foi emitida.\n\nAtenciosamente,' },
        { id: 'casual', label: 'WhatsApp', desc: 'Leve e direto, sem ponto final.', spoken: 'tô saindo agora chego aí em vinte minutos', out: 'Tô saindo agora, chego aí em 20 minutos' },
        { id: 'list', label: 'Lista', desc: 'Cada ideia vira um tópico.', spoken: 'pra amanhã revisar o contrato mandar a proposta e marcar com o jurídico', out: '- Revisar o contrato\n- Mandar a proposta\n- Marcar com o jurídico' },
        { id: 'programming', label: 'Código', desc: 'Arquivos e funções entre crases.', spoken: 'o erro tá no handle submit do login form ponto tsx', out: 'O erro está no `handleSubmit` do `LoginForm.tsx`.' },
        { id: 'prompt', label: 'Prompt', desc: 'Instrução clara para mandar a uma IA.', spoken: 'quero que você faça tipo um resumo do relatório de vendas mas curto e com os números principais', out: 'Resuma o relatório de vendas em um parágrafo curto, destacando os números principais.' },
      ],
    },
    app: {
      title: 'Tudo o que você ditou fica guardado.',
      lede: 'A janela principal abre pela bandeja, pelo atalho Ctrl + Alt + P ou com o botão direito na barrinha.',
      tabs: [
        { id: 'inicio', label: 'Início', caption: 'Histórico por dia, com busca e botão de copiar, e o total de palavras que você já ditou.' },
        { id: 'dicionario', label: 'Dicionário', caption: 'Ensine nomes, siglas e termos seus. Palavras de tecnologia já vêm prontas.' },
        { id: 'modos', label: 'Modos', caption: 'Os sete modos, com a descrição de cada um. Troque quando quiser.' },
        { id: 'configuracoes', label: 'Configurações', caption: 'Escolha o motor, local ou na nuvem, e veja todos os atalhos.' },
      ],
      alt: 'Janela principal do DictaFlow, tela',
    },
    local: {
      title: 'Seu áudio não sai do seu computador.',
      lede: 'A transcrição roda na sua máquina, com o Whisper. Sem conta, sem servidor do DictaFlow no meio, sem mensalidade.',
      specs: [
        ['Motor', 'Whisper large-v3-turbo, no seu PC'],
        ['Acerto', '97,6% das palavras num teste com voz sintética em português'],
        ['Velocidade', 'Cerca de meio segundo por frase com placa NVIDIA; alguns segundos só na CPU'],
        ['Internet', 'Só no primeiro uso, para baixar o modelo (1,6 GB)'],
        ['Custo', 'Zero. Nem chave de API, nem assinatura'],
        ['Seus dados', 'Histórico, dicionário e chaves ficam só no seu PC'],
      ],
      cloudTitle: 'Prefere a nuvem?',
      cloud: 'Troque o motor para Gemini, OpenAI ou Groq e use a sua própria chave. O áudio vai direto do seu PC para o provedor escolhido.',
    },
    install: {
      title: 'Instale em três passos.',
      lede: 'Uns dez minutos, uma vez só. Depois é só apertar e falar: as versões novas chegam sozinhas.',
      steps: [
        { title: 'Baixe e abra o instalador', text: 'Ele instala sozinho, sem perguntas. Se o Windows avisar “O Windows protegeu o computador”, clique em Mais informações e depois em Executar assim mesmo: o instalador ainda não é assinado.' },
        { title: 'Instale o Python e o ffmpeg', text: 'No PowerShell. Depois, feche e abra o PowerShell de novo.', code: 'winget install Python.Python.3.12 Gyan.FFmpeg' },
        { title: 'Instale o Whisper', text: 'Sem placa NVIDIA, rode só pip install faster-whisper: funciona na CPU, um pouco mais devagar.', code: 'pip install faster-whisper nvidia-cublas-cu12 "nvidia-cudnn-cu12==9.*"' },
      ],
      copy: 'Copiar',
      copied: 'Copiado',
      done: 'Pronto. Abra o DictaFlow, clique num campo de texto e aperte',
      devs: 'Quer mexer no código? O passo a passo para desenvolvedores está no GitHub.',
      devsLink: 'Ler o README',
    },
    close: {
      title: 'Seu próximo texto pode sair falado.',
      download: 'Baixar o DictaFlow',
      github: 'Dar uma estrela no GitHub',
    },
    footer: {
      license: 'Código aberto sob a licença MIT.',
      by: 'Feito por',
      issues: 'Relatar um problema',
    },
  },

  en: {
    meta: {
      title: 'DictaFlow: free voice dictation for Windows',
      description: 'Speak and the text appears at your cursor, in any app. Whisper running on your own computer: free, no API key, open source.',
    },
    nav: {
      how: 'How it works',
      modes: 'Modes',
      app: 'The app',
      local: 'Privacy',
      install: 'Install',
      download: 'Download',
      menu: 'Navigation',
      lang: 'Language',
    },
    hero: {
      title: 'Speak. The text appears at your cursor.',
      lede: 'Voice dictation for Windows that runs on your own computer. Press a shortcut, speak, and the text lands in the field you were in, without the ums, likes and repeats.',
      download: 'Download for Windows',
      github: 'View the code',
      facts: ['Free', 'Runs on your PC', 'No API key', 'Open source'],
      note: 'Windows 10 and 11 · updates itself',
    },
    demo: {
      label: 'Dictation demo',
      heard: 'You said',
      recording: 'Recording',
      processing: 'Transcribing',
      mode: 'Mode',
      scenes: [
        {
          where: 'Message to Mark',
          mode: 'WhatsApp',
          spoken: 'um… hey Mark like confirming tomorrow’s meeting at ten you know I’ll bring the report',
          fillers: ['um…', 'like', 'you know'],
          text: 'Hey Mark! Confirming tomorrow’s meeting at 10am, I’ll bring the report',
        },
        {
          where: 'New email · Team',
          mode: 'Email',
          spoken: 'hi everyone uh today’s deploy got pushed to friday because the client asked for one more change',
          fillers: ['uh'],
          text: 'Hi everyone,\n\nToday’s deploy has been moved to Friday, because the client asked for one more change.\n\nBest regards,',
        },
        {
          where: 'Request to the AI',
          mode: 'Code',
          spoken: 'fix the parse vocabulary function in use settings dot js so it accepts semicolons',
          fillers: [],
          text: 'Fix `parseVocabulary()` in `useSettings.js` so it accepts semicolons as a separator.',
        },
      ],
    },
    how: {
      title: 'Three moves. No copy and paste.',
      steps: [
        { title: 'Click where you’ll write', text: 'Any field in any app: email, WhatsApp, Word, an AI chat, your code editor.' },
        { title: 'Press and speak', text: 'The bar at the bottom of the screen lights up and shows your voice as a wave. Esc throws the recording away.', keys: ['Ctrl', 'Alt', 'D'] },
        { title: 'Press again', text: 'The text appears at your cursor, punctuated and without filler words. The bar never steals focus.' },
      ],
      restCaption: 'At rest, the bar shows the shortcut.',
      recCaption: 'Recording, it shows your voice as a wave.',
    },
    modes: {
      title: 'The same thought, the way each place expects it.',
      lede: 'Pick a mode once. Every dictation comes out ready for where it’s going.',
      spoken: 'You said',
      out: 'It came out as',
      note: 'Illustrative examples, in Portuguese as the app was tuned for it. Without Ollama, the modes use simple rules; with Ollama and the qwen2.5:7b model installed, an AI on your computer rewrites the text.',
      items: null, // preenchido abaixo com os exemplos em português
    },
    app: {
      title: 'Everything you dictated, kept.',
      lede: 'The main window opens from the tray, with Ctrl + Alt + P, or by right-clicking the bar.',
      tabs: [
        { id: 'inicio', label: 'Home', caption: 'History by day, with search and a copy button, plus the total words you’ve dictated.' },
        { id: 'dicionario', label: 'Dictionary', caption: 'Teach it your names, acronyms and terms. Tech words come built in.' },
        { id: 'modos', label: 'Modes', caption: 'All seven modes, each with a description. Switch any time.' },
        { id: 'configuracoes', label: 'Settings', caption: 'Choose the engine, local or cloud, and see every shortcut.' },
      ],
      alt: 'DictaFlow main window, screen',
    },
    local: {
      title: 'Your audio never leaves your computer.',
      lede: 'Transcription runs on your machine, with Whisper. No account, no DictaFlow server in between, no subscription.',
      specs: [
        ['Engine', 'Whisper large-v3-turbo, on your PC'],
        ['Accuracy', '97.6% of words in a test with a synthetic Portuguese voice'],
        ['Speed', 'About half a second per sentence on an NVIDIA card; a few seconds on CPU only'],
        ['Internet', 'Only on first use, to download the model (1.6 GB)'],
        ['Cost', 'Zero. No API key, no subscription'],
        ['Your data', 'History, dictionary and keys stay on your PC'],
      ],
      cloudTitle: 'Rather use the cloud?',
      cloud: 'Switch the engine to Gemini, OpenAI or Groq and use your own key. Audio goes straight from your PC to the provider you picked.',
    },
    install: {
      title: 'Install in three steps.',
      lede: 'About ten minutes, once. After that, just press and speak: new versions arrive on their own.',
      steps: [
        { title: 'Download and open the installer', text: 'It installs on its own, no questions. If Windows says “Windows protected your PC”, click More info, then Run anyway: the installer isn’t signed yet.' },
        { title: 'Install Python and ffmpeg', text: 'In PowerShell. Then close PowerShell and open it again.', code: 'winget install Python.Python.3.12 Gyan.FFmpeg' },
        { title: 'Install Whisper', text: 'No NVIDIA card? Run just pip install faster-whisper: it works on the CPU, a little slower.', code: 'pip install faster-whisper nvidia-cublas-cu12 "nvidia-cudnn-cu12==9.*"' },
      ],
      copy: 'Copy',
      copied: 'Copied',
      done: 'Done. Open DictaFlow, click a text field and press',
      devs: 'Want to work on the code? The developer guide is on GitHub.',
      devsLink: 'Read the README',
    },
    close: {
      title: 'Your next text can be spoken.',
      download: 'Download DictaFlow',
      github: 'Star it on GitHub',
    },
    footer: {
      license: 'Open source under the MIT license.',
      by: 'Made by',
      issues: 'Report a problem',
    },
  },
};

// Os modos foram afinados para português: em inglês, mostramos os mesmos exemplos.
const EN_MODE_LABELS = [
  { label: 'Literal', desc: 'Word for word, exactly as you said it.' },
  { label: 'General', desc: 'Removes fillers and repeats, fixes punctuation.' },
  { label: 'Email', desc: 'Formal, with a greeting and sign-off.' },
  { label: 'WhatsApp', desc: 'Light and direct, no final period.' },
  { label: 'List', desc: 'Each idea becomes a bullet.' },
  { label: 'Code', desc: 'Files and functions in backticks.' },
  { label: 'Prompt', desc: 'A clear instruction to send to an AI.' },
];
translations.en.modes.items = translations['pt-BR'].modes.items.map((item, i) => ({ ...item, ...EN_MODE_LABELS[i] }));

export default translations;
