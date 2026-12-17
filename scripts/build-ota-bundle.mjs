import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const distDir = path.join(root, 'dist');
const outDir = path.join(root, 'ota-out');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('dist/index.html not found. Run npm run build first.');
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

const zipPath = path.join(outDir, 'cloudnest-ota-bundle.zip');
if (process.platform === 'win32') {
  execSync(
    `powershell -NoProfile -Command "Compress-Archive -Path '${distDir}\\*' -DestinationPath '${zipPath}' -Force"`,
    { stdio: 'inherit' }
  );
} else {
  execSync(`cd "${distDir}" && zip -qr "${zipPath}" .`, { stdio: 'inherit' });
}

const repo =
  (process.env.GITHUB_REPOSITORY || process.env.VITE_GITHUB_OTA_REPO || '').trim() ||
  'Notqt/cloudnest';
const sha = (process.env.GITHUB_SHA || '').slice(0, 7);
const buildId =
  (process.env.CLOUDNEST_BUILD_ID || '').trim() ||
  (sha ? `${pkg.version}+${sha}` : `${pkg.version}+${Date.now()}`);

const bundleUrl = repo
  ? `https://github.com/${repo}/releases/latest/download/cloudnest-ota-bundle.zip`
  : '';

const manifest = {
  buildId,
  versionName: pkg.version,
  notes: process.env.OTA_NOTES || 'Latest Cloudnest improvements and visual polish.',
  bundleUrl,
  minNativeVersionCode: 2,
  apkUrl: repo ? `https://github.com/${repo}/releases/latest` : '',
  releasedAt: Date.now(),
};

fs.writeFileSync(
  path.join(outDir, 'cloudnest-ota-manifest.json'),
  JSON.stringify(manifest, null, 2) + '\n',
  'utf8'
);

console.log('Generated Cloudnest OTA release artifacts:', outDir);
