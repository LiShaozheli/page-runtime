import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const dir = path.dirname(url.fileURLToPath(import.meta.url));

function measure(file) {
  const text = fs.readFileSync(path.join(dir, file), 'utf8');
  const lines = text.split(/\r?\n/);
  const code = lines.filter((line) => {
    const t = line.trim();
    return t && !t.startsWith('//') && !t.startsWith('/*') && !t.startsWith('*') && !t.startsWith('*/');
  });
  const hooks = (text.match(/\b(?:useState|useEffect|useMemo|useRef|useForm)\s*(?:<[^>]*>)?\s*\(/g) || []).length;
  return { file, physical: lines.length, code: code.length, hooks };
}

for (const file of ['config-page.tsx', 'manual-page.tsx']) {
  const r = measure(file);
  console.log(`${r.file}\tphysical_lines=${r.physical}\tcode_lines=${r.code}\thook_or_form_calls=${r.hooks}`);
}
