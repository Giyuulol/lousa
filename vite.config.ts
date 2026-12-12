import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Configuração pensada para o Tauri: porta fixa e sem limpar a tela.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { port: 1420, strictPort: true, watch: { ignored: ["**/src-tauri/**"] } },
  envPrefix: ["VITE_", "TAURI_ENV_"],
  build: { target: "safari15", chunkSizeWarningLimit: 6000 },
  worker: { format: "es" },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
