import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import {
  isNewerUpdate,
  parseManifest,
  releaseSequence,
  releaseTag,
  UPDATE_ASSET,
  UPDATE_REPOSITORY,
  verifyInstallerFile,
  verifyManifestSubject,
  verifyUpdateManifest,
  type UpdateManifest,
} from "./update-verification";

vi.mock("sigstore", () => ({ verify: vi.fn(async () => ({})) }));

const installer = Buffer.from("test-installer");
const manifest: UpdateManifest = {
  schema: 1,
  repository: UPDATE_REPOSITORY,
  channel: "main",
  platform: "win32-x64",
  sequence: 42,
  commit: "a".repeat(40),
  version: "0.34.2",
  asset: UPDATE_ASSET,
  bytes: installer.length,
  sha256: createHash("sha256").update(installer).digest("hex"),
};
const bytes = Buffer.from(JSON.stringify(manifest));

function envelopeFor(subject: Buffer) {
  return {
    payloadType: "application/vnd.in-toto+json",
    payload: Buffer.from(
      JSON.stringify({
        _type: "https://in-toto.io/Statement/v1",
        predicateType: "https://slsa.dev/provenance/v1",
        subject: [
          {
            name: "update.json",
            digest: { sha256: createHash("sha256").update(subject).digest("hex") },
          },
        ],
      }),
    ).toString("base64"),
  };
}

describe("fork update verification", () => {
  it("only accepts valid update release tags", () => {
    expect(releaseTag(42)).toBe("desktop-main-42");
    expect(releaseSequence("desktop-main-42")).toBe(42);
    for (const value of [
      "v0.34.2",
      "desktop-main-0",
      "desktop-main-01",
      "desktop-main-../x",
      "desktop-main-9007199254740992",
      null,
    ]) {
      expect(releaseSequence(value)).toBeUndefined();
    }
  });

  it("validates the signed manifest schema and fixed distribution source", () => {
    expect(parseManifest(bytes)).toEqual(manifest);
    for (const changes of [
      { repository: "other/repo" },
      { channel: "dev" },
      { asset: "../malicious.exe" },
      { bytes: 2 ** 40 },
      { sha256: "x" },
      { commit: "short" },
      { sequence: -1 },
    ]) {
      expect(() =>
        parseManifest(Buffer.from(JSON.stringify({ ...manifest, ...changes }))),
      ).toThrow();
    }
  });

  it("rejects old releases, equal sequences and already-installed commits", () => {
    const differentCommit = "b".repeat(40);
    expect(isNewerUpdate(manifest, 41, differentCommit)).toBe(true);
    expect(isNewerUpdate(manifest, 42, differentCommit)).toBe(false);
    expect(isNewerUpdate(manifest, 43, differentCommit)).toBe(false);
    expect(isNewerUpdate(manifest, 41, manifest.commit)).toBe(false);
  });

  it("binds the DSSE subject to the manifest bytes and rejects tampering", () => {
    expect(() => verifyManifestSubject(bytes, envelopeFor(bytes))).not.toThrow();
    expect(() =>
      verifyManifestSubject(Buffer.concat([bytes, Buffer.from(" ")]), envelopeFor(bytes)),
    ).toThrow("digest");
    expect(() =>
      verifyManifestSubject(bytes, { ...envelopeFor(bytes), payloadType: "other" }),
    ).toThrow();
  });

  it("requires the expected sequence and verified signature policy", async () => {
    const { verify } = await import("sigstore");
    const bundle = Buffer.from(
      JSON.stringify({
        verificationMaterial: { certificate: {} },
        dsseEnvelope: envelopeFor(bytes),
      }),
    );
    await expect(verifyUpdateManifest(bytes, bundle, 42)).resolves.toEqual(manifest);
    expect(verify).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        certificateIssuer: "https://token.actions.githubusercontent.com",
        certificateIdentityURI: expect.stringContaining("windows-installer"),
        certificateOIDs: expect.objectContaining({
          "1.3.6.1.4.1.57264.1.13": manifest.commit,
          "1.3.6.1.4.1.57264.1.14": "refs/heads/main",
          "1.3.6.1.4.1.57264.1.15": "1421919333",
        }),
      }),
    );
    await expect(verifyUpdateManifest(bytes, bundle, 43)).rejects.toThrow("sequence");
    vi.mocked(verify).mockRejectedValueOnce(new Error("invalid signature"));
    await expect(verifyUpdateManifest(bytes, bundle, 42)).rejects.toThrow("invalid signature");
  });

  it("rejects a corrupted or truncated installer", async () => {
    const dir = await mkdtemp(join(tmpdir(), "ksyu-update-test-"));
    try {
      const file = join(dir, UPDATE_ASSET);
      await writeFile(file, installer);
      await expect(verifyInstallerFile(file, manifest)).resolves.toBeUndefined();
      await writeFile(file, Buffer.alloc(installer.length));
      await expect(verifyInstallerFile(file, manifest)).rejects.toThrow("SHA-256");
      await writeFile(file, "x");
      await expect(verifyInstallerFile(file, manifest)).rejects.toThrow("size");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
