import { defineConfig, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
    // Same-origin read of the Online Store catalog during dev, so /shop does not depend on browser CORS.
    proxy: {
      "/api/shop": {
        target: "https://rhozeland.shop",
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/api\/shop/, ""),
      },
    },
  },
  plugins: [react(), mode === "development" && componentTagger(), {
    // Wallet UI CSS starts with a Google @import. Left in the bundle, that import
    // is hoisted to the top of homepage-routes CSS and the page waits on it.
    name: "drop-google-font-imports",
    transform(code: string, id: string) {
      if (!id.includes(".css")) return;
      if (!code.includes("fonts.googleapis.com")) return;
      const next = code.replace(/@import\s+(?:url\()?['"]https:\/\/fonts\.googleapis\.com[^'")]+['"]\)?\s*;?/g, "");
      if (next === code) return;
      return { code: next, map: null };
    },
  }, {
    name: "mirror-discover-entry",
    configureServer(server: ViteDevServer) {
      server.middlewares.use((req, res, next) => {
        if (req.url && /^\/discover\/?(?:\?|$)/.test(req.url)) req.url = req.url.replace(/^\/discover\/?/, "/discover.html");
        if (req.url && /^\/work\/?(?:\?|$)/.test(req.url)) req.url = req.url.replace(/^\/work\/?/, "/discover.html");
        if (req.url && /^\/about\/?(?:\?|$)/.test(req.url)) req.url = req.url.replace(/^\/about\/?/, "/about.html");
        // Clean Start and Shop addresses must serve their own entries. Falling through to index.html paints the homepage first.
        if (req.url && /^\/start(?:\/|\?|$)/.test(req.url)) {
          const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
          req.url = "/start.html" + query;
        }
        if (req.url && /^\/shop\/?(?:\?|$)/.test(req.url)) {
          const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
          req.url = "/shop.html" + query;
        }
        // /play is a dedicated entry so the game page never loads the homepage shell.
        if (req.url && /^\/play\/?(?:\?|$)/.test(req.url)) {
          const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
          req.url = "/play.html" + query;
        }
        if (req.url && /^\/session\/?(?:\?|$)/.test(req.url)) {
          const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
          req.url = "/session.html" + query;
        }
        // /book stays the existing discovery-call start flow.
        if (req.url && /^\/book(?:\.html)?\/?(?:\?|$)/.test(req.url)) {
          res.statusCode = 302;
          res.setHeader("Location", "/start");
          res.end();
          return;
        }
        if (req.url && /^\/content-day\/?(?:\?|$)/.test(req.url)) {
          const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
          req.url = "/session.html" + query;
        }
        if (req.url && /^\/auth\/?(?:\?|$)/.test(req.url)) {
          const query = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
          req.url = "/auth.html" + query;
        }
        // The show index lives on the About page. Episode pages and picture files keep their own addresses.
        const podcastPath = (req.url || "").split("?")[0];
        if (podcastPath === "/podcast" || podcastPath === "/podcast/") {
          res.statusCode = 302;
          res.setHeader("Location", "/about#podcast");
          res.end();
          return;
        }
        if (/^\/podcast\/[^/.]+\/?$/.test(podcastPath)) {
          const query = (req.url || "").includes("?") ? (req.url || "").slice((req.url || "").indexOf("?")) : "";
          req.url = "/podcast.html" + query;
        }
        next();
      });
    },
    closeBundle() {
      // The nested static address must use the same built scripts/styles as the Vite entry.
      try {
        const entry = path.resolve(__dirname, "dist/discover.html");
        if (existsSync(entry)) {
          const html = readFileSync(entry, "utf8");
          for (const dir of ["dist/discover", "dist/work"]) { // /work is an alias of the Discover work grid
            const outDir = path.resolve(__dirname, dir);
            mkdirSync(outDir, { recursive: true });
            writeFileSync(path.join(outDir, "index.html"), html);
          }
        }
        const aboutEntry = path.resolve(__dirname, "dist/about.html");
        if (existsSync(aboutEntry)) {
          const aboutHtml = readFileSync(aboutEntry, "utf8");
          const aboutDir = path.resolve(__dirname, "dist/about");
          mkdirSync(aboutDir, { recursive: true });
          writeFileSync(path.join(aboutDir, "index.html"), aboutHtml);
        }
      } catch (err) {
        console.warn("[mirror-discover-entry] skipped:", err);
      }
    },
  }].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    target: "es2022",
    rollupOptions: {
      // Plain scripts served from public/ are loaded at runtime, not bundled.
      external: ["/creator-profile-links.js", "/coin-badges.js", "/discover-card-meta.js"],
      input: {
        main: path.resolve(__dirname, "index.html"),
        team: path.resolve(__dirname, "team.html"),
        start: path.resolve(__dirname, "start.html"),
        book: path.resolve(__dirname, "book.html"),
        session: path.resolve(__dirname, "session.html"),
        shop: path.resolve(__dirname, "shop.html"),
        auth: path.resolve(__dirname, "auth.html"),
        podcast: path.resolve(__dirname, "podcast.html"),
        about: path.resolve(__dirname, "about.html"),
        invest: path.resolve(__dirname, "invest.html"),
        create: path.resolve(__dirname, "create.html"),
        discover: path.resolve(__dirname, "discover.html"),
        pitch: path.resolve(__dirname, "pitch.html"),
        play: path.resolve(__dirname, "play.html"),
      },
    },
  },
}));
