#!/usr/bin/env node
import readline from 'node:readline';
import { createBridgeHandler, DEFAULT_MCP_URL, BRIDGE_INFO } from '../src/server.mjs';

const args = process.argv.slice(2);
const handleMessage = createBridgeHandler();

if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(
    [
      `${BRIDGE_INFO.name} v${BRIDGE_INFO.version}`,
      `Stdio <-> Streamable HTTP MCP bridge for ${DEFAULT_MCP_URL}`,
      '',
      'Usage:',
      '  veida-mcp-bridge            Start JSON-RPC 2.0 MCP server on stdin/stdout',
      '  veida-mcp-bridge --check    Verify live handshake and tools/list against remote endpoint',
      '',
      'Environment variables:',
      '  VEIDA_MCP_URL               Override remote endpoint (default: https://veida.ai/api/mcp)',
      '  VEIDA_API_KEY               Optional Veida API key (Bearer token for paid 2K/4K models)',
      '',
    ].join('\n'),
  );
  process.exit(0);
}

if (args.includes('--check')) {
  const initRes = await handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: BRIDGE_INFO.protocolVersion,
      capabilities: {},
      clientInfo: { name: 'veida-mcp-bridge-check', version: BRIDGE_INFO.version },
    },
  });
  const toolsRes = await handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
    params: {},
  });
  const tools = toolsRes?.result?.tools || [];
  process.stdout.write(
    JSON.stringify(
      {
        ok: !initRes?.error && !toolsRes?.error && tools.length > 0,
        endpoint: process.env.VEIDA_MCP_URL || DEFAULT_MCP_URL,
        protocolVersion: initRes?.result?.protocolVersion,
        toolCount: tools.length,
        tools: tools.map((t) => t.name),
      },
      null,
      2,
    ) + '\n',
  );
  process.exit(tools.length > 0 ? 0 : 1);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    process.stdout.write(
      JSON.stringify({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Parse error: invalid JSON' },
      }) + '\n',
    );
    return;
  }
  const response = await handleMessage(parsed);
  if (response !== null && response !== undefined) {
    process.stdout.write(JSON.stringify(response) + '\n');
  }
});
