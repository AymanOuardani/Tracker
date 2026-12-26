// Run after every change, before pushing: node tools/stamp.mjs
// It writes a new version and the list of files into sw.js. Phones that have the app notice it and offer the update.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const root = process.argv[2] || path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const needed = f => /^(index\.html|app\.css|theme\.js|manifest\.webmanifest|js\/[\w-]+\.js|fonts\/[\w-]+\.woff2|icons\/icon-(180|192)\.png)$/.test(f);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).filter(e => !e.name.startsWith('.'))
  .flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.relative(root, path.join(d, e.name)).split(path.sep).join('/')]);

const files = walk(root).filter(needed).sort(), hash = crypto.createHash('sha256');
for (const f of files) hash.update(f).update(fs.readFileSync(path.join(root, f)));
const version = hash.digest('hex').slice(0, 10), sw = path.join(root, 'sw.js'), line = /const VERSION = '[^']*', FILES = \[[^\]]*\];/;

const text = fs.readFileSync(sw, 'utf8');
if (!line.test(text)) throw new Error('sw.js has no VERSION line');
fs.writeFileSync(sw, text.replace(line, `const VERSION = '${version}', FILES = ${JSON.stringify(['./', ...files.filter(f => f !== 'index.html')])};`));
console.log('version', version, '·', files.length, 'files');
