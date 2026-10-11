const { app, BrowserWindow, globalShortcut, ipcMain, clipboard, session, screen } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const fs = require('fs');
const { callProvider } = require('./ai');

// ─── Constantes ──────────────────────────────────────────────
const HUD_WIDTH = 320;
const HUD_HEIGHT = 56;
const PASTE_DELAY_MS = 90;
const PASTE_SHOW_DELAY_MS = 80;
const BOTTOM_MARGIN_PX = 110;

// ─── Pré-aquecimento de conexão ──────────────────────────────
// O upload do áudio só acontece quando o usuário para de falar; se essa for
// a primeira requisição ao provedor, ela paga DNS + TCP + TLS (~100–300 ms)
// antes de enviar 1 byte. Enquanto grava, mantemos um socket quente por
// origem (HEAD mínimo, resposta ignorada; undici reaproveita a conexão).
const PREWARM_INTERVAL_MS = 3000; // < keep-alive padrão do undici (4 s)
const PREWARM_ORIGINS = [
  'https://generativelanguage.googleapis.com',
  'https://api.openai.com',
  'https://api.groq.com'
];
let prewarmTimer = null;

function prewarmConnections() {
  for (const origin of PREWARM_ORIGINS) {
    fetch(origin, { method: 'HEAD', signal: AbortSignal.timeout(PREWARM_INTERVAL_MS - 500) })
      .catch(() => { /* só interessa abrir o socket, a resposta é descartada */ });
  }
}

function startPrewarm() {
  prewarmConnections();
  if (!prewarmTimer) prewarmTimer = setInterval(prewarmConnections, PREWARM_INTERVAL_MS);
}

function stopPrewarm() {
  if (prewarmTimer) { clearInterval(prewarmTimer); prewarmTimer = null; }
}

// ─── Single Instance Lock ────────────────────────────────────
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let tempVbsPath = '';
let escapeRegistered = false;

// Segunda instância: em vez de "trazer janela à frente" (o app é invisível por
// design), apenas dispara o mesmo gesto do atalho.
app.on('second-instance', () => {
  showHud();
  send('toggle-record');
});

// ─── Helpers de janela ───────────────────────────────────────
function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

/** Mostra o HUD sem roubar foco do app onde o usuário está digitando,
 *  no monitor em que ele está trabalhando (o do mouse). */
function showHud() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (!mainWindow.isVisible()) {
    const { width, height } = mainWindow.getBounds();
    positionBottomCenter(width, height);
    mainWindow.showInactive();
  }
}

function hideHud() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setFocusable(false);
  mainWindow.hide();
}

// workArea (não workAreaSize): traz o deslocamento do monitor e da barra de
// tarefas, então funciona em 2º monitor e com a barra no topo/lateral.
function positionBottomCenter(width, height) {
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  mainWindow.setBounds({
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + area.height - height - BOTTOM_MARGIN_PX),
    width,
    height
  });
}

// ─── Criação da Janela Principal ─────────────────────────────
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: HUD_WIDTH,
    height: HUD_HEIGHT,
    // Invisibilidade: nasce oculta, fora da taskbar e fora do Alt+Tab.
    show: false,
    skipTaskbar: true,
    focusable: false,
    type: 'toolbar',
    frame: false,
    transparent: true,
    hasShadow: false,
    alwaysOnTop: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setMenu(null);

  // NODE_ENV=production força o bundle de dist/ mesmo rodando sem empacotar.
  if (!app.isPackaged && process.env.NODE_ENV !== 'production') {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  positionBottomCenter(HUD_WIDTH, HUD_HEIGHT);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ─── App Ready ───────────────────────────────────────────────
app.whenReady().then(() => {
  // VBScript de injeção de texto (apenas Windows).
  if (process.platform === 'win32') {
    tempVbsPath = path.join(app.getPath('temp'), 'dictaflow_paste.vbs');
    fs.writeFileSync(tempVbsPath, 'Set WshShell = WScript.CreateObject("WScript.Shell")\nWshShell.SendKeys "^v"');
  }

  // macOS: sem ícone no Dock (equivalente ao skipTaskbar do Windows).
  if (process.platform === 'darwin' && app.dock) app.dock.hide();

  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === 'media');
  });
  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    return permission === 'media';
  });

  createMainWindow();

  // Primeiro ditado após abrir o app também começa com socket quente.
  prewarmConnections();

  // ─── Atalhos globais ───────────────────────────────────────
  // Gravar: mostra o HUD e já começa a gravar (um gesto, não dois).
  const toggleRecord = () => {
    showHud();
    send('toggle-record');
  };
  globalShortcut.register('Control+Alt+D', toggleRecord);
  globalShortcut.register('Super+Control+Space', toggleRecord);

  // Painel de configurações/histórico: precisa de teclado, então ganha foco.
  globalShortcut.register('Control+Alt+P', () => {
    showHud();
    send('toggle-panel');
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  stopPrewarm();
  try {
    if (tempVbsPath && fs.existsSync(tempVbsPath)) fs.unlinkSync(tempVbsPath);
  } catch (e) {
    console.error(e);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ─── IPC: janela ─────────────────────────────────────────────
ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.setIgnoreMouseEvents(ignore, options);
});

// Cresce/encolhe mantendo a base-centro onde está: o HUD não sai do lugar
// (nem volta pro centro se o usuário arrastou a pílula).
ipcMain.on('resize-window', (event, targetWidth, targetHeight) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const b = mainWindow.getBounds();
  mainWindow.setBounds({
    x: Math.round(b.x + (b.width - targetWidth) / 2),
    y: b.y + b.height - targetHeight,
    width: targetWidth,
    height: targetHeight
  });
});

ipcMain.on('hide-window', hideHud);

/**
 * O HUD é não-focável para nunca roubar o cursor do campo em que o usuário está.
 * O painel precisa de teclado (chaves de API), então liga o foco sob demanda.
 */
ipcMain.on('set-focusable', (event, focusable) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.setFocusable(!!focusable);
  if (focusable) mainWindow.focus();
});

/** Enquanto grava, Esc vira atalho global de cancelar (descarta sem gastar API)
 *  e as conexões dos provedores ficam pré-aquecidas para o upload do fim. */
ipcMain.on('recording-state', (event, isRecording) => {
  if (isRecording) {
    if (!escapeRegistered) {
      escapeRegistered = globalShortcut.register('Escape', () => send('cancel-record'));
    }
    startPrewarm();
  } else {
    if (escapeRegistered) {
      globalShortcut.unregister('Escape');
      escapeRegistered = false;
    }
    stopPrewarm();
  }
});

ipcMain.on('paste-text', (event, text) => {
  clipboard.writeText(text);
  if (!mainWindow || mainWindow.isDestroyed()) return;

  // Se o painel estiver focado, nós somos o app ativo: esconder devolve o foco
  // ao app anterior antes do Ctrl+V. Com o HUD não-focável isso é desnecessário.
  const needsHide = mainWindow.isFocusable();
  if (needsHide) mainWindow.hide();

  if (process.platform === 'win32' && tempVbsPath) {
    setTimeout(() => {
      exec(`wscript.exe "${tempVbsPath}"`, (err) => {
        if (err) console.error('Falha ao injetar texto via VBScript:', err);
        if (needsHide) setTimeout(() => showHud(), PASTE_SHOW_DELAY_MS);
      });
    }, PASTE_DELAY_MS);
  } else {
    console.log('Plataforma não-Windows: texto copiado para clipboard (sem injeção automática).');
    if (needsHide) setTimeout(() => showHud(), PASTE_SHOW_DELAY_MS);
  }
});

// ─── Chamada de API de IA ────────────────────────────────────
// A lógica de chamada + fallback de modelo vive em src/ai.js (testável sem
// Electron). Aqui o handler só despacha e define o envelope de resposta.
ipcMain.handle('call-ai-api', async (event, { provider, apiKey, mode, base64Audio, audioType, vocabulary }) => {
  try {
    const { text } = await callProvider({ provider, apiKey, mode, base64Audio, audioType, vocabulary });
    return { success: true, text };
  } catch (error) {
    console.error('AI API Execution Error:', error);
    return { success: false, error: error.message };
  }
});
