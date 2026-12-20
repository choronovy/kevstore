const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("kevstoreDesktop", {
  isDesktop: true,
  invoke: (channel, ...args) => ipcRenderer.invoke(channel, ...args),
  onSyncStatus: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("sync:status", listener);
    return () => ipcRenderer.removeListener("sync:status", listener);
  },
});
