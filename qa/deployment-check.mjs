import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root));
const [standalone, published, configBytes] = await Promise.all([
  read('Platform01.html'), read('github-public/index.html'), read('wrangler.jsonc'),
]);
assert.deepEqual(published, standalone, 'Published game is stale; run npm run build');
const config = JSON.parse(configBytes.toString());
assert.equal(config.name, 'platform01');
assert.equal(config.assets.directory, './github-public');
assert.ok(config.previews && typeof config.previews === 'object', 'Cloudflare pull request previews need a previews block');
const vercel = JSON.parse((await read('vercel.json')).toString());
assert.equal(vercel.framework, null);
assert.equal(vercel.buildCommand, 'npm run build');
assert.equal(vercel.outputDirectory, 'github-public');
assert.deepEqual((await readdir(new URL('github-public/', root))).sort(), ['index.html'],
  'Deployment directory contains files other than the standalone game');
const html = published.toString();
assert.ok(!/<script\b[^>]*\bsrc\s*=|<link\b[^>]*\brel=["']stylesheet/i.test(html),
  'Published HTML still depends on external source files');
const start = html.indexOf('<script type="module">');
const end = html.lastIndexOf('</script>');
assert.ok(start >= 0 && end > start, 'Missing bundled script');
new vm.Script(html.slice(start + '<script type="module">'.length, end));
assert.ok(published.length < 25 * 1024 * 1024, 'Game exceeds static asset size limit');
console.log(`Deployment check passed: one standalone index.html, ${published.length} bytes, identical release copies, valid Cloudflare asset directory and parsable script.`);
