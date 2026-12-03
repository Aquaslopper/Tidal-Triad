export {};

declare global {
  interface Window {
    electronAPI?: {
      selectMusic: () => Promise<{ name: string; data: string } | null>;
    };
  }
}
