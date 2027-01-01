import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import {landings} from "./scripts/lessonLandings";
import react from "@vitejs/plugin-react";
import {createCrewPwaIcon,createCrewShortcutIcon} from "./scripts/pwa-icons.mjs";

const isCloudflareBuild = process.env.CREW_DEPLOY_TARGET === "cloudflare";

// Opt-in measurement only. Default production and GitHub Pages builds stay unchanged.
const bundleTrial = process.env.CREW_BUNDLE_TRIAL || "baseline";
if (!["baseline", "strict", "inline-5k", "inline-16k"].includes(bundleTrial)) {
  throw new Error("Unknown CREW_BUNDLE_TRIAL: " + bundleTrial);
}
const bundleTrialOutput = bundleTrial === "baseline" ? {} : {
  strictExecutionOrder: true,
  ...(bundleTrial === "strict" ? {} : {
    // Rolldown 1.2.12 uses the experimental name; do not upgrade dependencies.
    codeSplitting: {
      experimentalInlineCommonChunks: {
        maxSize: (bundleTrial === "inline-5k" ? 5 : 16) * 1024
      }
    }
  })
};

type BuildInfo = {
  schema: 1;
  buildId: string | null;
  builtAt: string | null;
  commit: string | null;
  version: string | null;
  environment: string;
};

function resolveCommit(): string | null {
  const fromEnv = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA;
  if (fromEnv && /^[0-9a-f]{7,40}$/i.test(fromEnv)) return fromEnv;
  try {
    const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return /^[0-9a-f]{7,40}$/i.test(sha) ? sha : null;
  } catch {
    return null;
  }
}

function createBuildInfo(isBuild: boolean): BuildInfo {
  const branch = process.env.CF_PAGES_BRANCH || process.env.GITHUB_REF_NAME;
  const environment = isCloudflareBuild
    ? branch ? (branch === "master" || branch === "main" ? "Production" : "Preview") : "Cloudflare Pages"
    : isBuild ? "GitHub Pages" : "Development";
  if (!isBuild) return { schema: 1, buildId: null, builtAt: null, commit: null, version: null, environment };
  const builtAt = new Date().toISOString();
  const commit = resolveCommit();
  const pkg = JSON.parse(readFileSync(resolve(process.cwd(), "package.json"), "utf8")) as { version?: string };
  // The repo has no release version; never invent a semantic version.
  const version = typeof pkg.version === "string" && pkg.version.trim() ? pkg.version : null;
  return {
    schema: 1,
    buildId: (commit?.slice(0, 8) || "unknown") + "-" + Date.now().toString(36),
    builtAt,
    commit,
    version,
    environment
  };
}

export default defineConfig(({ command }) => {
  const buildInfo = createBuildInfo(command === "build");
  const versionAsset: Plugin = {
    name: "crew-version-asset",
    apply: "build",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify(buildInfo, null, 2) + "\n" });
    }
  };
  // Keep only a redirect for the previously retired Creature Lab.
  const retiredCreatureRedirect: Plugin = {
    name: "crew-retired-creature-redirect",
    apply: "build",
    writeBundle(options) {
      const outDir = options.dir || resolve(process.cwd(), isCloudflareBuild ? "../dist" : "../crew-app");
      const retiredLab = resolve(outDir, "crew-creature-lab");
      rmSync(retiredLab, { recursive: true, force: true });
      mkdirSync(retiredLab, { recursive: true });
      const destination = isCloudflareBuild ? "/explore" : "../index.html#/explore";
      writeFileSync(resolve(retiredLab, "index.html"), `<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex,follow"><meta http-equiv="refresh" content="0;url=${destination}"><title>Koolo</title></head><body><a href="${destination}">Koolo</a></body></html>`);
    }
  };
  const rootRuntimeScripts = new Set(["/crew.js", "/crew-live.js", "/crew-live-ui.js", "/crew-live-input-worklet.js", "/crew-live-output-worklet.js"]);
  const serveRootRuntimeScripts: Plugin = {
    name: "crew-dev-root-runtime-scripts",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url || "").split("?")[0];
        if (!rootRuntimeScripts.has(pathname)) { next(); return; }
        try {
          const body = readFileSync(resolve(process.cwd(), pathname.slice(1)), "utf8");
          res.setHeader("Content-Type", "text/javascript; charset=utf-8");
          res.setHeader("Cache-Control", "no-store");
          res.end(body);
        } catch { next(); }
      });
    }
  };
  return {
    root: "web-spa",
    // GitHub Pages continues serving the legacy HashRouter build until DNS cutover.
    base: isCloudflareBuild ? "/" : "./",
    plugins: [react(), serveRootRuntimeScripts, versionAsset, retiredCreatureRedirect, {
      name: "crew-pwa-icons",
      apply: "build",
      generateBundle() {
        for (const [name,size,maskable] of [["koolo-v5-180.png",180,false],["koolo-v5-192.png",192,false],["koolo-v5-512.png",512,false],["koolo-v5-maskable-512.png",512,true]] as const) {
          this.emitFile({type:"asset",fileName:"icons/"+name,source:createCrewPwaIcon(size,maskable)});
        }
        // The conventional /favicon.ico fallback also uses the approved PWA artwork.
        const png = createCrewPwaIcon(48);
        const icoHeader = Buffer.alloc(22);
        icoHeader.writeUInt16LE(1, 2); // ICO type
        icoHeader.writeUInt16LE(1, 4); // one image
        icoHeader[6] = icoHeader[7] = 48;
        icoHeader.writeUInt16LE(1, 10);
        icoHeader.writeUInt16LE(32, 12);
        icoHeader.writeUInt32LE(png.length, 14);
        icoHeader.writeUInt32LE(22, 18);
        this.emitFile({type:"asset",fileName:"favicon.ico",source:Buffer.concat([icoHeader,png])});
        for (const kind of ["chat","learn","games"] as const) {
          for (const size of [96,192] as const) {
            this.emitFile({type:"asset",fileName:`icons/shortcut-${kind}-${size}.png`,source:createCrewShortcutIcon(kind,size)});
          }
        }
      }
    }],
    define: { __LESSON_SLUGS__:JSON.stringify(landings.map(l=>l.slug)), __LESSON_LANDINGS__:JSON.stringify(landings), __CREW_BUILD_INFO__: JSON.stringify(buildInfo) },
    build: {
      manifest: true,
      outDir: isCloudflareBuild ? "../dist" : "../crew-app",
      emptyOutDir: true,
      sourcemap: false,
      // Keep content-hashed build files separate from the unversioned /assets/
      // illustrations. Only /assets/build/ receives an immutable cache header.
      rolldownOptions: {
        output: {
          ...bundleTrialOutput,
          entryFileNames: "assets/build/[name]-[hash].js",
          chunkFileNames: "assets/build/[name]-[hash].js",
          assetFileNames: "assets/build/[name]-[hash][extname]"
        }
      }
    }
  };
});

