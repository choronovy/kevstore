const fs = require("node:fs");
const path = require("node:path");

const desktopDir = path.resolve(__dirname, "..");
const repoRoot = path.resolve(desktopDir, "..");
const srcRenderer = path.join(desktopDir, "renderer-bs");
const outDir = path.join(desktopDir, "dist-renderer");
const assetsRoot = path.join(repoRoot, "assets");
const outAssets = path.join(outDir, "assets");

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
fs.cpSync(srcRenderer, outDir, { recursive: true });

const assetFolders = [
  "css",
  "img",
  "js",
  "vendor/bootstrap",
  "vendor/bootstrap-icons",
  "vendor/apexcharts",
];

for (const rel of assetFolders) {
  const from = path.join(assetsRoot, rel);
  const to = path.join(outAssets, rel);
  if (fs.existsSync(from)) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.cpSync(from, to, { recursive: true });
  }
}

console.log(`Built pure Bootstrap renderer into ${outDir}`);
