const { contextBridge, ipcRenderer } = require("electron");
const call = (n) => (...a) => ipcRenderer.invoke(n, ...a);
contextBridge.exposeInMainWorld("dhadHost", {
  paths: call("paths"),
  fs: { read: call("fs.read"), readText: call("fs.readText"), write: call("fs.write"), mkdir: call("fs.mkdir"), stat: call("fs.stat"), remove: call("fs.remove") },
  dialog: { open: call("dialog.open"), save: call("dialog.save") },
  shell: { openExternal: call("shell.openExternal"), openPath: call("shell.openPath"), showItemInFolder: call("shell.showItemInFolder"), trash: call("shell.trash") },
  clipboard: { read: call("clipboard.read"), write: call("clipboard.write") },
  secure: { get: call("secure.get"), set: call("secure.set") },
  http: { request: call("http.request") },
  files: { allow: call("fs.allow"), unique: call("fs.unique"), copy: call("fs.copy") },
  drag: (p) => ipcRenderer.send("drag.start", p),
  apps: { running: call("apps.running"), premiere: call("premiere.send"), ae: call("ae.send"), resolve: call("resolve.send"), resolveInstall: call("resolve.install"), clipFile: call("clipboard.file"), launch: call("app.launch") },
});
