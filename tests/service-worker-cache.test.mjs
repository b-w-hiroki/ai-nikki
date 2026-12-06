import { readFileSync } from 'node:fs';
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

test('the new diary cache includes the draft module', async () => {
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
  assert.ok(assets.includes('./js/draft.js'));
});
