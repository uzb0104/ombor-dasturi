const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("avtostockDesktop", {
  isDesktop: true,
  platform: process.platform,
});
