import { readFileSync } from "node:fs";

const [beforeReportFile, beforeLockFile, afterReportFile, afterLockFile] = process.argv.slice(2);

function readJSON(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function highFindings(reportFile, lockFile) {
  const report = readJSON(reportFile);
  const { packages } = readJSON(lockFile);
  if (report.error || !report.metadata || !report.vulnerabilities || !packages) {
    throw new Error("npm audit did not produce a complete vulnerability report");
  }
  const findings = [];
  for (const [name, vulnerability] of Object.entries(report.vulnerabilities)) {
    if (!["high", "critical"].includes(vulnerability.severity)) continue;
    const advisories = vulnerability.via
      .map((via) => (typeof via === "string" ? via : String(via.source ?? via.url)))
      .sort()
      .join(",");
    for (const node of vulnerability.nodes) {
      const version = packages[node]?.version;
      if (!version) throw new Error(`Audit node missing from lock: ${node}`);
      findings.push(`${name} ${version} (${node}): ${advisories}`);
    }
  }
  return findings;
}

const baseline = new Set(highFindings(beforeReportFile, beforeLockFile));
const current = highFindings(afterReportFile, afterLockFile);
const newlyIntroduced = current.filter((finding) => !baseline.has(finding));

for (const finding of current) {
  console.log(`${baseline.has(finding) ? "Existing" : "NEW"} high/critical finding: ${finding}`);
}
if (newlyIntroduced.length > 0) {
  throw new Error("New high/critical dependency vulnerabilities found");
}
console.log("No new high/critical dependency findings compared with the PR base.");
