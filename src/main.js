const { app, BrowserWindow, globalShortcut, ipcMain, clipboard, session, screen, Tray, Menu, Notification } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');
const { callProvider, ensureLocalServer, stopLocalServer, onLocalState } = require('./ai');

// ─── Constantes ──────────────────────────────────────────────
// Janela da pílula: maior que a pílula para caber o aviso acima dela; a área
// transparente deixa o clique passar (setIgnoreMouseEvents no renderer).
const PILL_WIDTH = 300;
const PILL_HEIGHT = 120;
const PILL_BOTTOM_MARGIN_PX = 6;

const HUB_WIDTH = 1040;
const HUB_HEIGHT = 700;
const HUB_MIN_WIDTH = 820;
const HUB_MIN_HEIGHT = 560;
const HUB_BACKGROUND = '#f7f4ee';
const HUB_INK = '#1a1a1a';
const TITLEBAR_HEIGHT = 40;

const ICON_PATH = path.join(__dirname, 'assets', 'icon.ico');
const PASTE_DELAY_MS = 90;
// O app fica dias aberto na bandeja: conferir só na abertura deixaria muita gente para trás.
const UPDATE_CHECK_MS = 4 * 60 * 60 * 1000;
// Atualização baixada instala sozinha, mas nunca no meio de um ditado: espera 1 min sem gravar.
const IDLE_BEFORE_INSTALL_MS = 60 * 1000;
const IDLE_POLL_MS = 15 * 1000;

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

let pillWindow = null;
let hubWindow = null;
let tray = null;
let quitting = false;
let tempVbsPath = '';
let escapeRegistered = false;
let recording = false;
let lastRecordingAt = Date.now();

// Abrir o app de novo (menu Iniciar, atalho) traz a janela principal.
app.on('second-instance', () => showHub());

// ─── Helpers de janela ───────────────────────────────────────
function send(win, channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}

const webPreferences = {
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false
};

/** Um bundle só; o hash escolhe a tela (renderer.jsx). */
function loadView(win, view) {
  // NODE_ENV=production força o bundle de dist/ mesmo rodando sem empacotar.
  if (!app.isPackaged && process.env.NODE_ENV !== 'production') {
    win.loadURL(`http://localhost:5173/#${view}`);
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'), { hash: view });
  }
}

// ─── Pílula ──────────────────────────────────────────────────
function createPill() {
  pillWindow = new BrowserWindow({
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    // Fora da taskbar e do Alt+Tab, e nunca rouba o foco do campo de destino.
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
    webPreferences
  });

  pillWindow.setAlwaysOnTop(true, 'screen-saver');
  pillWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  pillWindow.setMenu(null);
  loadView(pillWindow, 'pill');
  placePill();
  pillWindow.once('ready-to-show', () => pillWindow.showInactive());
  pillWindow.on('closed', () => { pillWindow = null; });
}

// workArea (não workAreaSize): traz o deslocamento do monitor e da barra de
// tarefas, então a pílula fica logo acima dela, no monitor do mouse.
function placePill() {
  if (!pillWindow || pillWindow.isDestroyed()) return;
  const area = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
  pillWindow.setBounds({
    x: Math.round(area.x + (area.width - PILL_WIDTH) / 2),
    y: Math.round(area.y + area.height - PILL_HEIGHT - PILL_BOTTOM_MARGIN_PX),
    width: PILL_WIDTH,
    height: PILL_HEIGHT
  });
}

// ─── Janela principal ────────────────────────────────────────
function createHub() {
  hubWindow = new BrowserWindow({
    width: HUB_WIDTH,
    height: HUB_HEIGHT,
    minWidth: HUB_MIN_WIDTH,
    minHeight: HUB_MIN_HEIGHT,
    show: false,
    title: 'DictaFlow',
    icon: ICON_PATH,
    backgroundColor: HUB_BACKGROUND,
    // Barra de título no tom da janela; os botões do Windows ficam por cima.
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: HUB_BACKGROUND, symbolColor: HUB_INK, height: TITLEBAR_HEIGHT },
    webPreferences
  });

  hubWindow.setMenu(null);
  loadView(hubWindow, 'hub');

  // Fechar só esconde: o app segue na bandeja e a pílula continua no ar.
  hubWindow.on('close', (event) => {
    if (!quitting) {
      event.preventDefault();
      hubWindow.hide();
    }
  });
  hubWindow.on('closed', () => { hubWindow = null; });
}

function showHub(section) {
  if (!hubWindow || hubWindow.isDestroyed()) createHub();
  const reveal = () => {
    if (hubWindow.isMinimized()) hubWindow.restore();
    hubWindow.show();
    hubWindow.focus();
    if (section) send(hubWindow, 'navigate', section);
  };
  if (hubWindow.webContents.isLoading()) hubWindow.once('ready-to-show', reveal);
  else reveal();
}

function toggleHub() {
  if (hubWindow && !hubWindow.isDestroyed() && hubWindow.isVisible() && hubWindow.isFocused()) hubWindow.hide();
  else showHub();
}

function setTrayMenu(updateVersion) {
  const items = [{ label: 'Abrir DictaFlow', click: () => showHub() }];
  if (updateVersion) items.push({ label: `Reiniciar e atualizar para ${updateVersion}`, click: installUpdate });
  items.push({ type: 'separator' }, { label: 'Sair', click: () => app.quit() });
  tray.setContextMenu(Menu.buildFromTemplate(items));
}

function createTray() {
  tray = new Tray(ICON_PATH); // o .ico traz o desenho próprio de 16 px
  tray.setToolTip('DictaFlow');
  setTrayMenu();
  tray.on('click', () => showHub());
}

// ─── Atualização automática ─────────────────────────────────
// Confere as releases do GitHub, baixa em segundo plano e instala sozinha assim que
// o app fica parado (sem gravar). O instalador reabre o app com --updated.
function installUpdate() {
  quitting = true;
  autoUpdater.quitAndInstall(true, true); // silencioso e reabre o app já atualizado
}

function installWhenIdle() {
  const timer = setInterval(() => {
    if (recording || Date.now() - lastRecordingAt < IDLE_BEFORE_INSTALL_MS) return;
    clearInterval(timer);
    installUpdate();
  }, IDLE_POLL_MS);
}

function setupAutoUpdate() {
  if (!app.isPackaged) return; // em desenvolvimento não existe versão instalada para comparar
  autoUpdater.on('update-downloaded', ({ version }) => {
    setTrayMenu(version); // quem quiser na hora, reinicia pela bandeja
    tray.setToolTip(`DictaFlow: instalando a versão ${version}`);
    installWhenIdle();
  });
  // Sem internet ou GitHub fora do ar: só registra; tenta de novo no próximo ciclo.
  autoUpdater.on('error', (err) => console.error('[atualização]', err.message));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, UPDATE_CHECK_MS);
}

// ─── App Ready ───────────────────────────────────────────────
app.whenReady().then(() => {
  // VBScript de injeção de texto (apenas Windows).
  if (process.platform === 'win32') {
    tempVbsPath = path.join(app.getPath('temp'), 'dictaflow_paste.vbs');
    fs.writeFileSync(tempVbsPath, 'Set WshShell = WScript.CreateObject("WScript.Shell")\nWshShell.SendKeys "^v"');
  }

  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === 'media');
  });
  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    return permission === 'media';
  });

  // Avisos do Windows (atualização pronta) precisam do mesmo id do atalho criado pelo instalador.
  if (process.platform === 'win32') app.setAppUserModelId('com.dictaflow.app');

  createPill();
  // Reaberto pelo instalador depois de atualizar: não joga a janela na frente de quem está trabalhando.
  const justUpdated = process.argv.includes('--updated');
  if (!justUpdated) showHub();
  createTray();
  if (justUpdated) {
    new Notification({ title: 'DictaFlow atualizado', body: `Versão ${app.getVersion()} instalada.`, icon: ICON_PATH }).show();
  }
  setupAutoUpdate();

  // Primeiro ditado após abrir o app também começa com socket quente.
  prewarmConnections();

  // ─── Atalhos globais ───────────────────────────────────────
  // Gravar: a pílula vai para o monitor do mouse e já começa (um gesto só).
  const toggleRecord = () => {
    if (pillWindow && !pillWindow.isVisible()) pillWindow.showInactive();
    send(pillWindow, 'toggle-record');
  };
  globalShortcut.register('Control+Alt+D', toggleRecord);
  globalShortcut.register('Super+Control+Space', toggleRecord);
  globalShortcut.register('Control+Alt+P', toggleHub);

  app.on('activate', () => showHub());
});

app.on('before-quit', () => { quitting = true; });

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  stopPrewarm();
  stopLocalServer();
  try {
    if (tempVbsPath && fs.existsSync(tempVbsPath)) fs.unlinkSync(tempVbsPath);
  } catch (e) {
    console.error(e);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ─── IPC: janelas ────────────────────────────────────────────
ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) win.setIgnoreMouseEvents(ignore, options);
});

ipcMain.on('open-hub', (event, section) => showHub(section));

/** Enquanto grava, Esc vira atalho global de cancelar (descarta sem gastar API)
 *  e as conexões dos provedores ficam pré-aquecidas para o upload do fim. */
ipcMain.on('recording-state', (event, isRecording) => {
  recording = isRecording;
  lastRecordingAt = Date.now();
  if (isRecording) {
    if (!escapeRegistered) {
      escapeRegistered = globalShortcut.register('Escape', () => send(pillWindow, 'cancel-record'));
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

// A pílula nunca pega o foco, então o Ctrl+V cai no app onde o usuário está.
ipcMain.on('paste-text', (event, text) => {
  clipboard.writeText(text);
  if (process.platform !== 'win32' || !tempVbsPath) {
    console.log('Plataforma não-Windows: texto copiado para clipboard (sem injeção automática).');
    return;
  }
  setTimeout(() => {
    exec(`wscript.exe "${tempVbsPath}"`, (err) => {
      if (err) console.error('Falha ao injetar texto via VBScript:', err);
    });
  }, PASTE_DELAY_MS);
});

// ─── Chamada de API de IA ────────────────────────────────────
// A lógica de chamada + fallback de modelo vive em src/ai.js (testável sem
// Electron). Aqui o handler só despacha e define o envelope de resposta.
onLocalState((state) => send(pillWindow, 'engine-state', state));

ipcMain.on('warm-local', () => {
  ensureLocalServer().catch((err) => console.error('Motor local:', err.message));
});

ipcMain.handle('call-ai-api', async (event, { provider, apiKey, mode, base64Audio, audioType, vocabulary }) => {
  try {
    const { text } = await callProvider({ provider, apiKey, mode, base64Audio, audioType, vocabulary });
    return { success: true, text };
  } catch (error) {
    console.error('AI API Execution Error:', error);
    return { success: false, error: error.message };
  }
});
