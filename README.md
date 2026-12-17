# veida-mcp-bridge

Unlimited free AI image generator. Sign in with Google to make pictures and edit your own photos on Veida AI Image v1 with no limit and no card.

`veida-mcp-bridge` is a zero-dependency Node.js ESM **stdio ↔ Streamable HTTP MCP Server** that connects stdio-only MCP clients (Claude Desktop, Cursor, Windsurf, Zed, and custom CLI agents) directly to the hosted [Veida AI](https://veida.ai/) MCP server at https://veida.ai/api/mcp.

Interactive HTML5 JSON-RPC Inspector & Config Studio: https://kirandai.github.io/veida-mcp-bridge/

## Features

- **Zero runtime dependencies**: Built purely on Node.js 18+ (`node:readline`, native `fetch`, `node:test`).
- **Full JSON-RPC 2.0 MCP protocol (`2024-11-05`)**: Implements `initialize`, `notifications/initialized`, `ping`, `tools/list`, `tools/call`, `prompts/list`, `prompts/get`, `resources/list`, and `resources/read`.
- **Dual response parser**: Handles both `application/json` and `text/event-stream` (SSE) responses from Streamable HTTP MCP endpoints.
- **Built-in prompt recipes**: Ships four structured MCP prompts (`poster-typography`, `photo-remove-person`, `product-studio-shot`, `character-turnaround-sheet`) plus the `veida://endpoints` resource manifest.
- **Optional Bearer authentication**: Works out of the box without an API key on Veida AI Image v1 (1K), or forwards `VEIDA_API_KEY` as `Authorization: Bearer <key>` for 2K/4K models on paid plans (https://veida.ai/pricing).

## Hosted MCP Tools Exposed by https://veida.ai/api/mcp

| Tool | Description | Key Parameters |
|---|---|---|
| `list_veida_models` | List public image models, supported scenes (`text-to-image` / `image-to-image`), resolutions (`1K` / `2K` / `4K`), and plan coverage. | `scene` (optional) |
| `find_veida_tool` | Search specialized photo effects and image tool recipes by natural-language query. | `query` |
| `generate_veida_image` | Create a new picture from text or edit up to 4 public `https://` reference photos (`image_urls`). | `prompt`, `model`, `resolution`, `tool`, `image_urls`, `aspect_ratio` |
| `check_veida_generation` | Poll an asynchronous generation `task_id` until completion. | `task_id` |

## Quick Start

```bash
git clone https://github.com/Kirandai/veida-mcp-bridge.git
cd veida-mcp-bridge

# Run unit tests (6/6 offline tests)
npm test

# Verify live handshake and tools/list against https://veida.ai/api/mcp
npm run check
```

## Client Configuration (Claude Desktop / Cursor / Windsurf)

For clients that require a local stdio command:

```json
{
  "mcpServers": {
    "veida": {
      "command": "node",
      "args": ["/absolute/path/to/veida-mcp-bridge/bin/veida-mcp-bridge.mjs"],
      "env": {
        "VEIDA_MCP_URL": "https://veida.ai/api/mcp"
      }
    }
  }
}
```

Clients with native Streamable HTTP support (Claude Code, remote MCP runners) can also connect directly to https://veida.ai/api/mcp — see https://veida.ai/mcp.

## Agent Skill

This repository also includes [SKILL.md](./SKILL.md) so AI coding assistants can discover the bridge, live MCP tool schemas, and prompt conventions automatically.

## Official Links & Companion Open Assets

- Homepage: [Veida AI](https://veida.ai/)
- Image workspace: https://veida.ai/image
- Hosted MCP endpoint: https://veida.ai/api/mcp
- MCP setup docs: https://veida.ai/mcp
- Agent manifest: https://veida.ai/llms.txt
- Plans & pricing: https://veida.ai/pricing
- Interactive MCP JSON-RPC Inspector (GitHub Pages): https://kirandai.github.io/veida-mcp-bridge/
- Photo edit MCP kit: https://kirandai.github.io/veida-photo-edit-mcp/
- Poster & character sheet kit: https://kirandai.github.io/veida-poster-character-kit/
- Damus Nostr photo-editing guide: https://damus.io/naddr1qvzqqqr4gupzpuvx7w8fjg62n9qan6k80c9kxn7pl4xq6698k2snwuppwfy0ykslqy28wumn8ghj7un9d3shjtnyv9kh2uewd9hszrthwden5te0dehhxtnvdakqz9nhwden5te0wfjkccte9ec8y6tdv9kzumn9wsqzjan9d9jxzttjv4kk7an994cx2unndahz6enjdakj6urgda6x7tt8w45kgefdxgcrydsj5v6uv
- ProtoPedia overview: https://protopedia.net/prototype/11087
