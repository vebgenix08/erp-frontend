import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";

const requiredBuildVariables = [
  "VITE_AWS_REGION",
  "VITE_COGNITO_CLIENT_ID",
  "VITE_GRAPHQL_URL",
  "VITE_API_BASE_URL",
  "VITE_DEPLOY_ENV",
];

export default defineConfig(({ command, mode }) => {
  if (command === "build" && process.env.VITE_REQUIRE_DEPLOY_CONFIG === "true") {
    const fileEnv = loadEnv(mode, process.cwd(), "");
    const missing = requiredBuildVariables.filter(
      (name) => !(process.env[name] ?? fileEnv[name])?.trim(),
    );
    if (missing.length)
      throw new Error(`Missing required frontend build variables: ${missing.join(", ")}`);
  }
  return {
    plugins: [
      {
        name: "portal-link-preview",
        // Resolve absolute social image URLs before Vite prefixes local asset paths.
        transformIndexHtml: {
          order: "pre",
          handler(html: string) {
            const url =
              process.env.VITE_DEPLOY_ENV === "production"
                ? "https://app.vebgenix.com"
                : process.env.DEV_FRONTEND_BASE_URL || "https://dlapq00nog4eq.cloudfront.net";
            return html.replaceAll("__PORTAL_URL__", new URL(url).origin);
          },
        },
      },
      tailwindcss(),
      react(),
      VitePWA({
        registerType: "prompt",
        includeAssets: ["favicon.ico", "favicon.svg", "apple-touch-icon.png"],
        manifest: {
          id: "/",
          name: "Vebgenix Educational ERP",
          short_name: "Vebgenix",
          description:
            "Educational ERP for admissions, academics, attendance, assessments and finance.",
          start_url: "/login",
          scope: "/",
          display: "standalone",
          background_color: "#f8fafc",
          theme_color: "#0f172a",
          lang: "en-IN",
          categories: ["education", "business", "productivity"],
          icons: [
            {
              src: "/pwa-192x192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/pwa-512x512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
          ],
        },
        workbox: {
          importScripts: ["push-notifications.js"],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          // Refresh uses the live document. The precached shell remains the offline fallback.
          navigateFallback: null,
          directoryIndex: null,
          // Activate without closing every tab. The React prompt controls each page reload.
          skipWaiting: true,
          globPatterns: ["**/*.{js,css,html,ico,jpg,jpeg,png,svg,webp,woff2}"],
          globIgnores: [
            "**/vebgenix-sign-in-*.jpg",
            "**/exceljs*.js",
            "**/jspdf*.js",
            "**/html2canvas*.js",
            "**/purify*.js",
          ],
          runtimeCaching: [
            {
              urlPattern: ({ request, sameOrigin }) => sameOrigin && request.mode === "navigate",
              handler: "NetworkOnly",
              options: { precacheFallback: { fallbackURL: "/index.html" } },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: "StaleWhileRevalidate",
              options: {
                cacheName: "google-font-stylesheets",
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "google-font-files",
                expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      // Lazy route chunks must share the same React runtime during local HMR.
      dedupe: ["react", "react-dom"],
    },
    optimizeDeps: {
      include: ["react", "react-dom", "react-router-dom"],
    },
    build: {
      // ExcelJS is an isolated, on-demand export engine. Route and initial app chunks
      // remain below 500 kB; this budget prevents a false warning for that lazy tool.
      chunkSizeWarningLimit: 1000,
    },
  };
});
