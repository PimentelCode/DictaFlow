const { app, BrowserWindow, globalShortcut, ipcMain, clipboard, session } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const fs = require('fs');

// ─── Constantes ──────────────────────────────────────────────
const WINDOW_WIDTH = 380;
const WINDOW_COLLAPSED_HEIGHT = 70;
const PASTE_HIDE_DELAY_MS = 100;
const PASTE_SHOW_DELAY_MS = 80;

// ─── System Prompts (fonte única de verdade) ─────────────────
const SYSTEM_PROMPTS = {
  general: `Transcreva o áudio corrigindo gagueiras, repetições e erros de concordância. Texto limpo, fluido e pontuado. Retorne APENAS o texto final.`,
  professional: `Transforme o áudio em e-mail/mensagem corporativa. Tom formal, pontuação correta, parágrafos organizados, sem informalidades. Retorne APENAS o texto final.`,
  casual: `Ajuste o áudio para mensagem amigável de WhatsApp. Remova repetições mas mantenha informalidade natural. Retorne APENAS o texto final.`,
  programming: `Transforme o áudio em especificação técnica em Markdown com as seções: # Título, ## Problema, ## Objetivo, ## Requisitos, ## Comportamento Atual vs Esperado, ## Critérios de Aceite. Retorne APENAS a documentação final.`,
  prompt: `Refine o áudio em um prompt de IA eficaz, claro e bem estruturado para ferramentas como ChatGPT/Claude/Gemini. Retorne APENAS o prompt final.`
};

// ─── Single Instance Lock ────────────────────────────────────
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

let mainWindow = null;
let tempVbsPath = '';

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

// ─── Criação da Janela Principal ─────────────────────────────
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: WINDOW_WIDTH,
    height: WINDOW_COLLAPSED_HEIGHT,
    type: 'toolbar',
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  const { screen } = require('electron');
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  // Posiciona centralizado na parte inferior da tela
  mainWindow.setPosition(
    Math.round((width - WINDOW_WIDTH) / 2),
    Math.round(height - 120)
  );


  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ─── App Ready ───────────────────────────────────────────────
app.whenReady().then(() => {
  // Cria VBScript para injeção de texto (apenas Windows)
  if (process.platform === 'win32') {
    tempVbsPath = path.join(app.getPath('temp'), 'dictaflow_paste.vbs');
    fs.writeFileSync(tempVbsPath, 'Set WshShell = WScript.CreateObject("WScript.Shell")\nWshShell.SendKeys "^v"');
  }

  // Permissão de microfone
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    callback(permission === 'media');
  });

  session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
    return permission === 'media';
  });

  createMainWindow();

  // Atalhos globais (sem duplicata)
  globalShortcut.register('Super+Control+Space', () => {
    if (mainWindow) mainWindow.webContents.send('toggle-record');
  });

  globalShortcut.register('Control+Alt+D', () => {
    if (mainWindow) mainWindow.webContents.send('toggle-record');
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  try {
    if (tempVbsPath && fs.existsSync(tempVbsPath)) {
      fs.unlinkSync(tempVbsPath);
    }
  } catch (e) {
    console.error(e);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// ─── IPC Handlers ────────────────────────────────────────────
ipcMain.on('set-ignore-mouse-events', (event, ignore, options) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    win.setIgnoreMouseEvents(ignore, options);
  }
});

ipcMain.on('resize-window', (event, targetWidth, targetHeight) => {
  if (mainWindow) {
    const bounds = mainWindow.getBounds();
    // Desloca Y para cima conforme a altura aumenta (mantém alinhado embaixo)
    const newY = bounds.y + bounds.height - targetHeight;
    mainWindow.setBounds({
      x: bounds.x,
      y: newY,
      width: targetWidth,
      height: targetHeight
    });
  }
});

ipcMain.on('paste-text', (event, text) => {
  clipboard.writeText(text);

  if (mainWindow) {
    mainWindow.hide();
  }

  // Injeção de texto via simulação de Ctrl+V
  if (process.platform === 'win32' && tempVbsPath) {
    setTimeout(() => {
      exec(`wscript.exe "${tempVbsPath}"`, (err) => {
        if (err) {
          console.error('Falha ao injetar texto via VBScript:', err);
        }
        setTimeout(() => {
          if (mainWindow) mainWindow.show();
        }, PASTE_SHOW_DELAY_MS);
      });
    }, PASTE_HIDE_DELAY_MS);
  } else {
    // Fallback cross-platform: apenas copia para clipboard, sem injeção
    console.log('Plataforma não-Windows: texto copiado para clipboard (sem injeção automática).');
    setTimeout(() => {
      if (mainWindow) mainWindow.show();
    }, PASTE_SHOW_DELAY_MS);
  }
});

// ─── Chamada de API de IA (Main Process) ─────────────────────
ipcMain.handle('call-ai-api', async (event, { provider, apiKey, mode, base64Audio, audioType }) => {
  try {
    const promptText = SYSTEM_PROMPTS[mode] || SYSTEM_PROMPTS.general;
    const buffer = Buffer.from(base64Audio, 'base64');

    if (provider === 'gemini') {
      if (!apiKey) throw new Error('Chave API do Gemini não informada.');

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inlineData: { mimeType: audioType || 'audio/webm', data: base64Audio } },
              { text: promptText }
            ]
          }]
        })
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.error?.message || `HTTP ${response.status}`;
        throw new Error(`Gemini: ${errMsg}`);
      }

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Nenhuma resposta retornada do Gemini.');
      return { success: true, text };
    }

    else if (provider === 'openai') {
      if (!apiKey) throw new Error('Chave API da OpenAI não informada.');

      const fileBlob = new Blob([buffer], { type: audioType || 'audio/webm' });
      const formData = new FormData();
      formData.append('file', fileBlob, 'audio.webm');
      formData.append('model', 'whisper-1');
      formData.append('language', 'pt');

      const whisperRes = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${apiKey}` },
        body: formData
      });

      if (!whisperRes.ok) {
        const errJson = await whisperRes.json().catch(() => ({}));
        const errMsg = errJson.error?.message || `HTTP ${whisperRes.status}`;
        throw new Error(`OpenAI Whisper: ${errMsg}`);
      }

      const whisperData = await whisperRes.json();
      const rawText = whisperData.text;

      const chatRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: promptText },
            { role: 'user', content: `Texto original ditado: "${rawText}"` }
          ],
          temperature: 0.3
        })
      });

      if (!chatRes.ok) {
        const errJson = await chatRes.json().catch(() => ({}));
        const errMsg = errJson.error?.message || `HTTP ${chatRes.status}`;
        throw new Error(`OpenAI GPT: ${errMsg}`);
      }

      const chatData = await chatRes.json();
      return { success: true, text: chatData.choices?.[0]?.message?.content || '' };
    }

    else if (provider === 'groq') {
      if (!apiKey) throw new Error('Chave API da Groq não informada.');

      const fileBlob = new Blob([buffer], { type: audioType || 'audio/webm' });
      const formData = new FormData();
      formData.append('file', fileBlob, 'audio.webm');
      formData.append('model', 'whisper-large-v3');
      formData.append('language', 'pt');

      const whisperRes = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${apiKey}` },
        body: formData
      });

      if (!whisperRes.ok) {
        const errJson = await whisperRes.json().catch(() => ({}));
        const errMsg = errJson.error?.message || `HTTP ${whisperRes.status}`;
        throw new Error(`Groq Whisper: ${errMsg}`);
      }

      const whisperData = await whisperRes.json();
      const rawText = whisperData.text;

      const chatRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          messages: [
            { role: 'system', content: promptText },
            { role: 'user', content: `Texto original ditado: "${rawText}"` }
          ],
          temperature: 0.3
        })
      });

      if (!chatRes.ok) {
        const errJson = await chatRes.json().catch(() => ({}));
        const errMsg = errJson.error?.message || `HTTP ${chatRes.status}`;
        throw new Error(`Groq LLaMA: ${errMsg}`);
      }

      const chatData = await chatRes.json();
      return { success: true, text: chatData.choices?.[0]?.message?.content || '' };
    }

    throw new Error('Provedor desconhecido.');
  } catch (error) {
    console.error('AI API Execution Error:', error);
    return { success: false, error: error.message };
  }
});
