import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const EXPECTED_MARKER = "koolo-stage-v1";
const CF_PAGES_SAFE_LIMIT = 24 * 1024 * 1024; // Cloudflare Pages rejects any single file >= 25 MiB.
const DEFAULT_BUNDLE_URL =
  "https://github.com/magic76/magic76.github.io/releases/download/godot-stage-preview/godot-stage-preview.tar.gz";

function hasValidPreview(dir) {
  try {
    const hasWasm = existsSync(join(dir, "index.wasm.gz")) || existsSync(join(dir, "index.wasm"));
    if (!existsSync(join(dir, "index.html")) || !existsSync(join(dir, "index.pck")) || !hasWasm) {
      return false;
    }
    if (readFileSync(join(dir, "ready.txt"), "utf8").trim() !== EXPECTED_MARKER) {
      return false;
    }
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isFile() && statSync(full).size >= CF_PAGES_SAFE_LIMIT) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Best-effort inclusion of the opt-in Godot stage preview bundle into Cloudflare Pages dist/.
 * Never fails the site build if the preview release is absent, oversized, or offline.
 */
export async function includeGodotStagePreview(root, outDir) {
  if (process.env.CREW_SKIP_GODOT_PREVIEW === "1") return false;
  const targetDir = join(outDir, "godot-stage-preview");
  const localPreviewDir = join(root, "web-spa", "godot-stage-preview");

  if (hasValidPreview(localPreviewDir)) {
    rmSync(targetDir, { recursive: true, force: true });
    mkdirSync(targetDir, { recursive: true });
    for (const file of ["index.html", "index.js", "index.wasm.gz", "index.wasm", "index.pck", "ready.txt"]) {
      const src = join(localPreviewDir, file);
      if (existsSync(src)) cpSync(src, join(targetDir, file));
    }
    console.log("Included local Godot stage preview in dist/godot-stage-preview/");
    return true;
  }

  const bundleUrl = process.env.KOOLO_GODOT_STAGE_BUNDLE_URL || DEFAULT_BUNDLE_URL;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const archivePath = join(tmpdir(), `koolo-godot-stage-${Date.now()}.tar.gz`);

  try {
    const res = await fetch(bundleUrl, { signal: controller.signal, redirect: "follow" });
    if (!res.ok) {
      console.log(`Godot stage preview bundle not available (${res.status}); Canvas 2D default remains active.`);
      return false;
    }
    const bytes = Buffer.from(await res.arrayBuffer());
    writeFileSync(archivePath, bytes);
    rmSync(targetDir, { recursive: true, force: true });
    mkdirSync(targetDir, { recursive: true });
    execFileSync("tar", ["-xzf", archivePath, "-C", targetDir], { stdio: "ignore" });
    if (!hasValidPreview(targetDir)) {
      rmSync(targetDir, { recursive: true, force: true });
      console.log("Godot stage preview bundle failed marker or 25 MiB Cloudflare Pages size check; skipped.");
      return false;
    }
    console.log("Included remote Godot stage preview bundle in dist/godot-stage-preview/");
    return true;
  } catch {
    console.log("Skipped remote Godot stage preview bundle (offline or timeout); Canvas 2D default remains active.");
    return false;
  } finally {
    clearTimeout(timeout);
    rmSync(archivePath, { force: true });
  }
}
