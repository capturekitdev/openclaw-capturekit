import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createCaptureKitWebFetchProvider,
  enableInConfig,
} from "../src/fetch-provider.js";
import { TEST_KEY, configWithKey, contentResponse, header, jsonResponse, mockFetch } from "./helpers.js";

beforeEach(() => {
  vi.stubEnv("CAPTUREKIT_API_KEY", "");
});

function tool(config?: unknown, fetchConfig?: Record<string, unknown>) {
  const created = createCaptureKitWebFetchProvider().createTool({
    config: config as never,
    ...(fetchConfig ? { fetchConfig } : {}),
  });
  if (!created) {
    throw new Error("createTool returned null");
  }
  return created;
}

describe("CaptureKit web_fetch provider", () => {
  it("declares the provider metadata", () => {
    const provider = createCaptureKitWebFetchProvider();
    expect(provider.id).toBe("capturekit");
    expect(provider.envVars).toEqual(["CAPTUREKIT_API_KEY"]);
    expect(provider.credentialPath).toBe("plugins.entries.capturekit.config.webFetch.apiKey");
    expect(provider.requiresCredential).toBe(true);
    expect(provider.signupUrl).toBe("https://app.capturekit.dev");
  });

  it("calls GET /v1/content with Markdown, main content and cookie-banner removal", async () => {
    const { calls } = mockFetch(() => contentResponse("# Hello\n\nWorld", "Example Domain"));
    const result = await tool(configWithKey()).execute({
      url: "https://example.com/page",
      extractMode: "markdown",
    });

    expect(calls).toHaveLength(1);
    const { url, init } = calls[0]!;
    expect(url.origin).toBe("https://api.capturekit.dev");
    expect(url.pathname).toBe("/v1/content");
    expect(url.searchParams.get("url")).toBe("https://example.com/page");
    expect(url.searchParams.get("include_markdown")).toBe("true");
    expect(url.searchParams.get("use_defuddle")).toBe("true");
    expect(url.searchParams.get("remove_cookie_banners")).toBe("true");
    expect(header(init, "x-api-key")).toBe(TEST_KEY);
    expect(init.redirect).toBe("manual");
    expect(init.method).toBe("GET");

    expect(result.extractor).toBe("capturekit");
    expect(result.finalUrl).toBe("https://example.com/page");
    expect(result.truncated).toBe(false);
    expect(result.externalContent).toEqual({ untrusted: true, source: "web_fetch", wrapped: true });
    expect(String(result.text)).toContain("# Hello");
    expect(String(result.text)).not.toBe("# Hello\n\nWorld");
    expect(String(result.title)).toContain("Example Domain");
  });

  it("honours mainContentOnly and removeCookieBanners set to false", async () => {
    const { calls } = mockFetch(() => contentResponse("body"));
    await tool(configWithKey({ mainContentOnly: false, removeCookieBanners: false })).execute({
      url: "https://example.com",
    });
    const params = calls[0]!.url.searchParams;
    expect(params.has("use_defuddle")).toBe(false);
    expect(params.has("remove_cookie_banners")).toBe(false);
  });

  it("returns plain text for extractMode text", async () => {
    mockFetch(() => contentResponse("## Title\n\nSome **bold** [link](https://a.example)"));
    const result = await tool(configWithKey()).execute({
      url: "https://example.com",
      extractMode: "text",
    });
    expect(result.extractMode).toBe("text");
    expect(String(result.text)).toContain("Some bold link");
    expect(String(result.text)).not.toContain("**");
  });

  it("truncates to maxChars", async () => {
    mockFetch(() => contentResponse("x".repeat(5_000)));
    const result = await tool(configWithKey()).execute({ url: "https://example.com", maxChars: 1_000 });
    expect(result.truncated).toBe(true);
    expect(result.rawLength).toBe(5_000);
  });

  it("returns raw text bounded by sourceMaxChars during host fallback", async () => {
    mockFetch(() => contentResponse("abcdefghij", "T"));
    const created = tool(configWithKey());
    const result = await created.execute(
      { url: "https://example.com" },
      { sourceMaxChars: 4 } as never,
    );
    expect(result.text).toBe("abcd");
    expect(result.truncated).toBe(true);
    expect(result.title).toBe("T");
    expect(result.externalContent).toBeUndefined();
  });

  it("reads the key from CAPTUREKIT_API_KEY", async () => {
    vi.stubEnv("CAPTUREKIT_API_KEY", "env-test-key");
    const { calls } = mockFetch(() => contentResponse("body"));
    await tool({}).execute({ url: "https://example.com" });
    expect(header(calls[0]!.init, "x-api-key")).toBe("env-test-key");
  });

  it("reads the legacy tools.web.fetch.capturekit.apiKey", async () => {
    const { calls } = mockFetch(() => contentResponse("body"));
    await tool({}, { capturekit: { apiKey: "legacy-test-key" } }).execute({ url: "https://example.com" });
    expect(header(calls[0]!.init, "x-api-key")).toBe("legacy-test-key");
  });

  it("fails clearly without a key and makes no request", async () => {
    const { fetchMock } = mockFetch(() => contentResponse("body"));
    await expect(tool({}).execute({ url: "https://example.com" })).rejects.toThrow(
      /CAPTUREKIT_API_KEY/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses private and non-http targets before calling the API", async () => {
    const { fetchMock } = mockFetch(() => contentResponse("body"));
    const created = tool(configWithKey());
    await expect(created.execute({ url: "http://localhost:3000" })).rejects.toThrow(/public internet/);
    await expect(created.execute({ url: "http://192.168.1.10/" })).rejects.toThrow(/public internet/);
    await expect(created.execute({ url: "file:///etc/hosts" })).rejects.toThrow(/http/);
    await expect(created.execute({ url: "not a url" })).rejects.toThrow(/absolute/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps API errors to readable messages", async () => {
    mockFetch(() => jsonResponse({ error: "Payment required" }, 402));
    await expect(tool(configWithKey()).execute({ url: "https://example.com" })).rejects.toThrow(
      /CaptureKit request failed \(402\): Payment required.*no credits left/,
    );

    mockFetch(() => jsonResponse({ error: { code: "invalid_key", message: "Invalid API key" } }, 401));
    await expect(tool(configWithKey()).execute({ url: "https://example.com" })).rejects.toThrow(
      /\(401\): Invalid API key\. Check the CaptureKit API key/,
    );
  });

  it("does not follow redirects away from the API", async () => {
    mockFetch(
      () => new Response(null, { status: 302, headers: { location: "https://elsewhere.example/" } }),
    );
    await expect(tool(configWithKey()).execute({ url: "https://example.com" })).rejects.toThrow(
      /redirect/,
    );
  });

  it("rejects an empty page", async () => {
    mockFetch(() => contentResponse("   "));
    await expect(tool(configWithKey()).execute({ url: "https://example.com" })).rejects.toThrow(
      /no content/,
    );
  });

  it("stops when the caller aborts", async () => {
    mockFetch(() => contentResponse("body"));
    const controller = new AbortController();
    controller.abort();
    await expect(
      tool(configWithKey()).execute({ url: "https://example.com" }, { signal: controller.signal }),
    ).rejects.toThrow();
  });

  it("reads and writes credentials at the plugin config path", () => {
    const provider = createCaptureKitWebFetchProvider();
    const config: Record<string, any> = {};
    provider.setConfiguredCredentialValue?.(config as never, "stored-key");
    expect(config.plugins.entries.capturekit.config.webFetch.apiKey).toBe("stored-key");
    expect(provider.getConfiguredCredentialValue?.(config as never)).toBe("stored-key");

    const fetchConfig: Record<string, unknown> = {};
    provider.setCredentialValue(fetchConfig, "legacy-key");
    expect(provider.getCredentialValue(fetchConfig)).toBe("legacy-key");
    expect(provider.getCredentialValue({ capturekit: { apiKey: "x", enabled: false } })).toBeUndefined();
  });

  it("enables the plugin on selection and respects deny lists", () => {
    const enabled = enableInConfig({ plugins: { allow: ["other"] } } as never) as any;
    expect(enabled.plugins.entries.capturekit.enabled).toBe(true);
    expect(enabled.plugins.allow).toEqual(["other", "capturekit"]);

    const denied = { plugins: { deny: ["capturekit"] } } as never;
    expect(enableInConfig(denied)).toBe(denied);
  });
});
