<p align="center">
  <img src="assets/icon.png" width="96" height="96" alt="CaptureKit">
</p>

# CaptureKit for OpenClaw

Read and capture web pages from [OpenClaw](https://github.com/openclaw/openclaw) through the [CaptureKit](https://www.capturekit.dev) API.

- **A `web_fetch` provider.** CaptureKit loads the page in a real browser, so JavaScript sites work too, removes cookie banners, keeps the main content and returns it as clean Markdown.
- **A `capturekit_screenshot` tool.** A screenshot of any page as PNG, JPEG or WebP: the first screen, the full page, one element, or the view on a phone or tablet. The image goes straight back to the agent.

## Contents

- [Install](#install)
- [API key and free plan](#api-key-and-free-plan)
- [Use it for web_fetch](#use-it-for-web_fetch)
- [Screenshot tool](#screenshot-tool)
- [Configuration](#configuration)
- [Credits and errors](#credits-and-errors)
- [What it does on your machine](#what-it-does-on-your-machine)
- [Development](#development)

## Install

```bash
openclaw plugins install @capturekit/openclaw-capturekit
```

The package installs from [ClawHub](https://clawhub.ai). A running Gateway picks it up; otherwise it loads on the next start. Check that it loaded:

```bash
openclaw plugins inspect capturekit --runtime --json
```

Requires OpenClaw 2026.12.3 or later.

## API key and free plan

1. Create an account at [app.capturekit.dev](https://app.capturekit.dev). The free plan gives you **100 credits**, no credit card required.
2. Copy your API key from the dashboard.
3. Give it to OpenClaw in one of two ways:

   - set `CAPTUREKIT_API_KEY` in the Gateway environment:

     ```bash
     export CAPTUREKIT_API_KEY="your-key"
     ```

   - or store it in the plugin config (a plain string or a SecretRef):

     ```json5
     {
       plugins: {
         entries: {
           capturekit: {
             enabled: true,
             config: {
               webFetch: {
                 apiKey: "your-key",
               },
             },
           },
         },
       },
     }
     ```

The plugin config wins over the environment variable. Paid plans start at $7/month: see [capturekit.dev/pricing](https://www.capturekit.dev/pricing).

## Use it for web_fetch

`web_fetch` first tries a plain HTTP fetch with Readability. When that fails (JavaScript-only pages, bot walls, empty extractions) it falls back to a fetch provider. Pick CaptureKit explicitly:

```json5
{
  tools: {
    web: {
      fetch: {
        provider: "capturekit",
      },
    },
  },
}
```

Without `provider`, OpenClaw auto-detects the first ready provider from the configured credentials, so setting `CAPTUREKIT_API_KEY` is enough when no other fetch provider has a key.

Each fallback is one call to `GET /v1/content` with `include_markdown=true`, `use_defuddle=true` (main content only) and `remove_cookie_banners=true`. The result carries the page title and Markdown (or plain text with `extractMode: "text"`), bounded by `maxChars` and marked as untrusted external content like every other `web_fetch` provider.

OpenClaw only allows bundled or officially verified fetch providers inside sandboxed sessions, so this provider serves non-sandboxed `web_fetch` calls.

## Screenshot tool

`capturekit_screenshot` captures a page and returns the image to the agent, with a one-line summary.

| Argument | What it does |
|---|---|
| `url` (required) | The page to capture. |
| `format` | `png` (default), `jpeg` or `webp`. |
| `fullPage` | Capture the whole scrollable page. |
| `device` | Emulate a phone or tablet: `iphone_14_pro`, `iphone_14_pro_max`, `iphone_13_pro_max`, `iphone_13_mini`, `iphone_12`, `iphone_x`, `ipad`, `pixel_7_pro`, `pixel_6a`, `pixel_5`, `galaxy_s23`, `galaxy_s23_ultra`, `galaxy_s8`, `galaxy_fold4`, `huawei_mate_50_pro`, `huawei_p60_pro`, `redmi_note_11`, `redmi_note_12_pro`. |
| `viewportWidth`, `viewportHeight` | Viewport size in pixels (default 1280 x 1024). |
| `selector` | Capture one element, for example `#pricing`. |
| `removeCookieBanners` | Hide cookie banners (default: the plugin setting, on). |
| `removeAds` | Hide ads. |
| `waitUntil` | `load`, `domcontentloaded`, `networkidle0` or `networkidle2`. |
| `waitForSelector` | Wait for an element before the capture. |
| `delay` | Extra seconds to wait, 0 to 30. |

Captures above 10 MiB are refused: use `jpeg` or `webp`, or drop `fullPage`. OpenClaw scales large images down before the agent sees them.

Example prompts:

- "Take a full-page screenshot of https://example.com as it looks on an iPhone 14 Pro."
- "Screenshot the pricing table (#pricing) on https://example.com/pricing."

## Configuration

Everything lives under `plugins.entries.capturekit.config.webFetch`:

| Key | Default | Meaning |
|---|---|---|
| `apiKey` | `CAPTUREKIT_API_KEY` | CaptureKit API key, as a string or a SecretRef. |
| `mainContentOnly` | `true` | Keep the article or documentation body; drop navigation, sidebars and footers. |
| `removeCookieBanners` | `true` | Hide cookie banners before the page is read or captured. |
| `timeoutSeconds` | `60` | How long to wait for CaptureKit, 1 to 300. |

`tools.web.fetch.maxChars` and `maxCharsCap` bound the text returned by `web_fetch`, as for any provider.

## Credits and errors

- Each page fetch and each screenshot uses 1 CaptureKit credit.
- Errors come back with the API's own message and status: `401` (check the key), `402` (no credits left), `429` (rate limit), page timeouts and missing selectors.
- Your balance is on the [CaptureKit dashboard](https://app.capturekit.dev).

## What it does on your machine

- **Network:** calls `https://api.capturekit.dev` only, with your key in the `x-api-key` header. Redirects from the API are not followed, so the key never goes anywhere else.
- **Targets:** only public `http://` and `https://` URLs are sent. Localhost, private network addresses and URLs with embedded credentials are refused before any call.
- **Files:** none. Screenshots are returned in memory and never written to disk.
- **Dependencies:** `typebox` at runtime; `openclaw` is a peer dependency provided by the host.

## Development

```bash
npm ci
npm run typecheck
npm test
npm run build
npx clawhub package validate .
```

The tests mock `fetch` and never call the live API. `dist/` is committed so the package can be published straight from the repository.

## License

[MIT](LICENSE)
