import { vi } from "vitest";

export const TEST_KEY = "ck-test-key";

export type FetchCall = { url: URL; init: RequestInit };

/** Replace global fetch with a mock that records calls and answers with `respond`. */
export function mockFetch(respond: (call: FetchCall) => Response | Promise<Response>) {
  const calls: FetchCall[] = [];
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const call = { url: new URL(String(input)), init: init ?? {} };
    calls.push(call);
    return await respond(call);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { calls, fetchMock };
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

export function contentResponse(markdown: string, title?: string): Response {
  return jsonResponse({
    success: true,
    data: {
      markdown,
      metadata: { ...(title ? { title } : {}), description: "A page" },
      links: { internal: [], external: [], social: [] },
    },
  });
}

/** OpenClaw config with the key set in the plugin entry. */
export function configWithKey(extra: Record<string, unknown> = {}) {
  return {
    plugins: {
      entries: {
        capturekit: {
          enabled: true,
          config: { webFetch: { apiKey: TEST_KEY, ...extra } },
        },
      },
    },
  } as never;
}

export function header(init: RequestInit, name: string): string | undefined {
  const headers = init.headers as Record<string, string> | undefined;
  return headers?.[name];
}
