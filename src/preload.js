const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('playbookAPI', {
  loadData: () => ipcRenderer.invoke('playbook:load'),
  saveData: (data) => ipcRenderer.invoke('playbook:save', data),
  copyText: (text) => ipcRenderer.invoke('playbook:copy-text', text),
  readText: () => ipcRenderer.invoke('playbook:read-text'),
  closeWindow: () => ipcRenderer.invoke('playbook:window-close'),
  minimizeWindow: () => ipcRenderer.invoke('playbook:window-minimize'),
  setWindowMode: (mode) => ipcRenderer.invoke('playbook:window-set-mode', mode),
});