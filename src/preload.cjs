const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("recommendz", {
  getAppVersion: () => ipcRenderer.invoke("app:get-version"),
});
