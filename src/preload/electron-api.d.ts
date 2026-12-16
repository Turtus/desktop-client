import type { AppearanceMode, AppearanceState } from "../shared/appearance";

interface ElectronAPI {
  ipcRenderer: {
    send: (channel: string, ...args: any[]) => void;
    on: (channel: string, callback: (...args: any[]) => void) => void;
    once: (channel: string, callback: (...args: any[]) => void) => void;
    removeAllListeners: (channel: string) => void;
    removeListener: (channel: string, callback: (...args: any[]) => void) => void;
  };
  clipboard: {
    writeText: (text: string) => void;
  };
  appearance: {
    get: () => Promise<AppearanceState>;
    setMode: (mode: AppearanceMode) => Promise<AppearanceState>;
    onChange: (callback: (state: AppearanceState) => void) => () => void;
  };
  platform: string;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
