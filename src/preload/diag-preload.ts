import { contextBridge, ipcRenderer } from 'electron';

export interface FilterPayload {
  brightness: number;
  contrast: number;
  saturation: number;
  sharpness: number;
}

contextBridge.exposeInMainWorld('genettaDiag', {
  navigate: (url: string) => ipcRenderer.invoke('diag:navigate', url),
  navAction: (action: 'back' | 'forward' | 'reload') =>
    ipcRenderer.invoke('diag:nav-action', action),
  getEnv: () => ipcRenderer.invoke('diag:get-env'),
  getStats: () => ipcRenderer.invoke('diag:get-stats'),
  setFilters: (filters: FilterPayload) => ipcRenderer.invoke('diag:set-filters', filters),
  setDrawer: (open: boolean) => ipcRenderer.invoke('diag:set-drawer', open),
  exportLog: () => ipcRenderer.invoke('diag:export-log'),
  onUrlChanged: (cb: (url: string) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, url: string) => cb(url);
    ipcRenderer.on('diag:url-changed', listener);
    return () => ipcRenderer.removeListener('diag:url-changed', listener);
  },
});
