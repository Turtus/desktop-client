import { clipboard, contextBridge, ipcRenderer, IpcRendererEvent } from "electron";

import type { AppearanceMode, AppearanceState } from "../shared/appearance";

type IpcCallback = (event: IpcRendererEvent, ...args: any[]) => void;

contextBridge.exposeInMainWorld("electronAPI", {
  ipcRenderer: {
    send: (channel: string, ...args: any[]) => {
      ipcRenderer.send(channel, ...args);
    },
    on: (channel: string, callback: IpcCallback) => {
      ipcRenderer.on(channel, callback);
    },
    once: (channel: string, callback: IpcCallback) => {
      ipcRenderer.once(channel, callback);
    },
    removeAllListeners: (channel: string) => {
      ipcRenderer.removeAllListeners(channel);
    },
    removeListener: (channel: string, callback: (...args: any[]) => void) => {
      ipcRenderer.removeListener(channel, callback);
    },
  },
  clipboard: {
    writeText: (text: string) => {
      clipboard.writeText(text);
    },
  },
  appearance: {
    get: (): Promise<AppearanceState> => ipcRenderer.invoke("appearance:get"),
    setMode: (mode: AppearanceMode): Promise<AppearanceState> =>
      ipcRenderer.invoke("appearance:set-mode", mode),
    onChange: (callback: (state: AppearanceState) => void) => {
      const listener = (_event: IpcRendererEvent, state: AppearanceState) => callback(state);
      ipcRenderer.on("appearance:changed", listener);
      return () => {
        ipcRenderer.removeListener("appearance:changed", listener);
      };
    },
  },
  platform: process.platform,
});
