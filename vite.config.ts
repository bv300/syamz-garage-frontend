import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  if (command === "build" && env.VITE_SYAMZ_API_MODE === "mock") {
    throw new Error("Mock API mode cannot be used in a production build.");
  }

  return {
    plugins: [react()],
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      proxy:
        env.VITE_SYAMZ_API_MODE === "backend"
          ? {
              "/api": { target: "http://127.0.0.1:8000", changeOrigin: false },
              "/account": { target: "http://127.0.0.1:8000", changeOrigin: false },
            }
          : undefined,
    },
  };
});
