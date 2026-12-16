# Verify a КСЮ Windows installer

Download the latest verified release from [Turtus/desktop-client](https://github.com/Turtus/desktop-client/releases/latest), or the final `pomerium-desktop-windows-x64` artifact from a successful [Windows installer workflow](https://github.com/Turtus/desktop-client/actions/workflows/windows-installer.yml).
The ZIP contains the installer, its SHA-256 checksum, and a Sigstore/GitHub
artifact attestation (`installer.attestation.jsonl`). The intermediate
`windows-x64-unsigned-build` artifact is not a verified release.

After extracting the ZIP, use a current authenticated GitHub CLI (`gh`) in
PowerShell:

```powershell
$installer = Get-ChildItem -File -Filter '*.exe'
if (@($installer).Count -ne 1) { throw "Expected exactly one installer" }
$result = gh attestation verify $installer.FullName --repo Turtus/desktop-client --bundle installer.attestation.jsonl --cert-identity 'https://github.com/Turtus/desktop-client/.github/workflows/windows-installer.yml@refs/heads/main' --source-ref refs/heads/main --deny-self-hosted-runners --format json
if ($LASTEXITCODE -ne 0) { throw "Installer attestation verification failed" }
$verified = @($result | ConvertFrom-Json)
if ($verified.Count -eq 0 -or @($verified | Where-Object { $_.verificationResult.signature.certificate.sourceRepositoryIdentifier -ne "1421919333" }).Count -ne 0) { throw "Unexpected source repository ID" }
"Installer attestation verified"
```

The command also checks the immutable repository ID (`1421919333`).
To pin a specific build, add `--source-digest` followed by the
full commit SHA shown on the successful workflow run. Do not run an installer
whose verification failed. The release also contains `update.json` and `update.bundle.json` for the built-in updater.

The workflow verifies the exact installer digest, signature, repository ID,
workflow identity, source ref, and source commit before creating the final
artifact. This is a detached cryptographic attestation, not a Windows
Authenticode signature. Windows can still identify the executable as an
unknown publisher; a trusted Authenticode certificate would require separate
provisioning. Attestation does not protect against compromise of the trusted
repository or its build workflow.

Reference: [GitHub CLI attestation verification](https://cli.github.com/manual/gh_attestation_verify).

## Automatic updates

Install a verified release once to bootstrap the fork updater. It checks
the fork's GitHub Releases on Windows x64 shortly after startup and every
four hours. It accepts only a newer `desktop-main-N` release whose signed
manifest binds the exact installer size and SHA-256 digest to the main
commit. Sigstore verifies the pinned GitHub workflow identity, issuer,
repository ID, source ref, commit and GitHub-hosted runner; the client also
checks the signed in-toto subject against the manifest bytes. The installer
is downloaded from this release only and checked again before execution.
No GitHub credentials are needed in the client.

The user must approve installation and restart. Active connections are
temporarily disconnected; existing autostart settings still apply.
A failed network, signature or file-integrity check does not install anything.
The sequence number is independent of the original Pomerium version and
prevents accepting older or equal builds. Unsigned or non-main releases are
ignored. No updates are published to upstream Pomerium. The Windows
Authenticode limitation described above still applies.
