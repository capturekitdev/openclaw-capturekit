import type { AnyAgentTool, OpenClawConfig } from "openclaw/plugin-sdk/plugin-entry";
import { Type, type Static } from "typebox";
import {
  SCREENSHOT_DEVICES,
  SCREENSHOT_FORMATS,
  WAIT_UNTIL_VALUES,
  assertTargetUrl,
  captureScreenshot,
  type ScreenshotFormat,
} from "./client.js";
import { SCREENSHOT_TOOL_NAME } from "./constants.js";
import { missingKeyMessage, resolveSettings } from "./settings.js";

export const ScreenshotParameters = Type.Object(
  {
    url: Type.String({ description: "HTTP or HTTPS URL of the page to capture." }),
    format: Type.Optional(
      Type.Union(
        SCREENSHOT_FORMATS.map((value) => Type.Literal(value)),
        { description: 'Image format: "png" (default), "jpeg" or "webp".' },
      ),
    ),
    fullPage: Type.Optional(
      Type.Boolean({ description: "Capture the whole scrollable page instead of the first screen." }),
    ),
    device: Type.Optional(
      Type.Union(
        SCREENSHOT_DEVICES.map((value) => Type.Literal(value)),
        { description: "Emulate a phone or tablet, for example iphone_14_pro, pixel_7_pro or ipad." },
      ),
    ),
    viewportWidth: Type.Optional(
      Type.Integer({ minimum: 320, maximum: 3840, description: "Viewport width in pixels (default 1280)." }),
    ),
    viewportHeight: Type.Optional(
      Type.Integer({ minimum: 240, maximum: 2160, description: "Viewport height in pixels (default 1024)." }),
    ),
    selector: Type.Optional(
      Type.String({ description: "CSS selector of one element to capture, for example #pricing." }),
    ),
    removeCookieBanners: Type.Optional(
      Type.Boolean({ description: "Hide cookie banners before the capture (default true)." }),
    ),
    removeAds: Type.Optional(Type.Boolean({ description: "Hide ads before the capture." })),
    waitUntil: Type.Optional(
      Type.Union(
        WAIT_UNTIL_VALUES.map((value) => Type.Literal(value)),
        { description: 'When the page counts as loaded; "networkidle0" waits until the network is quiet.' },
      ),
    ),
    waitForSelector: Type.Optional(
      Type.String({ description: "Wait until this CSS selector is on the page before the capture." }),
    ),
    delay: Type.Optional(
      Type.Number({ minimum: 0, maximum: 30, description: "Extra seconds to wait before the capture." }),
    ),
  },
  { additionalProperties: false },
);

export type ScreenshotParams = Static<typeof ScreenshotParameters>;

function pickFormat(value: unknown): ScreenshotFormat {
  return value === "jpeg" || value === "jpg" ? "jpeg" : value === "webp" ? "webp" : "png";
}

function pickString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function pickNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function pickBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

export function createScreenshotTool(getConfig: () => OpenClawConfig | undefined): AnyAgentTool {
  return {
    name: SCREENSHOT_TOOL_NAME,
    label: "CaptureKit Screenshot",
    description:
      "Take a screenshot of a web page with CaptureKit and return the image: the first screen, the full page, one element (selector) or a phone or tablet view (device). Uses 1 CaptureKit credit.",
    parameters: ScreenshotParameters,
    resultContentSource: "network",
    execute: async (_toolCallId: string, rawParams: unknown, signal?: AbortSignal) => {
      signal?.throwIfAborted();
      const params = (rawParams ?? {}) as Record<string, unknown>;
      const url = assertTargetUrl(typeof params.url === "string" ? params.url : "");
      const settings = resolveSettings(getConfig());
      if (!settings.apiKey) {
        throw new Error(missingKeyMessage());
      }
      const format = pickFormat(params.format);
      const viewportWidth = pickNumber(params.viewportWidth);
      const viewportHeight = pickNumber(params.viewportHeight);
      const delay = pickNumber(params.delay);
      const shot = await captureScreenshot(
        {
          url,
          format,
          fullPage: pickBoolean(params.fullPage),
          device: pickString(params.device),
          viewportWidth: viewportWidth !== undefined ? Math.round(viewportWidth) : undefined,
          viewportHeight: viewportHeight !== undefined ? Math.round(viewportHeight) : undefined,
          selector: pickString(params.selector),
          removeCookieBanners: pickBoolean(params.removeCookieBanners) ?? settings.removeCookieBanners,
          removeAds: pickBoolean(params.removeAds),
          waitUntil: pickString(params.waitUntil),
          waitForSelector: pickString(params.waitForSelector),
          delay: delay !== undefined ? Math.min(Math.max(delay, 0), 30) : undefined,
        },
        {
          apiKey: settings.apiKey,
          timeoutSeconds: settings.timeoutSeconds,
          ...(signal ? { signal } : {}),
        },
      );
      const details = {
        url,
        format,
        mimeType: shot.mimeType,
        bytes: shot.data.byteLength,
      };
      return {
        content: [
          {
            type: "text" as const,
            text: `Screenshot of ${url} (${format}, ${Math.max(1, Math.round(shot.data.byteLength / 1024))} KiB).`,
          },
          {
            type: "image" as const,
            data: Buffer.from(shot.data).toString("base64"),
            mimeType: shot.mimeType,
          },
        ],
        details,
      };
    },
  } as AnyAgentTool;
}
