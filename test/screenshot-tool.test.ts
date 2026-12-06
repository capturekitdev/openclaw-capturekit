import { beforeEach, describe, expect, it, vi } from "vitest";
import { createScreenshotTool } from "../src/screenshot-tool.js";
import { TEST_KEY, configWithKey, header, jsonResponse, mockFetch } from "./helpers.js";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

function imageResponse(bytes: Uint8Array, contentType = "image/png"): Response {
  return new Response(bytes, { status: 200, headers: { "content-type": contentType } });
}

beforeEach(() => {
  vi.stubEnv("CAPTUREKIT_API_KEY", "");
});

describe("capturekit_screenshot", () => {
  it("is declared with the manifest name and a network result source", () => {
    const tool = createScreenshotTool(() => configWithKey());
    expect(tool.name).toBe("capturekit_screenshot");
    expect((tool as { resultContentSource?: string }).resultContentSource).toBe("network");
    expect((tool.parameters as { required?: string[] }).required).toEqual(["url"]);
  });

  it("calls GET /v1/capture and returns the image to the agent", async () => {
    const { calls } = mockFetch(() => imageResponse(PNG));
    const tool = createScreenshotTool(() => configWithKey());
    const result = await tool.execute("call-1", {
      url: "https://example.com",
      fullPage: true,
      device: "iphone_14_pro",
      selector: "#main",
      waitUntil: "networkidle0",
      delay: 2,
    });

    const { url, init } = calls[0]!;
    expect(url.toString().startsWith("https://api.capturekit.dev/v1/capture?")).toBe(true);
    expect(url.searchParams.get("url")).toBe("https://example.com/");
    expect(url.searchParams.get("format")).toBe("png");
    expect(url.searchParams.get("full_page")).toBe("true");
    expect(url.searchParams.get("device")).toBe("iphone_14_pro");
    expect(url.searchParams.get("selector")).toBe("#main");
    expect(url.searchParams.get("wait_until")).toBe("networkidle0");
    expect(url.searchParams.get("delay")).toBe("2");
    expect(url.searchParams.get("remove_cookie_banners")).toBe("true");
    expect(url.searchParams.has("s3_bucket")).toBe(false);
    expect(header(init, "x-api-key")).toBe(TEST_KEY);

    const image = result.content.find((block) => block.type === "image");
    expect(image).toEqual({
      type: "image",
      data: Buffer.from(PNG).toString("base64"),
      mimeType: "image/png",
    });
    expect(result.details).toMatchObject({ format: "png", bytes: PNG.byteLength });
  });

  it("passes jpeg and webp formats through", async () => {
    const { calls } = mockFetch(() => imageResponse(PNG, "image/jpeg"));
    const tool = createScreenshotTool(() => configWithKey());
    const result = await tool.execute("call-2", { url: "https://example.com", format: "jpeg" });
    expect(calls[0]!.url.searchParams.get("format")).toBe("jpeg");
    expect(result.content.find((block) => block.type === "image")).toMatchObject({
      mimeType: "image/jpeg",
    });
  });

  it("reports an API error returned as JSON", async () => {
    mockFetch(() => jsonResponse({ error: "Navigation timeout" }, 500));
    const tool = createScreenshotTool(() => configWithKey());
    await expect(tool.execute("call-3", { url: "https://example.com" })).rejects.toThrow(
      /\(500\): Navigation timeout/,
    );
  });

  it("refuses a body that is not an image", async () => {
    mockFetch(() => jsonResponse({ error: "Selector not found" }, 200));
    const tool = createScreenshotTool(() => configWithKey());
    await expect(tool.execute("call-4", { url: "https://example.com" })).rejects.toThrow(
      /did not return an image: Selector not found/,
    );
  });

  it("refuses captures above 10 MiB", async () => {
    mockFetch(
      () =>
        new Response(new Uint8Array(4), {
          status: 200,
          headers: { "content-type": "image/png", "content-length": String(11 * 1024 * 1024) },
        }),
    );
    const tool = createScreenshotTool(() => configWithKey());
    await expect(tool.execute("call-5", { url: "https://example.com" })).rejects.toThrow(/10 MiB/);
  });

  it("needs a key", async () => {
    const { fetchMock } = mockFetch(() => imageResponse(PNG));
    const tool = createScreenshotTool(() => ({}) as never);
    await expect(tool.execute("call-6", { url: "https://example.com" })).rejects.toThrow(
      /CAPTUREKIT_API_KEY/,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
