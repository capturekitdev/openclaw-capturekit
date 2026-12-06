import { truncateSanitizedExternalContent } from "openclaw/plugin-sdk/security-runtime";
import { isBlockedHostnameOrIp } from "openclaw/plugin-sdk/ssrf-runtime";
import {
  API_BASE_URL,
  CONTENT_RESPONSE_MAX_BYTES,
  ERROR_DETAIL_MAX_CHARS,
  SCREENSHOT_MAX_BYTES,
  SIGNUP_URL,
  USER_AGENT,
} from "./constants.js";

export class CaptureKitError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "CaptureKitError";
    if (status !== undefined) {
      this.status = status;
    }
  }
}

export type QueryValue = string | number | boolean | undefined;

export type RequestOptions = {
  apiKey: string;
  timeoutSeconds: number;
  signal?: AbortSignal;
};

/** The target page must be a public http(s) URL: CaptureKit cannot reach private networks. */
export function assertTargetUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new CaptureKitError("CaptureKit needs an absolute http:// or https:// URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new CaptureKitError("CaptureKit only loads http:// and https:// URLs.");
  }
  if (parsed.username || parsed.password) {
    throw new CaptureKitError("CaptureKit does not accept URLs with embedded credentials.");
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  if (!hostname || isBlockedHostnameOrIp(hostname)) {
    throw new CaptureKitError(
      "CaptureKit loads pages from the public internet; localhost and private network addresses are not reachable.",
    );
  }
  return parsed.toString();
}

export function buildApiUrl(path: string, query: Record<string, QueryValue>): string {
  const url = new URL(path, API_BASE_URL);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === "") {
      continue;
    }
    url.searchParams.set(key, typeof value === "boolean" ? (value ? "true" : "false") : String(value));
  }
  return url.toString();
}

function readErrorDetail(body: string): string | undefined {
  try {
    const parsed = JSON.parse(body) as { error?: unknown; message?: unknown };
    const error = parsed?.error;
    if (typeof error === "string" && error.trim()) {
      return error;
    }
    if (error && typeof error === "object") {
      const message = (error as { message?: unknown }).message;
      if (typeof message === "string" && message.trim()) {
        return message;
      }
    }
    if (typeof parsed?.message === "string" && parsed.message.trim()) {
      return parsed.message;
    }
  } catch {
    // Not JSON: fall through to the generic message.
  }
  return undefined;
}

function describeFailure(status: number, body: string): string {
  const detail = readErrorDetail(body);
  const bounded = detail
    ? truncateSanitizedExternalContent(detail, ERROR_DETAIL_MAX_CHARS).text.trim()
    : "";
  const hint =
    status === 401 || status === 403
      ? " Check the CaptureKit API key."
      : status === 402
        ? ` The CaptureKit account has no credits left; see ${SIGNUP_URL}.`
        : status === 429
          ? " Rate limit reached; retry later."
          : "";
  const sentence = bounded ? `: ${bounded}${/[.!?]$/.test(bounded) ? "" : "."}` : ".";
  return `CaptureKit request failed (${status})${sentence}${hint}`;
}

async function readBody(response: Response, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await response.body?.cancel().catch(() => undefined);
    throw new CaptureKitError(
      `CaptureKit response is larger than ${Math.round(maxBytes / 1024 / 1024)} MiB.`,
    );
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > maxBytes) {
    throw new CaptureKitError(
      `CaptureKit response is larger than ${Math.round(maxBytes / 1024 / 1024)} MiB.`,
    );
  }
  return bytes;
}

/**
 * GET an API endpoint. The key only ever goes to API_BASE_URL: redirects are not followed.
 */
export async function getApi(
  path: string,
  query: Record<string, QueryValue>,
  options: RequestOptions,
  accept: string,
  maxBytes: number,
): Promise<{ bytes: Uint8Array; contentType: string; status: number }> {
  options.signal?.throwIfAborted();
  const timeout = AbortSignal.timeout(options.timeoutSeconds * 1000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let response: Response;
  try {
    response = await fetch(buildApiUrl(path, query), {
      method: "GET",
      headers: {
        accept,
        "user-agent": USER_AGENT,
        "x-api-key": options.apiKey,
      },
      redirect: "manual",
      signal,
    });
  } catch (error) {
    options.signal?.throwIfAborted();
    if (timeout.aborted) {
      throw new CaptureKitError(
        `CaptureKit did not answer within ${options.timeoutSeconds} seconds.`,
      );
    }
    throw new CaptureKitError("Could not reach the CaptureKit API.");
  }
  if (response.status >= 300 && response.status < 400) {
    await response.body?.cancel().catch(() => undefined);
    throw new CaptureKitError(
      "The CaptureKit API answered with a redirect; it was not followed.",
      response.status,
    );
  }
  if (!response.ok) {
    const body = new TextDecoder().decode(await readBody(response, 64 * 1024).catch(() => new Uint8Array()));
    throw new CaptureKitError(describeFailure(response.status, body), response.status);
  }
  const bytes = await readBody(response, maxBytes);
  const contentType = (response.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  return { bytes, contentType, status: response.status };
}

export type PageContentRequest = {
  url: string;
  mainContentOnly: boolean;
  removeCookieBanners: boolean;
};

export type PageContent = {
  markdown: string;
  title?: string;
  description?: string;
};

/** GET /v1/content with Markdown output, as the Hermes and MCP integrations do. */
export async function fetchPageContent(
  request: PageContentRequest,
  options: RequestOptions,
): Promise<PageContent> {
  const { bytes } = await getApi(
    "/v1/content",
    {
      url: request.url,
      include_markdown: true,
      use_defuddle: request.mainContentOnly ? true : undefined,
      remove_cookie_banners: request.removeCookieBanners ? true : undefined,
    },
    options,
    "application/json",
    CONTENT_RESPONSE_MAX_BYTES,
  );
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new CaptureKitError("CaptureKit returned a response that is not JSON.");
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  if (record.success === false) {
    throw new CaptureKitError(describeFailure(200, JSON.stringify(record)));
  }
  const data =
    record.data && typeof record.data === "object" ? (record.data as Record<string, unknown>) : {};
  const markdown = typeof data.markdown === "string" ? data.markdown : "";
  if (!markdown.trim()) {
    throw new CaptureKitError("CaptureKit returned no content for this page.");
  }
  const metadata =
    data.metadata && typeof data.metadata === "object"
      ? (data.metadata as Record<string, unknown>)
      : {};
  const title = typeof metadata.title === "string" && metadata.title.trim() ? metadata.title : undefined;
  const description =
    typeof metadata.description === "string" && metadata.description.trim()
      ? metadata.description
      : undefined;
  return {
    markdown,
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
  };
}

export const SCREENSHOT_FORMATS = ["png", "jpeg", "webp"] as const;
export type ScreenshotFormat = (typeof SCREENSHOT_FORMATS)[number];

export const SCREENSHOT_DEVICES = [
  "iphone_14_pro",
  "iphone_14_pro_max",
  "iphone_13_pro_max",
  "iphone_13_mini",
  "iphone_12",
  "iphone_x",
  "ipad",
  "pixel_7_pro",
  "pixel_6a",
  "pixel_5",
  "galaxy_s23",
  "galaxy_s23_ultra",
  "galaxy_s8",
  "galaxy_fold4",
  "huawei_mate_50_pro",
  "huawei_p60_pro",
  "redmi_note_11",
  "redmi_note_12_pro",
] as const;

export const WAIT_UNTIL_VALUES = ["load", "domcontentloaded", "networkidle0", "networkidle2"] as const;

export type ScreenshotRequest = {
  url: string;
  format: ScreenshotFormat;
  fullPage?: boolean;
  device?: string;
  viewportWidth?: number;
  viewportHeight?: number;
  selector?: string;
  removeCookieBanners?: boolean;
  removeAds?: boolean;
  waitUntil?: string;
  waitForSelector?: string;
  delay?: number;
};

export type Screenshot = {
  data: Uint8Array;
  mimeType: string;
};

const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

/** GET /v1/capture: the image bytes of a page. */
export async function captureScreenshot(
  request: ScreenshotRequest,
  options: RequestOptions,
): Promise<Screenshot> {
  const { bytes, contentType } = await getApi(
    "/v1/capture",
    {
      url: request.url,
      format: request.format,
      full_page: request.fullPage,
      device: request.device,
      viewport_width: request.viewportWidth,
      viewport_height: request.viewportHeight,
      selector: request.selector,
      remove_cookie_banners: request.removeCookieBanners,
      remove_ads: request.removeAds,
      wait_until: request.waitUntil,
      wait_for_selector: request.waitForSelector,
      delay: request.delay,
    },
    options,
    "image/png, image/jpeg, image/webp",
    SCREENSHOT_MAX_BYTES,
  );
  if (!IMAGE_MIME_TYPES.has(contentType) || bytes.byteLength === 0) {
    const detail =
      contentType === "application/json" ? readErrorDetail(new TextDecoder().decode(bytes)) : undefined;
    throw new CaptureKitError(
      detail
        ? `CaptureKit did not return an image: ${truncateSanitizedExternalContent(detail, ERROR_DETAIL_MAX_CHARS).text}`
        : "CaptureKit did not return an image.",
    );
  }
  return { data: bytes, mimeType: contentType };
}
