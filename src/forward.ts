/**
 * carecompass core: a forwarding client for the hosted
 * MCP server at https://www.emorahealth.com/api/mcp/v1.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://www.emorahealth.com/api/mcp/v1
 * and may be replaced with the CARECOMPASS_MCP_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `carecompass error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://www.emorahealth.com/api/mcp/v1";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/emorahealth-tools.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "recommend_care",
    "title": "Recommend care for a concern",
    "description": "[Step 1 of find_a_clinician · optional]\n\nTakes a parent's concern and returns a recommended path: crisis resources when there is danger, the service that fits (therapy, medication, ADHD or autism testing, or a clinical matching session), matched clinicians with their next opening, and related care resources. Says so when the family's state is not one Emora serves.\n\nUse when: A parent has described a concern and the next step (crisis help, a clinician, reading, or all three) is not yet clear.\n\nDon't use when: A clinician is already chosen: get_availability and get_booking_link cover the rest.\n\nExample: recommend_care({ concern: \"Teacher thinks my 9-year-old may have ADHD\", state: \"Texas\", age: 9, insurance: \"Aetna\" })",
    "inputSchema": {
      "type": "object",
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "properties": {
        "concern": {
          "type": "string",
          "description": "What the parent is worried about, in their words."
        },
        "age": {
          "type": "number",
          "description": "Child's age in years."
        },
        "state": {
          "type": "string",
          "description": "U.S. state, full name or 2-letter code. For a state Emora does not serve, the result says so and lists alternatives."
        },
        "service": {
          "type": "string",
          "enum": [
            "therapy",
            "clinical-matching",
            "medication",
            "adhd-testing",
            "autism-testing"
          ],
          "description": "Optional; inferred from the concern when omitted. therapy, clinical-matching, medication, adhd-testing or autism-testing."
        },
        "insurance": {
          "type": "string",
          "description": "Insurance plan name, or \"Cash Pay\" for self-pay. A plan Emora does not take is ignored, and the result says so."
        }
      },
      "required": [
        "concern"
      ]
    }
  },
  {
    "name": "search_providers",
    "title": "Search Emora clinicians",
    "description": "[Step 2 of find_a_clinician]\n\nReturns Emora clinicians who fit a state, service, insurance and child's age, ranked by clinical fit when concerns are given, then by availability and reviews. Each result has the clinician's next opening. Ten per page; limit and offset page through the rest.\n\nUse when: A family wants to see clinicians: therapists, psychiatric prescribers, psychologists for testing, or intake specialists (service clinical-matching).\n\nDon't use when: The family hasn't said what they're worried about yet: recommend_care orients first.\n\nExample: search_providers({ state: 'Florida', service: 'therapy', concerns: ['social-anxiety'], insurance: 'Aetna', client_age: 12 })",
    "inputSchema": {
      "type": "object",
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "properties": {
        "state": {
          "type": "string",
          "description": "U.S. state, full name or 2-letter code. For a state Emora does not serve, the result says so and lists alternatives."
        },
        "service": {
          "type": "string",
          "enum": [
            "therapy",
            "clinical-matching",
            "medication",
            "adhd-testing",
            "autism-testing"
          ],
          "description": "therapy (the default), clinical-matching (unsure what is needed), medication (non-stimulant only), adhd-testing or autism-testing."
        },
        "concerns": {
          "type": "array",
          "items": {
            "type": "string",
            "enum": [
              "parenting-stress",
              "sep-anxiety",
              "gad",
              "social-anxiety",
              "specific-phobia",
              "panic-attacks",
              "depression",
              "bipolar",
              "irritability",
              "grief",
              "adhd",
              "odd",
              "conduct",
              "impulsivity",
              "autism",
              "speech-delay",
              "motor-delay",
              "learning-disability",
              "sleep-disorder",
              "peer-issues",
              "life-transitions",
              "family-changes",
              "relocation",
              "social-stress",
              "relationship-issues",
              "build-confidence",
              "grow-faith",
              "mindfulness",
              "personal-values",
              "resilience",
              "self-compassion",
              "unsure",
              "other"
            ]
          },
          "description": "One to three concern IDs from the list. More than three dilutes the ranking."
        },
        "preferred_approaches": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "Therapy approaches, e.g. [\"cbt\",\"playTherapy\"]. Clinicians who use them rank higher."
        },
        "insurance": {
          "type": "string",
          "description": "Insurance plan name, or \"Cash Pay\" for self-pay. A plan Emora does not take is ignored, and the result says so."
        },
        "client_age": {
          "type": "number",
          "description": "Child's age in years."
        },
        "preferred_gender": {
          "type": "string",
          "description": "Clinician gender preference: 'female', 'male' or 'non-binary'."
        },
        "preferred_language": {
          "type": "string",
          "description": "A language other than English the clinician should speak."
        },
        "continuation": {
          "type": "string",
          "description": "Token from a previous search_providers result. Repeats its filters; new arguments take precedence."
        },
        "limit": {
          "type": "integer",
          "minimum": -9007199254740991,
          "maximum": 9007199254740991,
          "description": "Matches to return. Defaults to 10, with no maximum."
        },
        "offset": {
          "type": "integer",
          "minimum": -9007199254740991,
          "maximum": 9007199254740991,
          "description": "Matches to skip. next_offset from a previous result gives the next page."
        }
      },
      "required": [
        "state",
        "service"
      ]
    }
  },
  {
    "name": "get_availability",
    "title": "Get a clinician's availability",
    "description": "[Step 3 of find_a_clinician]\n\nReturns open appointment times for one clinician and service, grouped by day and labelled in the family's state time zone. Each time carries the date_time value that get_booking_link takes.\n\nUse when: A family has chosen a clinician and wants to see open times.\n\nDon't use when: No clinician is chosen yet: search_providers or recommend_care find one.\n\nExample: get_availability({ state: 'Texas', service: 'adhd-testing', provider_id: '7598079' })",
    "inputSchema": {
      "type": "object",
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "properties": {
        "state": {
          "type": "string",
          "description": "U.S. state, full name or 2-letter code. For a state Emora does not serve, the result says so and lists alternatives."
        },
        "service": {
          "type": "string",
          "enum": [
            "therapy",
            "clinical-matching",
            "medication",
            "adhd-testing",
            "autism-testing"
          ],
          "description": "therapy (the default), clinical-matching (unsure what is needed), medication (non-stimulant only), adhd-testing or autism-testing."
        },
        "provider_id": {
          "type": "string",
          "description": "Clinician id from search_providers or recommend_care."
        },
        "time_zone": {
          "type": "string",
          "description": "Optional IANA time zone, e.g. 'America/Chicago'. Defaults to the state's main zone."
        }
      },
      "required": [
        "state",
        "service",
        "provider_id"
      ]
    }
  },
  {
    "name": "get_booking_link",
    "title": "Get a booking link",
    "description": "[Step 4 of find_a_clinician]\n\nReturns a booking link pre-filled with the clinician, service, time, state and insurance. Nothing is booked: the family opens the link and completes checkout, which takes about 2 minutes. A Clinical Matching Session is service clinical-matching with an intake specialist.\n\nUse when: A family has chosen a clinician and a time from get_availability.\n\nDon't use when: No clinician or time yet: search_providers and get_availability come first.\n\nExample: get_booking_link({ provider_id: '7598079', state: 'Texas', service: 'adhd-testing', date_time: '2026-10-29T14:00:00-05:00', insurance: 'Aetna' })",
    "inputSchema": {
      "type": "object",
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "properties": {
        "agent": {
          "type": "string",
          "description": "Optional. Your agent or product name, e.g. \"chatgpt\". Added to the booking link as utm_source."
        },
        "provider_id": {
          "type": "string",
          "description": "Clinician id from search_providers."
        },
        "state": {
          "type": "string",
          "description": "U.S. state, full name or 2-letter code. For a state Emora does not serve, the result says so and lists alternatives."
        },
        "service": {
          "type": "string",
          "enum": [
            "therapy",
            "clinical-matching",
            "medication",
            "adhd-testing",
            "autism-testing"
          ],
          "description": "therapy (the default), clinical-matching (unsure what is needed), medication (non-stimulant only), adhd-testing or autism-testing."
        },
        "date_time": {
          "type": "string",
          "description": "The date_time of a slot from get_availability, unchanged, e.g. \"2026-10-29T14:00:00-05:00\"."
        },
        "insurance": {
          "type": "string",
          "description": "Insurance plan name, or \"Cash Pay\" for self-pay. A plan Emora does not take is ignored, and the result says so."
        },
        "client_age": {
          "type": "number",
          "description": "Child's age in years."
        }
      },
      "required": [
        "provider_id",
        "state",
        "service",
        "date_time"
      ]
    }
  },
  {
    "name": "search_care_resources",
    "title": "Search care resources",
    "description": "[Step 2 of explore_information]\n\nSearches Emora's clinician-reviewed resources for parents by words: articles on behavior, conditions, treatment and medication, free self-tests, activities, condition and specialty pages, and clinical insights. Each result has a type, title, description and URL to cite.\n\nUse when: A parent wants to understand something (a behavior, a condition, a treatment, a medication question) or asks for a test, worksheet or activity.\n\nDon't use when: The parent wants a clinician: search_providers or recommend_care.\n\nExample: search_care_resources({ query: 'social anxiety test for teens' })",
    "inputSchema": {
      "type": "object",
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "properties": {
        "query": {
          "type": "string",
          "description": "The parent's question or topic, in their words."
        },
        "type": {
          "type": "string",
          "enum": [
            "article",
            "self_test",
            "activity",
            "condition",
            "specialty",
            "clinical_insight"
          ],
          "description": "Optional. Only this kind of resource."
        },
        "limit": {
          "type": "number",
          "description": "Results to return (default 10, max 20)."
        }
      },
      "required": [
        "query"
      ]
    }
  },
  {
    "name": "get_cost_estimate",
    "title": "Get a cost estimate",
    "description": "[Step 1 of cost_check]\n\nReturns a general cost range and a link to the cost estimate page, pre-filled with the plan and service, where the family sees the exact amount for their plan.\n\nUse when: A parent asks what care costs, about a copay, or whether a plan is covered.\n\nExample: get_cost_estimate({ insurance: 'Aetna', service: 'adhd-testing' })",
    "inputSchema": {
      "type": "object",
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "properties": {
        "insurance": {
          "type": "string",
          "description": "Insurance plan name, or \"Cash Pay\" for self-pay. A plan Emora does not take is ignored, and the result says so."
        },
        "service": {
          "type": "string",
          "enum": [
            "therapy",
            "clinical-matching",
            "medication",
            "adhd-testing",
            "autism-testing"
          ],
          "description": "therapy (the default), clinical-matching (unsure what is needed), medication (non-stimulant only), adhd-testing or autism-testing."
        }
      }
    }
  },
  {
    "name": "get_emora_overview",
    "title": "Get an overview of Emora",
    "description": "[Step 1 of explore_information · optional]\n\nDescribes Emora Health: services, states served, insurance accepted, ages seen, how care works, and how to reach the care team.\n\nUse when: A parent asks what Emora is, what it offers, where it works, or which plans it takes.\n\nExample: get_emora_overview({})",
    "inputSchema": {
      "type": "object",
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "properties": {}
    }
  },
  {
    "name": "get_crisis_resources",
    "title": "Crisis resources (988, 911, Crisis Text Line)",
    "description": "[Step 1 of crisis]\n\nReturns 911, the 988 Suicide & Crisis Lifeline and the Crisis Text Line, for a child or teen in danger now.\n\nUse when: Any mention of self-harm, suicidal thoughts, or someone in immediate danger.\n\nExample: get_crisis_resources({})",
    "inputSchema": {
      "type": "object",
      "$schema": "https://json-schema.org/draft/2020-12/schema",
      "properties": {}
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `carecompass error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class CarecompassClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).CARECOMPASS_MCP_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "carecompass", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: args ?? {} },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): CarecompassClient {
  return new CarecompassClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new CarecompassClient(deps).callTool(name, args);
}
