import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import {createCrewPwaIcon,createCrewShortcutIcon} from "./scripts/pwa-icons.mjs";

const isCloudflareBuild = process.env.CREW_DEPLOY_TARGET === "cloudflare";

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
  // Temporary read-only asset export on the existing GitHub build runner.
  // Generate outside the checkout; remove this helper once the real blobs are committed.
  if (command === "build" && process.env.GITHUB_ACTIONS === "true" && !isCloudflareBuild) {
    execFileSync("python3", ["-c", "from pathlib import Path\nimport tempfile, shutil, subprocess, sys, base64, hashlib, importlib.util\nroot = Path.cwd()\nwith tempfile.TemporaryDirectory(prefix=\"koolo-feature-variants-\") as directory:\n    work = Path(directory)\n    (work / \"scripts\").mkdir()\n    (work / \"assets/friends\").mkdir(parents=True)\n    script = work / \"scripts/generate-home-image-variants.py\"\n    shutil.copyfile(root / \"scripts/generate-home-image-variants.py\", script)\n    for name in (\"zoe\", \"noah\", \"yuna\"):\n        filename = f\"crew_friend_{name}.webp\"\n        shutil.copyfile(root / \"assets/friends\" / filename, work / \"assets/friends\" / filename)\n    python = sys.executable\n    if importlib.util.find_spec(\"PIL\") is None:\n        # Pillow is already the repository's existing WebP generator dependency.\n        # The isolated temporary interpreter is deleted at the end of the export.\n        subprocess.run([python, \"-m\", \"venv\", str(work / \"venv\")], check=True)\n        python = str(work / \"venv/bin/python\")\n        subprocess.run([python, \"-m\", \"pip\", \"install\", \"--disable-pip-version-check\", \"Pillow==12.3.0\"], check=True)\n    subprocess.run([python, str(script), \"--features-only\"], cwd=work, check=True)\n    for name in (\"zoe\", \"noah\", \"yuna\"):\n        original = (work / \"assets/friends\" / f\"crew_friend_{name}.webp\").read_bytes()\n        data = (work / \"assets/friends\" / f\"crew_friend_{name}-400.webp\").read_bytes()\n        encoded = base64.b64encode(data).decode(\"ascii\")\n        assert len(data) < len(original)\n        print(f\"KOOLO400_META|{name}|{len(original)}|{len(data)}|{hashlib.sha256(data).hexdigest()}\", flush=True)\n        chunks = [encoded[i:i+2048] for i in range(0,len(encoded),2048)]\n        for index, chunk in enumerate(chunks):\n            print(f\"KOOLO400_DATA|{name}|{index}|{len(chunks)}|{chunk}\", flush=True)\n"], { stdio: "inherit" });
  }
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
  return {
    root: "web-spa",
    // GitHub Pages continues serving the legacy HashRouter build until DNS cutover.
    base: isCloudflareBuild ? "/" : "./",
    plugins: [react(), versionAsset, retiredCreatureRedirect, {
      name: "crew-pwa-icons",
      apply: "build",
      generateBundle() {
        for (const [name,size,maskable] of [["koolo-v4-180.png",180,false],["koolo-v4-192.png",192,false],["koolo-v4-512.png",512,false],["koolo-v4-maskable-512.png",512,true]] as const) {
          this.emitFile({type:"asset",fileName:"icons/"+name,source:createCrewPwaIcon(size,maskable)});
        }
        for (const kind of ["chat","learn","games"] as const) {
          for (const size of [96,192] as const) {
            this.emitFile({type:"asset",fileName:`icons/shortcut-${kind}-${size}.png`,source:createCrewShortcutIcon(kind,size)});
          }
        }
      }
    }],
    define: { __CREW_BUILD_INFO__: JSON.stringify(buildInfo) },
    build: {
      manifest: true,
      outDir: isCloudflareBuild ? "../dist" : "../crew-app",
      emptyOutDir: true,
      sourcemap: false,
      // Keep content-hashed build files separate from the unversioned /assets/
      // illustrations. Only /assets/build/ receives an immutable cache header.
      rolldownOptions: {
        output: {
          entryFileNames: "assets/build/[name]-[hash].js",
          chunkFileNames: "assets/build/[name]-[hash].js",
          assetFileNames: "assets/build/[name]-[hash][extname]"
        }
      }
    }
  };
});

