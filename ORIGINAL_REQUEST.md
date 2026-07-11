# Original User Request

## Initial Request — 2026-07-10T13:17:26-03:00

Revisão completa de qualidade, otimização e UX do DictaFlow — app desktop Electron de ditado por voz com IA. Corrigir bugs, remover código morto, otimizar consumo de tokens, melhorar UX da cápsula flutuante, e preparar base para futuro cross-platform.

Working directory: d:\PROJETOS\FREELANCE\PROJETOS_PROPRIOS\saas\VozAI-DictaFlow

Integrity mode: demo

## Requirements

### R1. Correção de Bugs Críticos

Corrigir os seguintes bugs identificados no código-fonte:

1. **Bug da cápsula hover/collapse** (reportado pelo usuário): A cápsula flutuante às vezes não expande/colapsa corretamente. Raiz provável: conflito entre o timer de expansão (1500ms delay em `handleMouseEnter`), o timer de colapso (400ms em `handleMouseLeave`), e a CSS `:hover` pseudo-class que faz a expansão visual imediatamente via CSS (`.capsule-container:hover` → `width: 360px`), enquanto o JS controla `isExpanded` com delay. A CSS e o JS competem pelo controle da largura. Solução: unificar o controle — ou usar CSS puro OU JS puro para a expansão, nunca ambos em paralelo.

2. **Atalho global duplicado**: Em `main.js` L91-97, `Super+Control+Space` and `Control+Super+Space` são registrados como dois atalhos separados, mas são o mesmo atalho. Remover a duplicata.

3. **SYSTEM_PROMPTS duplicados**: Os prompts de sistema estão definidos em DOIS lugares: `main.js` L24-29 e `DictaApp.jsx` L4-19. Os textos são DIFERENTES entre as duas cópias. O `main.js` é o que efetivamente é usado na chamada de API (`call-ai-api` handler). O `DictaApp.jsx` define prompts que nunca são enviados para a API. Consolidar em um único local (main.js, pois é onde a API é chamada).

4. **Componentes mortos (dead code)**: `FloatingBar.jsx` e `Settings.jsx` não são importados em nenhum lugar — apenas `DictaApp.jsx` é renderizado. Remover esses arquivos mortos para evitar confusão.

5. **Vazamento de recursos de áudio**: Se o usuário inicia uma gravação e fecha o app antes de parar, as tracks do MediaStream não são liberadas. Adicionar cleanup adequado no desmonte do componente.

6. **Arquivo temporário de áudio criado mas desnecessário**: Em `main.js`, `processAudio` cria um arquivo temporário `dictaflow_input_*.webm` no disco, mas para o provider Gemini, ele NUNCA usa esse arquivo — usa o base64 direto. Para OpenAI/Groq, ele lê o buffer que já está em memória. O arquivo temp é criado inutilmente e pode deixar lixo no disco se o cleanup falhar.

7. **`alert()` bloqueante em erro**: O `handleError` em `DictaApp.jsx` L242 usa `alert()` nativo que é bloqueante e trava a UI do Electron. Substituir por um toast/notificação não-bloqueante inline.

8. **`window.confirm()` no clearHistory**: Mesmo problema — `window.confirm()` é bloqueante. Substituir por confirmação inline na UI.

### R2. Otimização de Tokens e Custo de API

Otimizar o consumo de tokens das chamadas de IA mantendo qualidade:

1. **System prompts mais concisos**: Os prompts atuais são verbosos (especialmente o de "programming" com 7 seções de markdown). Encurtar mantendo clareza, pois cada token conta em custo.

2. **Instrução adicional redundante**: No provider Gemini (main.js L192), há um texto extra `Instrução adicional: Ouça o áudio fornecido e aplique a formatação pedida.` que é redundante porque o modelo já vai processar o áudio — remover.

3. **Modelo Gemini otimizado**: O código usa `gemini-1.5-flash` que é bom, mas verificar se pode usar `gemini-2.0-flash-lite` ou modelo mais recente para melhor custo/qualidade.

4. **Áudio pode ser comprimido**: O áudio é gravado em WebM com codec padrão. Investigar se usar um bitrate menor ou codec mais eficiente reduz o tamanho do payload sem impactar a qualidade da transcrição.

### R3. Melhorias de UX e Interface

1. **Feedback visual de status melhorado**: Quando o status é "Processing", a UI mostra apenas texto "Processando IA..." sem animação. Adicionar um spinner ou animação de loading no botão.

2. **Toast com animação de saída**: O toast aparece mas some abruptamente (sem fade-out). Adicionar animação de saída.

3. **Dashboard fecha ao clicar fora**: Atualmente só fecha pelo botão de engrenagem. Adicionar comportamento de fechar quando o mouse sai da área.

4. **Modo selecionado sem feedback visual claro**: O dropdown de modo na cápsula não tem indicação visual de qual modo está ativo além do texto. Adicionar um badge ou cor temática.

5. **Histórico sem data**: O histórico salva apenas hora (HH:mm), não a data. Adicionar data para itens de dias diferentes.

6. **Scrollbar customizada no dashboard-content**: A scrollbar do `.dashboard-content` não tem estilização custom como a `.history-list` tem.

### R4. Qualidade de Código e Manutenibilidade

1. **Separar lógica de UI**: O `DictaApp.jsx` é um "god component" com 514 linhas que mistura gravação, processamento de áudio, gerenciamento de estado, histórico, configurações, temas. Extrair em hooks customizados (`useAudioRecorder`, `useSettings`, `useHistory`, `useTheme`).

2. **Constantes hardcoded**: Valores como `380` (largura da janela), `460` (altura expandida), `70` (altura cápsula), `50` (limite de histórico), `1500` (delay de expansão), `400` (delay de colapso), `2000`/`4000` (timeouts de reset) devem ser constantes nomeadas.

3. **Leitura direta do localStorage no processAudio**: Em `DictaApp.jsx` L169-172, ao processar áudio, ele relê `localStorage` diretamente em vez de usar o state React. Isso cria inconsistência entre o que a UI mostra e o que é enviado. Usar o state.

4. **Preload expõe APIs não usadas**: `openSettings` e `closeSettings` estão expostos no preload mas não há handlers IPC correspondentes no `main.js`. Limpar.

### R5. Preparação para Cross-Platform (Futuro)

Embora não seja prioridade imediata, documentar e preparar a base:

1. **VBScript → solução cross-platform**: Documentar que a injeção de texto via VBScript (`dictaflow_paste.vbs`) é Windows-only. Como melhoria futura, considerar usar `robotjs`, `nut-tree/nut-js`, ou Electron's `webContents.sendInputEvent`. Para esta rodada, adicionar verificação de plataforma e fallback gracioso (apenas copiar para clipboard sem injetar em outros SO).

2. **Path do temp file**: Usar `app.getPath('temp')` está correto e já é cross-platform.

## Acceptance Criteria

### Bugs Corrigidos
- [ ] A cápsula expande/colapsa de forma consistente ao hover sem conflito CSS/JS
- [ ] Não há atalhos globais duplicados no main.js
- [ ] SYSTEM_PROMPTS existem em um único lugar (main.js)
- [ ] Arquivos `FloatingBar.jsx` e `Settings.jsx` foram removidos
- [ ] MediaStream tracks são liberadas no cleanup do componente
- [ ] Arquivos temporários de áudio desnecessários não são criados
- [ ] `alert()` e `window.confirm()` foram substituídos por UI não-bloqueante
- [ ] APIs mortas no preload (`openSettings`, `closeSettings`) foram removidas

### Otimização de Tokens
- [ ] System prompts foram encurtados sem perder clareza funcional
- [ ] Instrução redundante no Gemini foi removida
- [ ] O modelo Gemini usado é o mais custo-efetivo disponível

### UX Melhorada
- [ ] Animação de loading durante processamento de IA
- [ ] Toast tem animação de entrada E saída
- [ ] Histórico mostra data além da hora

### Qualidade de Código
- [ ] DictaApp.jsx foi refatorado com hooks customizados (useAudioRecorder, useSettings, useHistory, useTheme)
- [ ] Valores hardcoded foram extraídos em constantes nomeadas
- [ ] processAudio usa o state React em vez de ler localStorage diretamente

### Verificação Final
- [ ] O app compila sem erros com `npm run build`
- [ ] O app inicia corretamente com `npm run electron:dev` após `npm run dev`
- [ ] Todas as funcionalidades principais (gravar → processar → colar) continuam funcionando
- [ ] O histórico é salvo e carregado corretamente
- [ ] As configurações (API keys, provider, mode, theme) são salvas e carregadas corretamente
