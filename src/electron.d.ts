export {};

declare global {
  interface Window {
    electronAPI?: {
      selectMusic: () => Promise<{ name: string; data: string } | null>;
      startupTimingEnabled?: boolean;
      reportStartupTiming?: (phase: string, rendererTime: number) => void;
    };
  }
}
