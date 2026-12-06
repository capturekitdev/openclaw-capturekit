import type { OpenClawConfig, OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";
import {
  truncateSanitizedExternalContent,
  wrapExternalContent,
} from "openclaw/plugin-sdk/security-runtime";
import { assertTargetUrl, fetchPageContent } from "./client.js";
import {
  API_KEY_ENV_VAR,
  CREDENTIAL_PATH,
  DEFAULT_MAX_CHARS,
  DOCS_URL,
  METADATA_MAX_CHARS,
  PLUGIN_ID,
  PROVIDER_ID,
  SIGNUP_URL,
} from "./constants.js";
import { markdownToText } from "./markdown.js";
import { missingKeyMessage, readMaxCharsCap, resolveSettings } from "./settings.js";

export type WebFetchProviderPlugin = Parameters<OpenClawPluginApi["registerWebFetchProvider"]>[0];

type Record_ = Record<string, unknown>;

function ensureRecord(target: Record_, key: string): Record_ {
  const current = target[key];
  if (current && typeof current === "object" && !Array.isArray(current)) {
    return current as Record_;
  }
  const next: Record_ = {};
  target[key] = next;
  return next;
}

/** Enable this plugin when it is picked as the web_fetch provider, respecting deny lists. */
export function enableInConfig(config: OpenClawConfig): OpenClawConfig {
  const plugins = config.plugins;
  if (plugins?.enabled === false || plugins?.deny?.includes(PLUGIN_ID)) {
    return config;
  }
  const allow = plugins?.allow;
  return {
    ...config,
    plugins: {
      ...plugins,
      ...(Array.isArray(allow) && !allow.includes(PLUGIN_ID) ? { allow: [...allow, PLUGIN_ID] } : {}),
      entries: {
        ...plugins?.entries,
        [PLUGIN_ID]: { ...plugins?.entries?.[PLUGIN_ID], enabled: true },
      },
    },
  };
}

function readPositiveInteger(value: unknown): number | undefined {
  const parsed = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) && parsed >= 1
    ? Math.floor(parsed)
    : undefined;
}

export type FetchArgs = {
  url: string;
  extractMode: "markdown" | "text";
  maxChars?: number;
  sourceMaxChars?: number;
  signal?: AbortSignal;
};

/** Fetch one page through CaptureKit and shape it like the other web_fetch providers. */
export async function runCaptureKitFetch(
  args: FetchArgs,
  config?: OpenClawConfig,
  fetchConfig?: Record_,
): Promise<Record_> {
  args.signal?.throwIfAborted();
  const url = assertTargetUrl(args.url);
  const settings = resolveSettings(config, fetchConfig);
  if (!settings.apiKey) {
    throw new Error(missingKeyMessage());
  }
  const page = await fetchPageContent(
    {
      url,
      mainContentOnly: settings.mainContentOnly,
      removeCookieBanners: settings.removeCookieBanners,
    },
    {
      apiKey: settings.apiKey,
      timeoutSeconds: settings.timeoutSeconds,
      ...(args.signal ? { signal: args.signal } : {}),
    },
  );
  args.signal?.throwIfAborted();
  const rawText = args.extractMode === "text" ? markdownToText(page.markdown) : page.markdown;
  const base = {
    url,
    finalUrl: url,
    status: 200,
    extractor: PROVIDER_ID,
    extractMode: args.extractMode,
    rawLength: rawText.length,
  };

  // Automatic web_fetch fallback: the host bounds, wraps and saves the text itself.
  if (args.sourceMaxChars !== undefined) {
    const truncated = rawText.length > args.sourceMaxChars;
    return {
      ...base,
      ...(page.title ? { title: page.title } : {}),
      text: truncated ? rawText.slice(0, args.sourceMaxChars) : rawText,
      truncated,
    };
  }

  const cap = readMaxCharsCap(config) ?? DEFAULT_MAX_CHARS;
  const maxChars = Math.min(args.maxChars ?? DEFAULT_MAX_CHARS, cap);
  const bounded = truncateSanitizedExternalContent(rawText, maxChars);
  let truncated = bounded.truncated;
  const text = wrapExternalContent(bounded.text, { source: "web_fetch", includeWarning: false });
  let title: string | undefined;
  if (page.title) {
    const boundedTitle = truncateSanitizedExternalContent(page.title, METADATA_MAX_CHARS);
    truncated ||= boundedTitle.truncated;
    title = wrapExternalContent(boundedTitle.text, { source: "web_fetch", includeWarning: false });
  }
  return {
    ...base,
    ...(title ? { title } : {}),
    externalContent: { untrusted: true, source: "web_fetch", wrapped: true },
    truncated,
    length: text.length,
    text,
  };
}

export function createCaptureKitWebFetchProvider(): WebFetchProviderPlugin {
  return {
    id: PROVIDER_ID,
    label: "CaptureKit",
    hint: "Render pages in a real browser and return clean Markdown. Free plan: 100 credits.",
    requiresCredential: true,
    credentialLabel: "CaptureKit API key",
    envVars: [API_KEY_ENV_VAR],
    placeholder: "your CaptureKit API key",
    signupUrl: SIGNUP_URL,
    docsUrl: DOCS_URL,
    autoDetectOrder: 60,
    credentialPath: CREDENTIAL_PATH,
    inactiveSecretPaths: [CREDENTIAL_PATH],
    getCredentialValue: (fetchConfig) => {
      const legacy = fetchConfig?.[PROVIDER_ID];
      if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) {
        return undefined;
      }
      if ((legacy as { enabled?: unknown }).enabled === false) {
        return undefined;
      }
      return (legacy as { apiKey?: unknown }).apiKey;
    },
    setCredentialValue: (fetchConfigTarget, value) => {
      ensureRecord(fetchConfigTarget, PROVIDER_ID).apiKey = value;
    },
    getConfiguredCredentialValue: (config) =>
      (config?.plugins?.entries?.[PLUGIN_ID]?.config as { webFetch?: { apiKey?: unknown } } | undefined)
        ?.webFetch?.apiKey,
    setConfiguredCredentialValue: (configTarget, value) => {
      const plugins = (configTarget.plugins ??= {});
      const entries = (plugins.entries ??= {});
      const entry = (entries[PLUGIN_ID] ??= {});
      const pluginConfig = (entry.config ??= {}) as Record_;
      ensureRecord(pluginConfig, "webFetch").apiKey = value;
    },
    applySelectionConfig: (config) => enableInConfig(config),
    createTool: ({ config, fetchConfig }) => ({
      description:
        "Fetch a page with CaptureKit: it loads the page in a real browser (JavaScript sites included), removes cookie banners and returns the main content as Markdown.",
      parameters: {},
      execute: async (args, context) => {
        const extra = (context ?? {}) as { signal?: AbortSignal; sourceMaxChars?: unknown };
        const sourceMaxChars = readPositiveInteger(extra.sourceMaxChars);
        const maxChars = readPositiveInteger(args.maxChars);
        return await runCaptureKitFetch(
          {
            url: typeof args.url === "string" ? args.url : "",
            extractMode: args.extractMode === "text" ? "text" : "markdown",
            ...(maxChars !== undefined ? { maxChars } : {}),
            ...(sourceMaxChars !== undefined ? { sourceMaxChars } : {}),
            ...(extra.signal ? { signal: extra.signal } : {}),
          },
          config,
          fetchConfig,
        );
      },
    }),
  };
}
