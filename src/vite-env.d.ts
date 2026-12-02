/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly DEV: boolean;
  readonly VITE_SYAMZ_API_MODE?: "mock" | "backend";
  readonly VITE_SYAMZ_API_BASE_URL?: string;
  readonly VITE_SYAMZ_MOCK_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
