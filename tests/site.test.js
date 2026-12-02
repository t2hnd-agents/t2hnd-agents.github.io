'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const app = path.join(root, 'hokuto-lunch-map');
const SKIP_DIRS = new Set(['.git', 'node_modules']);

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.isFile()) out.push(p);
  }
  return out;
}
const rel = (p) => path.relative(root, p);

test('hokuto-lunch-map/assets/*.js はすべて node --check を通る', () => {
  const dir = path.join(app, 'assets');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
  assert.ok(files.length > 0, 'JSファイルが見つからない');
  for (const f of files) {
    assert.doesNotThrow(
      () => execFileSync(process.execPath, ['--check', path.join(dir, f)], { stdio: 'pipe' }),
      `${f} の構文エラー`
    );
  }
});

test('index.html が読み込むローカルファイルがすべて存在する', () => {
  const html = fs.readFileSync(path.join(app, 'index.html'), 'utf8');
  const refs = [];
  for (const m of html.matchAll(/<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) refs.push(m[1]);
  for (const m of html.matchAll(/<link\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi)) refs.push(m[1]);
  assert.ok(refs.length > 0);
  for (const ref of refs) {
    if (/^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref)) continue; // 外部URL、data:、アンカー
    const file = ref.split(/[?#]/)[0];
    const target = file.startsWith('/') ? path.join(root, file) : path.join(app, file);
    assert.ok(fs.existsSync(target), `${ref} が存在しない`);
  }
});

test('リポジトリ内の *.json はすべてパースできる', () => {
  const files = walk(root).filter((f) => f.endsWith('.json'));
  assert.ok(files.length > 0);
  for (const f of files) {
    assert.doesNotThrow(() => JSON.parse(fs.readFileSync(f, 'utf8')), `${rel(f)} がJSONとして不正`);
  }
});

test('Algolia の Admin キー・書き込み用キーを示す名前が含まれていない', () => {
  // このファイル自身は禁止名を書くので対象外
  const self = path.resolve(__filename);
  const forbidden = /adminApiKey|ALGOLIA_ADMIN|writeApiKey|ALGOLIA_WRITE|admin[_-]?api[_-]?key|write[_-]?api[_-]?key/i;
  for (const f of walk(root)) {
    if (path.resolve(f) === self) continue;
    const buf = fs.readFileSync(f);
    if (buf.includes(0)) continue; // バイナリは読まない
    const m = forbidden.exec(buf.toString('utf8'));
    assert.ok(!m, `${rel(f)} に禁止の名前 "${m && m[0]}" が含まれている`);
  }
});
