import { createHash } from "node:crypto";
import { defineConfig, loadEnv, type Plugin } from "vite";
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
  // Walk static imports only. A dynamic import represents a page that a user
  // may never be authorized to open. Vite knows the final hashed dependencies.
  const shell = new Set<string>();
  const offlineShell: Plugin = {
    name: "erp-offline-shell",
    apply: "build",
    enforce: "post",
    generateBundle(_, bundle) {
      shell.clear();
      const include = (file: string) => {
        if (shell.has(file)) return;
        const part = bundle[file];
        if (!part) return;
        shell.add(file);
        if (part.type !== "chunk") return;
        part.imports.forEach(include);
        part.viteMetadata?.importedCss.forEach(include);
        part.viteMetadata?.importedAssets.forEach(include);
      };
      for (const part of Object.values(bundle)) {
        if (part.type !== "chunk") continue;
        if (
          part.isEntry ||
          /^(login-page|logout-page|protected-routes|not-found-page|workbox-window\.prod\.es5)$/.test(
            part.name,
          )
        ) {
          include(part.fileName);
        }
      }
      const page = bundle["index.html"];
      if (page?.type !== "asset" || typeof page.source !== "string") {
        this.error("Missing application entry document");
      }
      // Include the stylesheet hash so CSS-only releases are also detected.
      const version = createHash("sha256").update(page.source).digest("hex").slice(0, 20);
      page.source = page.source.replace(
        "</head>",
        `<meta name="app-version" content="${version}"></head>`,
      );
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ version }),
      });
    },
  };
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
      offlineShell,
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
          globPatterns: [
            "index.html",
            "assets/**/*.{js,css,woff2,svg,png,webp}",
            "brand/vebgenix-logo.svg",
            "images/campus.jpg",
            "portal-recovery/*.{webp,svg,woff}",
          ],
          manifestTransforms: [
            (entries) => {
              const manifest = entries.filter(
                ({ url }) => !url.startsWith("assets/") || shell.has(url),
              );
              for (const page of ["login-page", "protected-routes", "logout-page"]) {
                if (!manifest.some(({ url }) => url.startsWith("assets/" + page + "-"))) {
                  throw new Error("Offline shell is missing " + page);
                }
              }
              return { manifest };
            },
          ],
          runtimeCaching: [
            {
              urlPattern: ({ request, sameOrigin }) => sameOrigin && request.mode === "navigate",
              handler: "NetworkOnly",
              options: { precacheFallback: { fallbackURL: "/index.html" } },
            },
            {
              // Cache only immutable, same-origin build output on first use.
              // API calls, signed URLs, uploads and documents never match.
              urlPattern: ({ url, sameOrigin, request }) =>
                sameOrigin &&
                !url.search &&
                (request.destination === "script" || request.destination === "style") &&
                /^\/assets\/[\w.-]+-[\w-]{8}\.(js|css)$/.test(url.pathname),
              handler: "CacheFirst",
              options: {
                cacheName: "erp-workspace-assets-v1",
                expiration: { maxEntries: 360, purgeOnQuotaError: true },
                plugins: [
                  {
                    cacheWillUpdate: async ({ response }) =>
                      response.status === 200 &&
                      !response.redirected &&
                      /^(?:text|application)\/(?:javascript|css)(?:;|$)/i.test(
                        response.headers.get("content-type") ?? "",
                      )
                        ? response
                        : null,
                  },
                ],
              },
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
