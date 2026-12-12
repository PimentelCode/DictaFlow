const { contextBridge, ipcRenderer } = require('electron');

/** Assina um canal do main e devolve a função de cancelamento. */
function on(channel, callback) {
  const subscription = (event, ...args) => callback(...args);
  ipcRenderer.on(channel, subscription);
  return () => ipcRenderer.removeListener(channel, subscription);
}

contextBridge.exposeInMainWorld('api', {
  // Eventos vindos do processo principal
  onToggleRecord: (callback) => on('toggle-record', callback),
  onCancelRecord: (callback) => on('cancel-record', callback),
  onNavigate: (callback) => on('navigate', callback),
  onEngineState: (callback) => on('engine-state', callback),

  // Ações
  pasteText: (text) => ipcRenderer.send('paste-text', text),
  callAiApi: (params) => ipcRenderer.invoke('call-ai-api', params),
  warmLocal: () => ipcRenderer.send('warm-local'),
  openHub: (section) => ipcRenderer.send('open-hub', section),

  // Janela da pílula
  setRecordingState: (isRecording) => ipcRenderer.send('recording-state', isRecording),
  setIgnoreMouseEvents: (ignore, options) => ipcRenderer.send('set-ignore-mouse-events', ignore, options)
});
