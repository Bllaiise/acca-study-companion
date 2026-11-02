// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

// One service worker at "/": the generated sw.js caches the app shell and imports push-sw.js for phone alerts.
// Route tests are copied into the worker as text, so they cannot use variables from this file.
// Registered only by src/lib/offline-registration.ts (published app only). Never caches /api, /oauth or /.well-known.
export default defineConfig({
  plugins: [VitePWA({
    strategies: "generateSW", filename: "sw.js", outDir: "dist/client", manifest: false,
    injectRegister: null, registerType: "autoUpdate", devOptions: { enabled: false },
    includeAssets: ["icon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon.png", "favicon.ico", "manifest.webmanifest", "push-sw.js"],
    workbox: {
      importScripts: ["/push-sw.js"], globPatterns: ["**/*.{js,css,png,ico,svg,webmanifest,woff2}"], globIgnores: ["sw.js", "workbox-*.js", "push-sw.js"],
      navigateFallback: null, cleanupOutdatedCaches: true, clientsClaim: true, skipWaiting: true,
      runtimeCaching: [
        { urlPattern: ({ request, url }) => request.mode === "navigate" && url.origin === self.location.origin && (["/", "/settings", "/auth"].includes(url.pathname) || /^\/exam\/[0-9a-f-]{36}$/.test(url.pathname)), handler: "NetworkFirst", options: { cacheName: "acca-pages-v1", matchOptions: { ignoreSearch: true }, networkTimeoutSeconds: 4, cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 30 } } },
        { urlPattern: ({ url }) => url.origin === self.location.origin && /^\/assets\/.+[-.][a-zA-Z0-9_-]{8,}\.(js|css|woff2|png)$/.test(url.pathname), handler: "CacheFirst", options: { cacheName: "acca-assets-v1", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 150 } } },
      ],
    },
  })],
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
