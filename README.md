# carecompass

Find kids' and teens' mental health clinicians: recommendations, availability, booking links, costs. carecompass is a local forwarding client for the hosted MCP service at www.emorahealth.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`recommend_care`** — [Step 1 of find_a_clinician · optional] Takes a parent's concern and returns a recommended path: crisis resources when there is danger, the service that fits (therapy, medication, ADHD or autism testing, or a clinical matching session), matched clinicians with their next opening, and related care... Required: `concern`.
- **`search_providers`** — [Step 2 of find_a_clinician] Returns Emora clinicians who fit a state, service, insurance and child's age, ranked by clinical fit when concerns are given, then by availability and reviews. Required: `state`, `service`.
- **`get_availability`** — [Step 3 of find_a_clinician] Returns open appointment times for one clinician and service, grouped by day and labelled in the family's state time zone. Required: `state`, `service`, `provider_id`.
- **`get_booking_link`** — [Step 4 of find_a_clinician] Returns a booking link pre-filled with the clinician, service, time, state and insurance. Required: `provider_id`, `state`, `service`, `date_time`.
- **`search_care_resources`** — [Step 2 of explore_information] Searches Emora's clinician-reviewed resources for parents by words: articles on behavior, conditions, treatment and medication, free self-tests, activities, condition and specialty pages, and clinical insights. Required: `query`.
- **`get_cost_estimate`** — [Step 1 of cost_check] Returns a general cost range and a link to the cost estimate page, pre-filled with the plan and service, where the family sees the exact amount for their plan.
- **`get_emora_overview`** — [Step 1 of explore_information · optional] Describes Emora Health: services, states served, insurance accepted, ages seen, how care works, and how to reach the care team.
- **`get_crisis_resources`** — [Step 1 of crisis] Returns 911, the 988 Suicide & Crisis Lifeline and the Crisis Text Line, for a child or teen in danger now.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/carecompass mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "carecompass": {
      "command": "npx",
      "args": ["-y", "@reneturcios/carecompass", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/carecompass
docker run --rm ghcr.io/cloudcorprecords/carecompass recommend_care '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
carecompass recommend_care '{"concern":"test concern"}'
carecompass search_providers '{"state":"test state","service":"therapy"}'
carecompass --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `CARECOMPASS_MCP_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://www.emorahealth.com/api/mcp/v1`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so carecompass sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `carecompass error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 8 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
