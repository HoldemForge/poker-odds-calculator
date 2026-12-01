// Builds the static site into dist/, laid out exactly as it is served:
//   dist/poker-odds-calculator/index.html + sw.js      English page and its service worker
//   dist/zh/poker-odds-calculator/index.html + sw.js   Chinese page and its service worker
//   dist/calc/…                                        scripts, styles, fonts, images, manifests and holdem-core itself
// No bundler: src/ is copied as is, and holdem-core's ES module build is copied from node_modules
// (the exact version in package-lock.json), with a banner and without the source-map comment.
// Each sw.js is src/sw.js with its page, the files to keep offline, and a version hash of all of them.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const out = join(root, process.argv[2] || 'dist');

const corePkg = JSON.parse(readFileSync(join(root, 'node_modules/holdem-core/package.json'), 'utf8'));
const wanted = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).devDependencies['holdem-core'];
if (corePkg.version !== wanted) {
  console.error(`holdem-core ${corePkg.version} is installed, but package.json asks for ${wanted}. Run npm ci.`);
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true, filter: (p) => !p.endsWith('.DS_Store') && p !== join(src, 'sw.js') });

const core = readFileSync(join(root, 'node_modules/holdem-core/dist/index.js'), 'utf8').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n');
writeFileSync(join(out, 'calc/holdem-core.js'), `/*! holdem-core ${corePkg.version} | MIT | https://github.com/HoldemForge/holdem-core */\n${core}`);

// Files a page needs to work offline: everything under calc/ except share images, licences and the other manifest.
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const urlOf = (file) => '/' + relative(out, file).split(sep).join('/');
const shared = walk(join(out, 'calc'))
  .map(urlOf)
  .filter((u) => !/\/og-|\.txt$|apple-touch-icon|manifest-/.test(u))
  .sort();
const sw = readFileSync(join(src, 'sw.js'), 'utf8');
for (const [page, lang] of [['/poker-odds-calculator/', 'en'], ['/zh/poker-odds-calculator/', 'zh']]) {
  const assets = [...shared, `/calc/manifest-${lang}.webmanifest`];
  const hash = createHash('sha256');
  for (const u of [page + 'index.html', ...assets]) hash.update(u).update(readFileSync(join(out, u)));
  const version = hash.digest('hex').slice(0, 12);
  const body = sw.replace("'__VERSION__'", JSON.stringify(version)).replace("'__PAGE__'", JSON.stringify(page)).replace('__ASSETS__', JSON.stringify(assets));
  writeFileSync(join(out, page, 'sw.js'), body);
  console.log(`${page}sw.js  version ${version}, ${assets.length + 1} files offline`);
}

console.log(`Built ${out} with holdem-core ${corePkg.version}`);
