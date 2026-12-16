import { execSync } from "child_process";
import { writeFileSync } from "fs";

const { pomeriumCli, version } = require("../package.json");

const gitHash = execSync("git rev-parse --short HEAD");
const gitSha = execSync("git rev-parse HEAD").toString().trim();
const updateSequence = Number(process.env.POMERIUM_UPDATE_SEQUENCE || "0");
if (!Number.isSafeInteger(updateSequence) || updateSequence < 0) {
  throw new Error("Invalid update sequence");
}
const cliVersion = pomeriumCli.version;

writeFileSync(
  "./src/meta.json",
  JSON.stringify({
    gitHash: gitHash.toString().trimRight(),
    gitSha,
    updateSequence,
    cliVersion,
    desktopVersion: version,
  }),
);
