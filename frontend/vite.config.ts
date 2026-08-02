


import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3000,
    host: true, // Make Vite dev server accessible externally (inside Docker)
    proxy: {
      "/api": {
        target: "http://localhost:8001", // Proxies to backend service container in Docker Compose
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
