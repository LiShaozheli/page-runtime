import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const dir = path.dirname(url.fileURLToPath(import.meta.url));

function count(text) {
  const lines = text.split(/\r?\n/);
  const code = lines.filter((line) => {
    const t = line.trim();
    return t && !t.startsWith('//') && !t.startsWith('/*') && !t.startsWith('*') && !t.startsWith('*/');
  });
  return { physical: lines.length, code: code.length };
}

const config = count(fs.readFileSync(path.join(dir, 'config-page.tsx'), 'utf8'));
console.log('PageRuntime rewrite (config-page.tsx):', config);

// 可选：传入原页面目录（含 index.tsx 与 constants.tsx）以复算对比。
const originalDir = process.argv[2];
if (originalDir) {
  const origIndex = count(fs.readFileSync(path.join(originalDir, 'index.tsx'), 'utf8'));
  const origConst = count(fs.readFileSync(path.join(originalDir, 'constants.tsx'), 'utf8'));
  const orig = { physical: origIndex.physical + origConst.physical, code: origIndex.code + origConst.code };
  console.log('Original page (index.tsx + constants.tsx):', orig);
  console.log('reduction physical:', (((orig.physical - config.physical) / orig.physical) * 100).toFixed(1) + '%');
  console.log('reduction code:', (((orig.code - config.code) / orig.code) * 100).toFixed(1) + '%');
} else {
  console.log('Original counts recorded in README.md (internal page not included in this repo): physical=604, code=599');
}
