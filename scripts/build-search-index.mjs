// scripts/build-search-index.mjs
// Запуск: node scripts/build-search-index.mjs
import fs from 'node:fs';
import path from 'node:path';

const pagesDir = path.resolve('src/pages');
const outputs = [
  path.resolve('src/data/search-index.json'),
  path.resolve('public/search-index.json'),
];

function walk(dir) {
  let results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results = results.concat(walk(full));
    else if (entry.name.endsWith('.astro')) results.push(full);
  }
  return results;
}

function stripAstro(raw) {
  let body = raw.startsWith('---') ? raw.split('---').slice(2).join('---') : raw;
  body = body
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
  return body;
}

const existing = fs.existsSync(outputs[0])
  ? JSON.parse(fs.readFileSync(outputs[0], 'utf8'))
  : [];
const existingByUrl = new Map(existing.map((d) => [d.url, d]));

const docs = walk(pagesDir).map((file) => {
  const rel = path.relative(pagesDir, file).replace(/\\/g, '/');
  const url = rel === 'index.astro' ? '/' : '/' + rel.replace(/\.astro$/, '');
  const raw = fs.readFileSync(file, 'utf8');
  const titleMatch = raw.match(/<Layout\s+title="([^"]+)"/);
  const title = titleMatch ? titleMatch[1] : url;
  const prev = existingByUrl.get(url);
  const idMatch = raw.match(/SYS-[A-Z0-9-]+|CCD-\d+/);
  return {
    id: prev?.id || (idMatch ? idMatch[0] : url.toUpperCase()),
    url,
    class: prev?.class || (url.startsWith('/obj/') ? 'ОБЪЕКТ' : 'СИСТЕМНЫЙ'),
    title,
    tags: prev?.tags || [],
    text: stripAstro(raw).slice(0, 6500),
  };
});

docs.sort((a, b) => (a.url === '/' ? -1 : b.url === '/' ? 1 : a.id.localeCompare(b.id)));

for (const out of outputs) {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(docs, null, 2) + '\n', 'utf8');
}
console.log(`Updated search index: ${docs.length} docs`);
