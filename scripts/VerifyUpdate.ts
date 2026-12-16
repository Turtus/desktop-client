import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { verifyInstallerFile, verifyUpdateManifest } from "../src/main/update-verification";

async function main() {
  const sequence = Number(process.env.GITHUB_RUN_NUMBER);
  const [manifestPath, bundlePath, installerPath] = process.argv.slice(2);
  const bytes = await readFile(manifestPath);
  const bundle = await readFile(bundlePath);
  const manifest = await verifyUpdateManifest(bytes, bundle, sequence);
  assert.equal(manifest.commit, process.env.GITHUB_SHA);
  await verifyInstallerFile(installerPath, manifest);
  // A valid signature over a different manifest must not be accepted.
  await assert.rejects(
    verifyUpdateManifest(Buffer.concat([bytes, Buffer.from(" ")]), bundle, sequence),
    /Signed manifest digest does not match/,
  );
  console.log(`Client verification succeeded for release ${sequence}: ${manifest.commit}`);
}

void main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
