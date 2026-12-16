import { spawn } from "node:child_process";
import { mkdir, mkdtemp, open, rm } from "node:fs/promises";
import { join } from "node:path";

import { app, dialog } from "electron";
import log from "electron-log";

import metadata from "../meta.json";
import {
  isNewerUpdate,
  MAX_BUNDLE_BYTES,
  MAX_MANIFEST_BYTES,
  releaseSequence,
  releaseTag,
  UPDATE_ASSET,
  UPDATE_REPOSITORY,
  verifyInstallerFile,
  verifyUpdateManifest,
  type UpdateManifest,
} from "./update-verification";

const RELEASE_API = `https://api.github.com/repos/${UPDATE_REPOSITORY}/releases/latest`;
const RELEASE_DOWNLOAD = `https://github.com/${UPDATE_REPOSITORY}/releases/download`;
const ALLOWED_HOSTS = new Set([
  "api.github.com",
  "github.com",
  "release-assets.githubusercontent.com",
  "objects.githubusercontent.com",
  "github-releases.githubusercontent.com",
]);
const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000;

function assertDownloadURL(url: URL): void {
  if (
    url.protocol !== "https:" ||
    (url.port !== "" && url.port !== "443") ||
    url.username ||
    url.password ||
    !ALLOWED_HOSTS.has(url.hostname)
  ) {
    throw new Error("Unexpected update download origin");
  }
}

async function getResponse(url: string, timeout: number): Promise<Response> {
  const signal = AbortSignal.timeout(timeout);
  let current = new URL(url);
  for (let i = 0; i <= 5; i++) {
    assertDownloadURL(current);
    const response = await fetch(current, {
      redirect: "manual",
      signal,
      headers: { "User-Agent": "KSYU-Desktop-Updater", Accept: "*/*" },
      cache: "no-store",
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) throw new Error("Update redirect without location");
      current = new URL(location, current);
      continue;
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new Error(`Update download failed: HTTP ${response.status}`);
    }
    return response;
  }
  throw new Error("Too many update redirects");
}

async function readSmallFile(url: string, limit: number): Promise<Buffer> {
  const response = await getResponse(url, 60000);
  const reader = response.body!.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error("Update metadata exceeds allowed size");
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function downloadInstaller(
  url: string,
  file: string,
  manifest: UpdateManifest,
): Promise<void> {
  const response = await getResponse(url, 10 * 60 * 1000);
  const reader = response.body!.getReader();
  let size = 0;
  try {
    const out = await open(file, "wx", 0o600);
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > manifest.bytes) throw new Error("Installer exceeds signed size");
        await out.writeFile(value);
      }
    } finally {
      await out.close();
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  await verifyInstallerFile(file, manifest);
}

async function launchInstaller(file: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(file, ["--updated", "/S", "--force-run"], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

export function startForkUpdater(): void {
  // Release builds carry a monotonically increasing workflow run number.
  // Never update local/dev builds or non-Windows builds.
  if (
    !app.isPackaged ||
    process.platform !== "win32" ||
    process.arch !== "x64" ||
    !Number.isSafeInteger(metadata.updateSequence) ||
    metadata.updateSequence <= 0
  ) {
    return;
  }

  const cacheDir = join(app.getPath("userData"), "fork-update-downloads");
  const trustCache = join(app.getPath("userData"), "fork-update-trust");
  let checking = false;
  let quitting = false;

  const check = async () => {
    if (checking || quitting) return;
    checking = true;
    let tempDir: string | undefined;
    let handedOff = false;
    let installing = false;
    try {
      const release: unknown = JSON.parse(
        (await readSmallFile(RELEASE_API, 1024 * 1024)).toString("utf8"),
      );
      if (typeof release !== "object" || release === null) return;
      const { tag_name, draft, prerelease } = release as {
        tag_name?: unknown;
        draft?: unknown;
        prerelease?: unknown;
      };
      if (draft !== false || prerelease !== false) return;
      const sequence = releaseSequence(tag_name);
      if (sequence === undefined || sequence <= metadata.updateSequence || quitting) return;

      const base = `${RELEASE_DOWNLOAD}/${releaseTag(sequence)}`;
      const [manifestBytes, bundleBytes] = await Promise.all([
        readSmallFile(`${base}/update.json`, MAX_MANIFEST_BYTES),
        readSmallFile(`${base}/update.bundle.json`, MAX_BUNDLE_BYTES),
      ]);
      const manifest = await verifyUpdateManifest(manifestBytes, bundleBytes, sequence, trustCache);
      if (!isNewerUpdate(manifest, metadata.updateSequence, metadata.gitSha) || quitting) return;

      // The verified manifest contains a digest and size, never a download URL.
      await mkdir(cacheDir, { recursive: true });
      tempDir = await mkdtemp(join(cacheDir, "update-"));
      const file = join(tempDir, UPDATE_ASSET);
      await downloadInstaller(`${base}/${UPDATE_ASSET}`, file, manifest);
      if (quitting) return;

      const answer = await dialog.showMessageBox({
        type: "info",
        title: "КСЮ — verified update",
        message: `КСЮ ${manifest.version}-${manifest.commit.slice(0, 7)} is ready`,
        detail:
          "The GitHub signature and installer checksum have been verified. Restarting will temporarily disconnect active connections.",
        buttons: ["Install and restart", "Later"],
        defaultId: 1,
        cancelId: 1,
        noLink: true,
      });
      if (answer.response !== 0 || quitting) return;

      installing = true;
      // Recheck the bytes immediately before starting the installer.
      await verifyInstallerFile(file, manifest);
      await launchInstaller(file);
      handedOff = true;
      quitting = true;
      app.quit();
    } catch (error) {
      log.warn("КСЮ update rejected or unavailable:", error);
      if (installing && !quitting) {
        dialog.showErrorBox(
          "Update not installed",
          "The verified update could not be installed. The existing client will continue running.",
        );
      }
    } finally {
      if (tempDir && !handedOff) {
        await rm(tempDir, { recursive: true, force: true }).catch(() => {});
      }
      checking = false;
    }
  };

  // Remove leftover downloads from a previous successful installation. A
  // currently exiting NSIS process may still hold its file open; retry on a later start.
  const initial = setTimeout(() => {
    void rm(cacheDir, { recursive: true, force: true })
      .catch(() => {})
      .then(check);
  }, 15000);
  const interval = setInterval(() => void check(), CHECK_INTERVAL_MS);
  app.once("before-quit", () => {
    quitting = true;
    clearTimeout(initial);
    clearInterval(interval);
  });
}
