/**
 * Zero-dependency JSON-RPC 2.0 stdio <-> Streamable HTTP MCP bridge
 * targeting the hosted Veida AI MCP server at https://veida.ai/api/mcp.
 */

export const DEFAULT_MCP_URL = 'https://veida.ai/api/mcp';
export const BRIDGE_INFO = {
  name: 'veida-mcp-bridge',
  version: '1.0.0',
  protocolVersion: '2024-11-05',
};

export const LOCAL_PROMPTS = [
  {
    name: 'poster-typography',
    description: 'Compose an event or product poster with legible headlines, margins, and balanced hierarchy.',
    arguments: [
      { name: 'headline', description: 'Exact title text to display on the poster.', required: true },
      { name: 'theme', description: 'Visual style and color direction.', required: true },
      { name: 'aspect_ratio', description: 'Poster framing (e.g. 2:3, 3:4, 4:5).', required: false },
    ],
    build(args = {}) {
      const headline = args.headline || 'AUTUMN DESIGN SYMPOSIUM';
      const theme = args.theme || 'Swiss modernist grid with warm cream paper texture and cobalt accents';
      const ar = args.aspect_ratio || '2:3';
      return `Design a clean print-ready poster (${ar}) featuring the exact readable headline "${headline}". Visual style: ${theme}. Keep safe margins around all text, crisp letterforms, and zero stray watermark artifacts.`;
    },
  },
  {
    name: 'photo-remove-person',
    description: 'Remove an unwanted bystander from a photograph while keeping foreground subjects and lighting intact.',
    arguments: [
      { name: 'keep_subject', description: 'Primary person or object to keep untouched.', required: true },
      { name: 'remove_target', description: 'Background person or crowd area to remove.', required: true },
      { name: 'background_fill', description: 'Expected surface behind the removed person.', required: false },
    ],
    build(args = {}) {
      const keep = args.keep_subject || 'the main portrait subject in the foreground';
      const target = args.remove_target || 'the passerby walking behind them on the right';
      const fill = args.background_fill || 'natural continuation of the street pavement and wall architecture';
      return `Edit the uploaded photo: keep ${keep} and the original lighting completely unchanged. Remove ${target}, reconstructing ${fill} cleanly with matching depth of field.`;
    },
  },
  {
    name: 'product-studio-shot',
    description: 'Place a single uploaded product photo into a consistent tabletop studio scene.',
    arguments: [
      { name: 'product', description: 'Product name and material.', required: true },
      { name: 'surface', description: 'Tabletop material and backdrop mood.', required: false },
    ],
    build(args = {}) {
      const product = args.product || 'minimalist matte ceramic bottle';
      const surface = args.surface || 'brushed travertine stone with soft directional window shadows';
      return `Keep the exact label, geometry, and finish of the uploaded ${product}. Place it on ${surface} with crisp natural highlights and realistic contact shadow.`;
    },
  },
  {
    name: 'character-turnaround-sheet',
    description: 'Generate a consistent multi-angle character reference sheet (front, side, back) on a neutral studio backdrop.',
    arguments: [
      { name: 'character', description: 'Character outfit, hairstyle, and props.', required: true },
      { name: 'style', description: 'Illustration or 3D concept art style.', required: false },
    ],
    build(args = {}) {
      const character = args.character || 'courier wearing a cropped olive jacket, satchel, and utility boots';
      const style = args.style || 'clean stylized 2D animation model sheet with flat shading';
      return `Create a three-view character turnaround reference sheet (front view, side profile, back view) aligned on the same horizontal baseline for ${character}. Style: ${style}. Neutral light-gray background with matching outfit details across all three poses.`;
    },
  },
];

export const LOCAL_RESOURCES = [
  {
    uri: 'veida://endpoints',
    name: 'Veida AI Public Endpoints',
    description: 'Official MCP, llms.txt, and web tool URLs for Veida AI.',
    mimeType: 'application/json',
    read() {
      return JSON.stringify(
        {
          brand: 'Veida AI',
          homepage: 'https://veida.ai/',
          imageWorkspace: 'https://veida.ai/image',
          mcpDocs: 'https://veida.ai/mcp',
          mcpEndpoint: DEFAULT_MCP_URL,
          llmsManifest: 'https://veida.ai/llms.txt',
          pricing: 'https://veida.ai/pricing',
          tools: [
            'list_veida_models',
            'find_veida_tool',
            'generate_veida_image',
            'check_veida_generation',
          ],
        },
        null,
        2,
      );
    },
  },
];

/**
 * Parse either JSON or SSE (text/event-stream) MCP HTTP responses.
 */
export function parseStreamableHttpBody(rawText, contentType = '') {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new Error('Empty response body from upstream MCP endpoint');
  }
  if (contentType.includes('text/event-stream') || trimmed.startsWith('data:') || trimmed.startsWith('event:')) {
    const dataLines = trimmed
      .split(/\r?\n/)
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    if (!dataLines.length) {
      throw new Error('SSE stream contained no data frames');
    }
    return JSON.parse(dataLines[dataLines.length - 1]);
  }
  return JSON.parse(trimmed);
}

/**
 * Create a JSON-RPC 2.0 MCP handler that bridges stdio clients to https://veida.ai/api/mcp.
 */
export function createBridgeHandler(options = {}) {
  const endpoint = options.endpoint || process.env.VEIDA_MCP_URL || DEFAULT_MCP_URL;
  const apiKey = options.apiKey ?? process.env.VEIDA_API_KEY ?? '';
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = options.timeoutMs ?? 90000;

  async function forwardUpstream(request) {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'User-Agent': `${BRIDGE_INFO.name}/${BRIDGE_INFO.version}`,
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetchImpl(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      const contentType = resp.headers?.get?.('content-type') || '';
      const rawText = await resp.text();
      if (!resp.ok) {
        return {
          jsonrpc: '2.0',
          id: request.id ?? null,
          error: {
            code: -32603,
            message: `Upstream MCP HTTP ${resp.status}: ${rawText.slice(0, 240)}`,
          },
        };
      }
      const parsed = parseStreamableHttpBody(rawText, contentType);
      if (parsed && typeof parsed === 'object' && !('jsonrpc' in parsed)) {
        return { jsonrpc: '2.0', id: request.id ?? null, result: parsed };
      }
      return { ...parsed, id: request.id ?? parsed.id ?? null };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id: request.id ?? null,
        error: {
          code: -32603,
          message: `Upstream MCP transport error: ${err?.message || String(err)}`,
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return {
        jsonrpc: '2.0',
        id: msg?.id ?? null,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' },
      };
    }

    const isNotification = !('id' in msg) || msg.id === undefined;

    if (msg.method === 'notifications/initialized' || msg.method === 'notifications/cancelled') {
      return null;
    }

    if (msg.method === 'ping') {
      return isNotification ? null : { jsonrpc: '2.0', id: msg.id, result: {} };
    }

    if (msg.method === 'initialize') {
      const upstream = await forwardUpstream(msg);
      const baseResult = upstream?.result || {
        protocolVersion: BRIDGE_INFO.protocolVersion,
        capabilities: { tools: { listChanged: true } },
        serverInfo: { name: 'veida', version: '1.1.0' },
      };
      return {
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          ...baseResult,
          capabilities: {
            ...(baseResult.capabilities || {}),
            tools: baseResult.capabilities?.tools || { listChanged: true },
            prompts: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: {
            name: BRIDGE_INFO.name,
            version: BRIDGE_INFO.version,
          },
        },
      };
    }

    if (msg.method === 'prompts/list') {
      return {
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          prompts: LOCAL_PROMPTS.map(({ name, description, arguments: args }) => ({
            name,
            description,
            arguments: args,
          })),
        },
      };
    }

    if (msg.method === 'prompts/get') {
      const name = msg.params?.name;
      const found = LOCAL_PROMPTS.find((p) => p.name === name);
      if (!found) {
        return {
          jsonrpc: '2.0',
          id: msg.id,
          error: { code: -32602, message: `Unknown prompt: ${name || '(missing)'}` },
        };
      }
      const text = found.build(msg.params?.arguments || {});
      return {
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          description: found.description,
          messages: [{ role: 'user', content: { type: 'text', text } }],
        },
      };
    }

    if (msg.method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          resources: LOCAL_RESOURCES.map(({ uri, name, description, mimeType }) => ({
            uri,
            name,
            description,
            mimeType,
          })),
        },
      };
    }

    if (msg.method === 'resources/read') {
      const uri = msg.params?.uri;
      const found = LOCAL_RESOURCES.find((r) => r.uri === uri);
      if (!found) {
        return {
          jsonrpc: '2.0',
          id: msg.id,
          error: { code: -32602, message: `Unknown resource URI: ${uri || '(missing)'}` },
        };
      }
      return {
        jsonrpc: '2.0',
        id: msg.id,
        result: {
          contents: [{ uri: found.uri, mimeType: found.mimeType, text: found.read() }],
        },
      };
    }

    if (msg.method === 'tools/list' || msg.method === 'tools/call') {
      const forwarded = await forwardUpstream(msg);
      return isNotification ? null : forwarded;
    }

    return isNotification
      ? null
      : {
          jsonrpc: '2.0',
          id: msg.id,
          error: { code: -32601, message: `Method not found: ${msg.method}` },
        };
  };
}
