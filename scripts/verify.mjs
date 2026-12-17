// Verification harness for Cloudnest pure helpers (photo filenames, couple header formatting, pairing, GitHub OTA slugs).
import assert from 'node:assert/strict';

// 1. Verify photo filename sanitization & deduplication pattern
function buildPhotoFileName(placeName, dateStr, existingNames = []) {
  const cleanPlace =
    (placeName || 'CloudnestDate')
      .trim()
      .replace(/[\\/:*?"<>|]/g, '')
      .replace(/\s+/g, '_')
      .slice(0, 40) || 'CloudnestDate';
  const cleanDate = /^\d{4}-\d{2}-\d{2}/.test(dateStr)
    ? dateStr.slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const base = `${cleanPlace}_${cleanDate}`;
  let candidate = `${base}.jpg`;
  let idx = 2;
  const set = new Set(existingNames.map((n) => n.toLowerCase()));
  while (set.has(candidate.toLowerCase())) {
    candidate = `${base}_${idx}.jpg`;
    idx += 1;
  }
  return candidate;
}

assert.equal(buildPhotoFileName('Chowking Malinta', '2026-12-14'), 'Chowking_Malinta_2026-12-14.jpg');
assert.equal(
  buildPhotoFileName('Chowking Malinta', '2026-12-14', ['Chowking_Malinta_2026-12-14.jpg']),
  'Chowking_Malinta_2026-12-14_2.jpg'
);

// 2. Verify GitHub repository slug normalization for OTA updates
function normalizeGithubRepo(raw = '') {
  const input = (raw || '').trim();
  if (!input) return '';
  const urlMatch = input.match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i);
  let slug = urlMatch?.[1] || input;
  slug = slug.replace(/^\/+|\/+$/g, '').replace(/\.git$/i, '');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(slug)) return '';
  return slug;
}

assert.equal(normalizeGithubRepo('https://github.com/joshpuzon16/cloudnest.git'), 'joshpuzon16/cloudnest');
assert.equal(normalizeGithubRepo('joshpuzon16/cloudnest/'), 'joshpuzon16/cloudnest');
assert.equal(normalizeGithubRepo('not-a-repo'), '');

// 3. Verify solo/couple header name formatting (no dangling &)
function formatCoupleNames(partnerA, partnerB) {
  const a = (partnerA || '').trim();
  const b = (partnerB || '').trim();
  if (a && b) return `${a} & ${b}`;
  if (a) return a;
  if (b) return b;
  return 'Memory Nest';
}
assert.equal(formatCoupleNames('Me', 'Andrea'), 'Me & Andrea');
assert.equal(formatCoupleNames('Me', ''), 'Me');
assert.equal(formatCoupleNames('', 'Andrea'), 'Andrea');
assert.equal(formatCoupleNames('', ''), 'Memory Nest');

// 4. Verify couple pairing link & code normalization
function normalizePairInput(raw) {
  let s = (raw || '').trim();
  if (!s) return '';
  const urlMatch = s.match(/(?:pair[=/]|code=)([A-Za-z0-9-]{4,32})/i);
  if (urlMatch?.[1]) {
    s = urlMatch[1];
  } else {
    const tokenMatch = s.match(/\bNEST-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}\b/i);
    if (tokenMatch?.[0]) s = tokenMatch[0];
  }
  const clean = s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length === 12 && clean.startsWith('NEST')) {
    return `NEST-${clean.slice(4, 8)}-${clean.slice(8, 12)}`;
  }
  if (clean.length === 8) {
    return `NEST-${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
  }
  return s.toUpperCase().replace(/\s+/g, '-').slice(0, 32);
}
assert.equal(normalizePairInput('nest-7k4m-92qx'), 'NEST-7K4M-92QX');
assert.equal(normalizePairInput('cloudnest://pair/NEST-7K4M-92QX'), 'NEST-7K4M-92QX');
assert.equal(normalizePairInput('https://cloudnest.app/?pair=7k4m92qx'), 'NEST-7K4M-92QX');
assert.equal(
  normalizePairInput('Join our shared Cloudnest!\nPairing Link: cloudnest://pair/NEST-AB12-CD34\nPairing Code: NEST-AB12-CD34'),
  'NEST-AB12-CD34'
);

console.log('All Cloudnest logic assertions passed.');
