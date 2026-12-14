#!/usr/bin/env node
// Release notes for one version tag, taken from CHANGELOG.md (English) plus
// CHANGELOG.zh-CN.md and CHANGELOG.zh-Hant.md when they have the same version.
// Used by .github/workflows/github-release.yml; run it locally to preview.
//
//   node scripts/release-notes.mjs v1.2.3           notes (Markdown) on stdout
//   node scripts/release-notes.mjs v1.2.3 --title   release title on stdout
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const [tag, flag] = process.argv.slice(2);
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? '')) {
  console.error('usage: node scripts/release-notes.mjs vX.Y.Z [--title]');
  process.exit(2);
}
const version = tag.slice(1);
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const repo = pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '');

// The "## <version> — <name>" section of a changelog, or null.
function section(file) {
  if (!existsSync(file)) return null;
  const lines = readFileSync(file, 'utf8').split('\n');
  const start = lines.findIndex((l) => l.startsWith('## ') && l.slice(3).split(/\s/)[0] === version);
  if (start < 0) return null;
  let end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  if (end < 0) end = lines.length;
  return { heading: lines[start].slice(3).trim(), body: lines.slice(start + 1, end).join('\n').trim() };
}

const en = section('CHANGELOG.md');
if (!en) {
  console.error(`CHANGELOG.md has no "## ${version}" section`);
  process.exit(1);
}
if (flag === '--title') {
  console.log(`${pkg.name} ${en.heading}`);
  process.exit(0);
}

const tags = execFileSync('git', ['tag', '--list', 'v*.*.*', '--sort=version:refname'], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);
const previous = tags[tags.indexOf(tag) - 1];

const links = [];
if (!pkg.private) links.push(`[npm](https://www.npmjs.com/package/${pkg.name}/v/${version})`);
if (pkg.private && pkg.homepage) links.push(`[Use it online](${pkg.homepage})`);
links.push(previous ? `[Changes since ${previous}](${repo}/compare/${previous}...${tag})` : `[Source at ${tag}](${repo}/tree/${tag})`);

const parts = [en.body, links.join(' · ')];
for (const [file, label] of [
  ['CHANGELOG.zh-CN.md', '简体中文'],
  ['CHANGELOG.zh-Hant.md', '繁體中文'],
]) {
  const s = section(file);
  if (s) parts.push(`<details><summary>${label}</summary>\n\n**${s.heading}**\n\n${s.body}\n\n</details>`);
}
console.log(parts.join('\n\n'));
