import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

function createHttpProxy(target: string) {
  return {
    target,
    changeOrigin: true,
    configure: (proxy: { on: (event: string, cb: (...args: never[]) => void) => void }) => {
      proxy.on("error", () => {
        // Suppress transient errors
      });
      proxy.on("proxyReq", (proxyReq: { on: (event: string, cb: () => void) => void }) => {
        proxyReq.on("error", () => {
          // Suppress outgoing ClientRequest errors
        });
      });
    },
  };
}

export default defineConfig({
  envDir: "../..",
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/ws": {
        target: "http://127.0.0.1:3005",
        ws: true,
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on("error", () => {
            // Suppress transient proxy errors while backend restarts
          });
          proxy.on("proxyReqWs", (proxyReq, _req, socket) => {
            proxyReq.on("error", () => {
              // Suppress outgoing ClientRequest "socket hang up" during backend restart
            });
            socket.on("error", () => {
              // Suppress client socket errors on abrupt disconnect
            });
          });
        },
      },
      "/health": createHttpProxy("http://127.0.0.1:3005"),
      "/tasks": createHttpProxy("http://127.0.0.1:3005"),
      "/agents": createHttpProxy("http://127.0.0.1:3005"),
      "/auth": createHttpProxy("http://127.0.0.1:3005"),
      "/workspace": createHttpProxy("http://127.0.0.1:3005"),
      "/approvals": createHttpProxy("http://127.0.0.1:3005"),
      "/metrics": createHttpProxy("http://127.0.0.1:3005"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/three") || id.includes("node_modules/@react-three")) {
            return "three-vendor";
          }
          return undefined;
        },
      },
    },
  },
});
