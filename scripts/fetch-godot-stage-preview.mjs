import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const EXPECTED_MARKER = "koolo-stage-v1";
const DEFAULT_BUNDLE_URL =
  "https://github.com/magic76/magic76.github.io/releases/download/godot-stage-preview/godot-stage-preview.tar.gz";

function hasValidPreview(dir) {
  try {
    return (
      existsSync(join(dir, "index.html")) &&
      existsSync(join(dir, "index.wasm")) &&
      existsSync(join(dir, "index.pck")) &&
      readFileSync(join(dir, "ready.txt"), "utf8").trim() === EXPECTED_MARKER
    );
  } catch {
    return false;
  }
}

/**
 * Best-effort inclusion of the opt-in Godot stage preview bundle into Cloudflare Pages dist/.
 * Never fails the site build if the preview release is absent or network is unavailable.
 */
export async function includeGodotStagePreview(root, outDir) {
  if (process.env.CREW_SKIP_GODOT_PREVIEW === "1") return false;
  const targetDir = join(outDir, "godot-stage-preview");
  const localPreviewDir = join(root, "web-spa", "godot-stage-preview");

  if (hasValidPreview(localPreviewDir)) {
    mkdirSync(targetDir, { recursive: true });
    for (const file of ["index.html", "index.js", "index.wasm", "index.pck", "ready.txt"]) {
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
    mkdirSync(targetDir, { recursive: true });
    execFileSync("tar", ["-xzf", archivePath, "-C", targetDir], { stdio: "ignore" });
    if (!hasValidPreview(targetDir)) {
      rmSync(targetDir, { recursive: true, force: true });
      console.log("Godot stage preview bundle failed marker check; skipped.");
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
