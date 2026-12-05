import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost as set } from '../functions/api/set.js';
import { onRequestPost as verify } from '../functions/api/verify.js';

const headers = {
  'Content-Type': 'application/json',
  'X-Clip-Secret': 'test-secret',
  'X-Clip-Code': 'test-code-123456',
};

function request(url, body) {
  return new Request(url, { method: 'POST', headers, body });
}

const authEnv = { CLIP_SECRET: 'test-secret', CLIP_CODE: 'test-code-123456' };

function fakeKv() {
  const store = new Map();
  return {
    store,
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v) { store.set(k, v); },
  };
}

test('/api/set rejects null and non-object JSON bodies', async () => {
  const context = {
    request: request('https://example.test/api/set', 'null'),
    env: { CLIP_SECRET: 'test-secret', CLIP_CODE: 'test-code-123456', CLIP_KV: {} },
  };
  const response = await set(context);
  assert.equal(response.status, 400);

  context.request = request('https://example.test/api/set', '[]');
  assert.equal((await set(context)).status, 400);
});

test('/api/set rejects oversized body by content-length before reading it', async () => {
  // 声明 2 MiB 的 content-length，即使 body 实际很小也应直接 413（不消耗解析）
  const kv = fakeKv();
  const req = new Request('https://example.test/api/set', {
    method: 'POST',
    headers: { ...headers, 'content-length': String(2 * 1024 * 1024) },
    body: '{}',
  });
  const response = await set({ request: req, env: { ...authEnv, CLIP_KV: kv } });
  assert.equal(response.status, 413);
  assert.equal(kv.store.size, 0);
});

test('/api/set enforces 1 MiB limit in UTF-8 bytes, not characters', async () => {
  const kv = fakeKv();
  const env = { ...authEnv, CLIP_KV: kv };
  // 40 万个中文字符 = 1.2 MB UTF-8 字节，但字符数未超限——按字节必须 413
  const cjk = '中'.repeat(400_000);
  const res413 = await set({
    request: request('https://example.test/api/set', JSON.stringify({ content: cjk })),
    env,
  });
  assert.equal(res413.status, 413);

  // 1 MiB 以内的多字节内容应正常保存
  const ok = '中'.repeat(300_000); // 900 KB
  const res200 = await set({
    request: request('https://example.test/api/set', JSON.stringify({ content: ok })),
    env,
  });
  assert.equal(res200.status, 200);
});

test('/api/verify rejects null and non-object JSON bodies', async () => {
  const env = { CLIP_SECRET: 'test-secret', CLIP_CODE: 'test-code-123456' };
  assert.equal((await verify({ request: request('https://example.test/api/verify', 'null'), env })).status, 400);
  assert.equal((await verify({ request: request('https://example.test/api/verify', '[]'), env })).status, 400);
  assert.equal((await verify({ request: request('https://example.test/api/verify', '{'), env })).status, 400);
});
