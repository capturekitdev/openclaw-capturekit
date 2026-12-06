import { readFileSync, statSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import entry from "../src/index.js";
import { markdownToText } from "../src/markdown.js";

const root = new URL("../", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("openclaw.plugin.json", root), "utf8"));
const pkg = JSON.parse(readFileSync(new URL("package.json", root), "utf8"));

describe("plugin entry", () => {
  it("registers the web_fetch provider and the screenshot tool declared in the manifest", () => {
    const registerWebFetchProvider = vi.fn();
    const registerTool = vi.fn();
    const api = { config: {}, registerWebFetchProvider, registerTool };
    (entry as unknown as { register: (api: unknown) => void }).register(api);

    expect(registerWebFetchProvider).toHaveBeenCalledTimes(1);
    const provider = registerWebFetchProvider.mock.calls[0]![0];
    expect(manifest.contracts.webFetchProviders).toEqual([provider.id]);

    expect(registerTool).toHaveBeenCalledTimes(1);
    expect(manifest.contracts.tools).toEqual([registerTool.mock.calls[0]![0].name]);
  });

  it("keeps the manifest and package metadata aligned", () => {
    expect((entry as unknown as { id: string }).id).toBe(manifest.id);
    expect(manifest.id).toBe("capturekit");
    expect(manifest.categories).toEqual(["web"]);
    expect(manifest.recommendedPrompts.length).toBeLessThanOrEqual(3);
    for (const prompt of manifest.recommendedPrompts) {
      expect([...prompt].length).toBeLessThanOrEqual(128);
    }
    expect(manifest.setup.providers[0].envVars).toEqual(["CAPTUREKIT_API_KEY"]);
    expect(pkg.name).toBe("@capturekit/openclaw-capturekit");
    expect(pkg.openclaw.extensions).toEqual(["./dist/index.js"]);
    expect(pkg.openclaw.compat.pluginApi).toMatch(/^>=\d{4}\.\d+\.\d+$/);
    expect(pkg.openclaw.build.openclawVersion).toBe(pkg.devDependencies.openclaw);
    expect(pkg.repository.url).toContain("capturekitdev/openclaw-capturekit");
  });

  it("ships a PNG icon no larger than 512 KiB", () => {
    const icon = new URL("assets/icon.png", root);
    const bytes = readFileSync(icon);
    expect(bytes.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    expect(statSync(icon).size).toBeLessThanOrEqual(512 * 1024);
  });
});

describe("markdownToText", () => {
  it("strips Markdown syntax", () => {
    const text = markdownToText(
      "# Title\n\n> quote\n\n* item **bold** and _em_ `code`\n\n![logo](a.png) [docs](https://d.example)\n\n```js\nconst a = 1;\n```",
    );
    expect(text).toBe("Title\n\nquote\n\n- item bold and em code\n\nlogo docs\n\nconst a = 1;");
  });
});
