import { Capacitor } from '@capacitor/core';
import { CloudnestNativeBridge, DEFAULT_GITHUB_OTA_REPO } from './storageService';

declare const __CLOUDNEST_APP_VERSION__: string;
declare const __CLOUDNEST_BUILD_ID__: string;
declare const __CLOUDNEST_BUILD_TIME__: number;

export interface OtaManifest {
  buildId: string;
  versionName: string;
  notes?: string;
  bundleUrl: string;
  minNativeVersionCode?: number;
  apkUrl?: string;
  releasedAt?: number;
}

export interface InstalledVersionState {
  nativeVersionCode: number;
  nativeVersionName: string;
  runningVersionName: string;
  activeBuildId: string;
  isUsingOtaBundle: boolean;
}

export interface OtaCheckResult {
  status: 'up-to-date' | 'update-available' | 'apk-required' | 'unconfigured' | 'error';
  repo: string;
  installed: InstalledVersionState;
  manifest?: OtaManifest;
  error?: string;
}

export function normalizeGithubRepo(raw?: string): string {
  const input = (raw || '').trim();
  if (!input) return '';
  const urlMatch = input.match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i);
  let slug = urlMatch?.[1] || input;
  slug = slug.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(slug)) return '';
  return slug;
}

export function getBundledVersionInfo(): InstalledVersionState {
  const ver = typeof __CLOUDNEST_APP_VERSION__ !== 'undefined' ? __CLOUDNEST_APP_VERSION__ : '1.2.0';
  return {
    nativeVersionCode: 2,
    nativeVersionName: ver,
    runningVersionName: ver,
    activeBuildId: typeof __CLOUDNEST_BUILD_ID__ !== 'undefined' ? __CLOUDNEST_BUILD_ID__ : '1.2.0',
    isUsingOtaBundle: false,
  };
}

export async function getInstalledVersion(): Promise<InstalledVersionState> {
  const base = getBundledVersionInfo();
  if (!Capacitor.isNativePlatform()) return base;
  try {
    const info = await CloudnestNativeBridge.getInstalledBundleInfo();
    const otaBuildId = (info.otaBuildId || '').trim();
    const nativeVersionName = info.nativeVersionName || base.nativeVersionName;
    const runningVersionName =
      compareSemver(base.runningVersionName, nativeVersionName) > 0
        ? base.runningVersionName
        : nativeVersionName;
    return {
      nativeVersionCode: info.nativeVersionCode || base.nativeVersionCode,
      nativeVersionName,
      runningVersionName,
      activeBuildId: otaBuildId || base.activeBuildId,
      isUsingOtaBundle: Boolean(otaBuildId),
    };
  } catch {
    return base;
  }
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split(/[.-]/).map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split(/[.-]/).map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

async function fetchManifestJson(url: string): Promise<OtaManifest | null> {
  let rawText = '';
  if (Capacitor.isNativePlatform()) {
    try {
      const nativeRes = await CloudnestNativeBridge.fetchUrlText({ url });
      if (nativeRes?.ok && nativeRes.body) {
        rawText = nativeRes.body;
      }
    } catch {
      return null;
    }
  } else {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return null;
      rawText = await res.text();
    } catch {
      return null;
    }
  }

  try {
    const parsed = JSON.parse(rawText) as Partial<OtaManifest>;
    if (!parsed?.buildId || !parsed?.bundleUrl?.startsWith('https://')) {
      return null;
    }
    return {
      buildId: String(parsed.buildId),
      versionName: String(parsed.versionName || parsed.buildId),
      notes: parsed.notes ? String(parsed.notes) : undefined,
      bundleUrl: String(parsed.bundleUrl),
      minNativeVersionCode:
        typeof parsed.minNativeVersionCode === 'number' ? parsed.minNativeVersionCode : 1,
      apkUrl: parsed.apkUrl ? String(parsed.apkUrl) : undefined,
      releasedAt: typeof parsed.releasedAt === 'number' ? parsed.releasedAt : undefined,
    };
  } catch {
    return null;
  }
}

export async function checkForGithubOtaUpdate(rawRepo?: string): Promise<OtaCheckResult> {
  const repo = normalizeGithubRepo(rawRepo || DEFAULT_GITHUB_OTA_REPO);
  const installed = await getInstalledVersion();
  if (!repo) {
    return { status: 'unconfigured', repo: '', installed };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'error', repo, installed, error: 'Offline' };
  }

  // On web browsers, upgrades reload directly from hosting; OTA zip checks only run inside native APK
  if (!Capacitor.isNativePlatform()) {
    return { status: 'up-to-date', repo, installed };
  }

  const stamp = Date.now();
  const candidates = [
    `https://github.com/${repo}/releases/latest/download/cloudnest-ota-manifest.json?t=${stamp}`,
  ];

  let manifest: OtaManifest | null = null;
  for (const url of candidates) {
    manifest = await fetchManifestJson(url);
    if (manifest) break;
  }

  if (!manifest) {
    return {
      status: 'up-to-date',
      repo,
      installed,
    };
  }

  if (manifest.buildId === installed.activeBuildId) {
    return { status: 'up-to-date', repo, installed, manifest };
  }

  const builtAt = typeof __CLOUDNEST_BUILD_TIME__ !== 'undefined' ? __CLOUDNEST_BUILD_TIME__ : 0;
  const newerSemver = compareSemver(manifest.versionName, installed.runningVersionName) > 0;
  const newerReleaseTime =
    typeof manifest.releasedAt === 'number' && !installed.isUsingOtaBundle
      ? manifest.releasedAt > builtAt
      : true;

  if (!newerSemver && !newerReleaseTime) {
    return { status: 'up-to-date', repo, installed, manifest };
  }

  if ((manifest.minNativeVersionCode || 1) > installed.nativeVersionCode) {
    return {
      status: 'apk-required',
      repo,
      installed,
      manifest: {
        ...manifest,
        apkUrl: manifest.apkUrl || `https://github.com/${repo}/releases/latest`,
      },
    };
  }

  return {
    status: 'update-available',
    repo,
    installed,
    manifest,
  };
}

export async function installGithubOtaUpdate(
  manifest: OtaManifest
): Promise<{ ok: boolean; error?: string }> {
  if (!Capacitor.isNativePlatform()) {
    window.location.reload();
    return { ok: true };
  }
  try {
    const res = await CloudnestNativeBridge.applyOtaBundle({
      bundleUrl: manifest.bundleUrl,
      buildId: manifest.buildId,
    });
    return { ok: Boolean(res?.ok) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not download update bundle.',
    };
  }
}
