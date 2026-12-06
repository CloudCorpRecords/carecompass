# Changelog

## 0.1.0 (2026-11-30)

- First release: a forwarding client for the hosted com.emorahealth/mental-health-care MCP server (v1.1.0). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `recommend_care`, `search_providers`, `get_availability`, `get_booking_link`, `search_care_resources`, `get_cost_estimate`, `get_emora_overview`, `get_crisis_resources` — the full captured surface, 8 of 8 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `carecompass error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
