const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('hishabDesktop', {
  platform: process.platform,
  isDesktop: true,
});
