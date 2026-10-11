const { contextBridge, ipcRenderer } = require('electron');

/** Assina um canal do main e devolve a função de cancelamento. */
function on(channel, callback) {
  const subscription = (event, ...args) => callback(...args);
  ipcRenderer.on(channel, subscription);
  return () => ipcRenderer.removeListener(channel, subscription);
}

contextBridge.exposeInMainWorld('api', {
  // Eventos vindos dos atalhos globais
  onToggleRecord: (callback) => on('toggle-record', callback),
  onTogglePanel: (callback) => on('toggle-panel', callback),
  onCancelRecord: (callback) => on('cancel-record', callback),

  // Ações
  pasteText: (text) => ipcRenderer.send('paste-text', text),
  callAiApi: (params) => ipcRenderer.invoke('call-ai-api', params),

  // Janela
  hideWindow: () => ipcRenderer.send('hide-window'),
  setFocusable: (focusable) => ipcRenderer.send('set-focusable', focusable),
  setRecordingState: (isRecording) => ipcRenderer.send('recording-state', isRecording),
  setIgnoreMouseEvents: (ignore, options) => ipcRenderer.send('set-ignore-mouse-events', ignore, options),
  resizeWindow: (width, height) => ipcRenderer.send('resize-window', width, height)
});
