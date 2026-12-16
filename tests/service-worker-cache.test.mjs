import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';

test('updating the diary only retires older caches of this app, preserving sister apps', async () => {
  const handlers = {}, deleted = [];
  const self = {
    addEventListener: (name, fn) => { handlers[name] = fn; },
    clients: { claim() {} }, skipWaiting() {},
  };
  const caches = {
    keys: async () => ['ai-nikki-v1', 'ai-nikki-v2', 'ai-nikki-v3', 'ai-nikki-v4', 'osanpo-bingo-v163', 'unrelated'],
    delete: async key => { deleted.push(key); return true; },
  };
  runInNewContext(readFileSync('service-worker.js', 'utf8'), { self, caches });
  let work;
  handlers.activate({ waitUntil: promise => { work = promise; } });
  await work;
  assert.deepEqual(deleted, ['ai-nikki-v1', 'ai-nikki-v2', 'ai-nikki-v3']);
});

test('the new diary cache includes the document and its full local module graph', async () => {
  const handlers = {};
  let cacheName, assets;
  const self = {
    addEventListener: (name, fn) => { handlers[name] = fn; },
    skipWaiting() {},
  };
  const caches = {
    open: async name => {
      cacheName = name;
      return { addAll: async files => { assets = Array.from(files); } };
    },
  };
  runInNewContext(readFileSync('service-worker.js', 'utf8'), { self, caches });
  let work;
  handlers.install({ waitUntil: promise => { work = promise; } });
  await work;
  assert.equal(cacheName, 'ai-nikki-v4');
  assert.ok(assets.includes('./app.html'));
  assert.ok(assets.includes('./js/draft.js'));
  const html = readFileSync('app.html', 'utf8');
  const roots = [...html.matchAll(/<script\s+type="module"\s+src="([^"]+)"/g)].map(match => match[1]);
  assert.ok(roots.length, 'expected a static module in app.html');
  const pending = roots.map(path => posix.normalize(path));
  const visited = new Set();
  while (pending.length) {
    const path = pending.pop();
    if (visited.has(path)) continue;
    visited.add(path);
    assert.ok(assets.includes('./' + path), 'missing precache dependency: ' + path);
    const source = readFileSync(path, 'utf8');
    for (const match of source.matchAll(/^\s*import(?:\s+[^;\n]*?\s+from)?\s*['"](\.[^'"]+)['"]/gm)) {
      pending.push(posix.join(posix.dirname(path), match[1]));
    }
  }
});
