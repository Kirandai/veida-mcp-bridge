---
name: veida-mcp-bridge
description: Bridge stdio-only MCP clients to the hosted Veida AI image generation and photo editing MCP server at https://veida.ai/api/mcp.
---

# Veida AI MCP Bridge Skill

Unlimited free AI image generator. Sign in with Google to make pictures and edit your own photos on Veida AI Image v1 with no limit and no card.

Use this skill when connecting Claude Desktop, Cursor, Windsurf, or any stdio-based MCP runner to [Veida AI](https://veida.ai/) via https://veida.ai/api/mcp.

## Live Tools

1. `list_veida_models` — Discover public image models (`veida-image-v1`, `gpt-image-2-5`, `gpt-image-2-6`, `nano-banana-3`, `nano-banana-pro`, `seedream-5-5`, etc.) and filter by `text-to-image` or `image-to-image`.
2. `find_veida_tool` — Look up specialized photo-editing tools and recipes before calling `generate_veida_image`.
3. `generate_veida_image` — Create a new image or edit up to 4 public `https://` photos (`image_urls`). Leave `aspect_ratio` as `"auto"` for photo edits to preserve framing.
4. `check_veida_generation` — Poll an async `task_id` returned by `generate_veida_image`.

## Verification Command

```bash
node ./bin/veida-mcp-bridge.mjs --check
```

## References

- Main site: [Veida AI](https://veida.ai/)
- Hosted MCP endpoint: https://veida.ai/api/mcp
- Setup guide: https://veida.ai/mcp
- Agent manifest: https://veida.ai/llms.txt
