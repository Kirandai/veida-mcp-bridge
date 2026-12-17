import test from 'node:test';
import assert from 'node:assert/strict';
import { createBridgeHandler, parseStreamableHttpBody } from '../src/server.mjs';

test('parseStreamableHttpBody parses both plain JSON and SSE frames', () => {
  const plain = parseStreamableHttpBody('{"jsonrpc":"2.0","id":1,"result":{"ok":true}}', 'application/json');
  assert.equal(plain.result.ok, true);

  const sse = parseStreamableHttpBody(
    'event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"list_veida_models"}]}}\n\n',
    'text/event-stream',
  );
  assert.equal(sse.result.tools[0].name, 'list_veida_models');
});

test('initialize merges remote capabilities with local prompts and resources', async () => {
  const handle = createBridgeHandler({
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      text: async () =>
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: { listChanged: true } },
            serverInfo: { name: 'veida', version: '1.1.0' },
          },
        }),
    }),
  });

  const res = await handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.equal(res.result.protocolVersion, '2024-11-05');
  assert.equal(res.result.serverInfo.name, 'veida-mcp-bridge');
  assert.ok(res.result.capabilities.tools);
  assert.ok(res.result.capabilities.prompts);
  assert.ok(res.result.capabilities.resources);
});

test('tools/call forwards Bearer authorization header and request payload', async () => {
  let seenAuth = '';
  let seenMethod = '';
  const handle = createBridgeHandler({
    endpoint: 'https://veida.ai/api/mcp',
    apiKey: 'sk-test-token',
    fetchImpl: async (_url, init) => {
      seenAuth = init.headers.Authorization;
      seenMethod = JSON.parse(init.body).method;
      return {
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        text: async () =>
          JSON.stringify({
            jsonrpc: '2.0',
            id: 7,
            result: { content: [{ type: 'text', text: 'ok' }] },
          }),
      };
    },
  });

  const res = await handle({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: { name: 'list_veida_models', arguments: {} },
  });
  assert.equal(seenAuth, 'Bearer sk-test-token');
  assert.equal(seenMethod, 'tools/call');
  assert.equal(res.result.content[0].text, 'ok');
});

test('prompts/list and prompts/get return structured prompt messages', async () => {
  const handle = createBridgeHandler({ fetchImpl: async () => { throw new Error('should not call upstream'); } });
  const listRes = await handle({ jsonrpc: '2.0', id: 2, method: 'prompts/list' });
  assert.ok(listRes.result.prompts.length >= 4);

  const getRes = await handle({
    jsonrpc: '2.0',
    id: 3,
    method: 'prompts/get',
    params: { name: 'poster-typography', arguments: { headline: 'OPEN STUDIO', theme: 'minimalist ink' } },
  });
  assert.match(getRes.result.messages[0].content.text, /OPEN STUDIO/);
});

test('resources/list and resources/read return official Veida AI endpoints', async () => {
  const handle = createBridgeHandler({ fetchImpl: async () => { throw new Error('should not call upstream'); } });
  const listRes = await handle({ jsonrpc: '2.0', id: 4, method: 'resources/list' });
  assert.equal(listRes.result.resources[0].uri, 'veida://endpoints');

  const readRes = await handle({
    jsonrpc: '2.0',
    id: 5,
    method: 'resources/read',
    params: { uri: 'veida://endpoints' },
  });
  const body = JSON.parse(readRes.result.contents[0].text);
  assert.equal(body.mcpEndpoint, 'https://veida.ai/api/mcp');
});

test('notifications/initialized returns null and unknown methods return -32601', async () => {
  const handle = createBridgeHandler({ fetchImpl: async () => { throw new Error('unused'); } });
  assert.equal(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  const errRes = await handle({ jsonrpc: '2.0', id: 9, method: 'unknown/method' });
  assert.equal(errRes.error.code, -32601);
});
