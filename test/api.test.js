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

test('/api/verify rejects null and non-object JSON bodies', async () => {
  const env = { CLIP_SECRET: 'test-secret', CLIP_CODE: 'test-code-123456' };
  assert.equal((await verify({ request: request('https://example.test/api/verify', 'null'), env })).status, 400);
  assert.equal((await verify({ request: request('https://example.test/api/verify', '[]'), env })).status, 400);
  assert.equal((await verify({ request: request('https://example.test/api/verify', '{'), env })).status, 400);
});
