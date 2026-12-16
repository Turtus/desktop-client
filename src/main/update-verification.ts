import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

import { type Bundle, verify } from "sigstore";

export const UPDATE_REPOSITORY = "Turtus/desktop-client";
export const UPDATE_ASSET = "Pomerium-Desktop-Setup.exe";
export const UPDATE_REF = "refs/heads/main";
export const MAX_INSTALLER_BYTES = 1024 * 1024 * 1024;
export const MAX_MANIFEST_BYTES = 64 * 1024;
export const MAX_BUNDLE_BYTES = 2 * 1024 * 1024;
const WORKFLOW_IDENTITY =
  "^https://github\\.com/Turtus/desktop-client/\\.github/workflows/windows-installer\\.yml@refs/heads/main$";
const OID = "1.3.6.1.4.1.57264.1.";

export interface UpdateManifest {
  schema: 1;
  repository: typeof UPDATE_REPOSITORY;
  channel: "main";
  platform: "win32-x64";
  sequence: number;
  commit: string;
  version: string;
  asset: typeof UPDATE_ASSET;
  bytes: number;
  sha256: string;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const releaseTag = (sequence: number): string => `desktop-main-${sequence}`;

export function releaseSequence(tag: unknown): number | undefined {
  if (typeof tag !== "string" || !/^desktop-main-[1-9][0-9]*$/.test(tag)) return undefined;
  const sequence = Number(tag.slice("desktop-main-".length));
  return Number.isSafeInteger(sequence) ? sequence : undefined;
}

export function parseManifest(bytes: Buffer): UpdateManifest {
  if (bytes.length === 0 || bytes.length > MAX_MANIFEST_BYTES) {
    throw new Error("Invalid update manifest size");
  }
  const value: unknown = JSON.parse(bytes.toString("utf8"));
  if (
    !isObject(value) ||
    value.schema !== 1 ||
    value.repository !== UPDATE_REPOSITORY ||
    value.channel !== "main" ||
    value.platform !== "win32-x64" ||
    value.asset !== UPDATE_ASSET ||
    typeof value.sequence !== "number" ||
    !Number.isSafeInteger(value.sequence) ||
    value.sequence <= 0 ||
    typeof value.commit !== "string" ||
    !/^[0-9a-f]{40}$/.test(value.commit) ||
    typeof value.version !== "string" ||
    value.version.length > 64 ||
    !/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(value.version) ||
    typeof value.bytes !== "number" ||
    !Number.isSafeInteger(value.bytes) ||
    value.bytes <= 0 ||
    value.bytes > MAX_INSTALLER_BYTES ||
    typeof value.sha256 !== "string" ||
    !/^[0-9a-f]{64}$/.test(value.sha256)
  ) {
    throw new Error("Invalid update manifest");
  }
  return value as unknown as UpdateManifest;
}

// The DSSE signature authenticates the in-toto statement, not the raw manifest.
// Independently bind the signed subject digest to the exact manifest bytes.
export function verifyManifestSubject(bytes: Buffer, envelope: unknown): void {
  if (
    !isObject(envelope) ||
    envelope.payloadType !== "application/vnd.in-toto+json" ||
    typeof envelope.payload !== "string"
  ) {
    throw new Error("Invalid DSSE envelope");
  }
  const statement: unknown = JSON.parse(Buffer.from(envelope.payload, "base64").toString("utf8"));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  if (
    !isObject(statement) ||
    statement._type !== "https://in-toto.io/Statement/v1" ||
    statement.predicateType !== "https://slsa.dev/provenance/v1" ||
    !Array.isArray(statement.subject) ||
    !statement.subject.some(
      (subject: unknown) =>
        isObject(subject) &&
        subject.name === "update.json" &&
        isObject(subject.digest) &&
        subject.digest.sha256 === sha256,
    )
  ) {
    throw new Error("Signed manifest digest does not match");
  }
}

export async function verifyUpdateManifest(
  bytes: Buffer,
  bundleBytes: Buffer,
  sequence: number,
  tufCachePath?: string,
): Promise<UpdateManifest> {
  const manifest = parseManifest(bytes);
  if (manifest.sequence !== sequence) throw new Error("Update release sequence does not match");
  if (bundleBytes.length === 0 || bundleBytes.length > MAX_BUNDLE_BYTES) {
    throw new Error("Invalid attestation size");
  }
  const bundle: unknown = JSON.parse(bundleBytes.toString("utf8"));
  if (
    !isObject(bundle) ||
    !isObject(bundle.verificationMaterial) ||
    (!isObject(bundle.verificationMaterial.certificate) &&
      !isObject(bundle.verificationMaterial.x509CertificateChain)) ||
    !isObject(bundle.dsseEnvelope)
  ) {
    throw new Error("Expected a certificate-backed DSSE bundle");
  }
  // Use Sigstore's authenticated TUF trust root and require the complete signing
  // identity, immutable repository ID, source branch/commit, and hosted runner.
  await verify(bundle as unknown as Bundle, {
    certificateIssuer: "https://token.actions.githubusercontent.com",
    certificateIdentityURI: WORKFLOW_IDENTITY,
    certificateOIDs: {
      [OID + "11"]: "github-hosted",
      [OID + "13"]: manifest.commit,
      [OID + "14"]: UPDATE_REF,
      [OID + "15"]: "1421919333",
    },
    ctLogThreshold: 1,
    tlogThreshold: 1,
    tufCachePath,
    timeout: 10000,
  });
  verifyManifestSubject(bytes, bundle.dsseEnvelope);
  return manifest;
}

export function isNewerUpdate(
  manifest: UpdateManifest,
  installedSequence: number,
  installedCommit: string,
): boolean {
  return manifest.sequence > installedSequence && manifest.commit !== installedCommit;
}

export async function verifyInstallerFile(file: string, manifest: UpdateManifest): Promise<void> {
  const info = await stat(file);
  if (!info.isFile() || info.size !== manifest.bytes) throw new Error("Installer size mismatch");
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  if (hash.digest("hex") !== manifest.sha256) throw new Error("Installer SHA-256 mismatch");
}
