import type { OpenClawConfig } from "openclaw/plugin-sdk/plugin-entry";
import { resolvePluginConfigObject } from "openclaw/plugin-sdk/plugin-config-runtime";
import { normalizeSecretInput, readProviderEnvValue } from "openclaw/plugin-sdk/secret-input";
import { resolveReadOnlyEnvSecretRef } from "openclaw/plugin-sdk/secret-ref-readonly";
import {
  API_KEY_ENV_VAR,
  CREDENTIAL_PATH,
  DEFAULT_TIMEOUT_SECONDS,
  MAX_TIMEOUT_SECONDS,
  PLUGIN_ID,
  PROVIDER_ID,
} from "./constants.js";

export type CaptureKitSettings = {
  apiKey?: string;
  mainContentOnly: boolean;
  removeCookieBanners: boolean;
  timeoutSeconds: number;
};

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function normalizeKey(value: unknown): string | undefined {
  return normalizeSecretInput(value) || undefined;
}

/** `plugins.entries.capturekit.config.webFetch`. */
export function readWebFetchSection(cfg?: OpenClawConfig): Record<string, unknown> | undefined {
  return asRecord(asRecord(resolvePluginConfigObject(cfg, PLUGIN_ID))?.webFetch);
}

/** Legacy `tools.web.fetch.capturekit` block written by older setup flows. */
export function readLegacyFetchSection(
  fetchConfig?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  const legacy = asRecord(fetchConfig?.[PROVIDER_ID]);
  return legacy && legacy.enabled !== false ? legacy : undefined;
}

/**
 * Resolve the API key: plugin config (plain value or env SecretRef), then the legacy
 * `tools.web.fetch.capturekit.apiKey`, then the CAPTUREKIT_API_KEY environment variable.
 * A SecretRef that the operator blocked never falls back to the environment.
 */
export function resolveApiKey(
  cfg?: OpenClawConfig,
  fetchConfig?: Record<string, unknown>,
): string | undefined {
  const resolved = resolveReadOnlyEnvSecretRef({
    value: readWebFetchSection(cfg)?.apiKey,
    path: CREDENTIAL_PATH,
    cfg,
    expectedEnvId: API_KEY_ENV_VAR,
    normalizeValue: normalizeKey,
  });
  if (resolved.status === "available") {
    return resolved.value;
  }
  if (resolved.status === "blocked") {
    return undefined;
  }
  const legacy = normalizeKey(readLegacyFetchSection(fetchConfig)?.apiKey);
  if (legacy) {
    return legacy;
  }
  return normalizeKey(readProviderEnvValue([API_KEY_ENV_VAR]));
}

function readBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function clampTimeoutSeconds(value: unknown, fallback = DEFAULT_TIMEOUT_SECONDS): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return fallback;
  }
  return Math.min(Math.floor(value) || 1, MAX_TIMEOUT_SECONDS);
}

export function resolveSettings(
  cfg?: OpenClawConfig,
  fetchConfig?: Record<string, unknown>,
): CaptureKitSettings {
  const section = readWebFetchSection(cfg);
  const apiKey = resolveApiKey(cfg, fetchConfig);
  return {
    ...(apiKey ? { apiKey } : {}),
    mainContentOnly: readBoolean(section?.mainContentOnly, true),
    removeCookieBanners: readBoolean(section?.removeCookieBanners, true),
    timeoutSeconds: clampTimeoutSeconds(section?.timeoutSeconds),
  };
}

/** Read the host-wide `tools.web.fetch.maxCharsCap`, when set. */
export function readMaxCharsCap(cfg?: OpenClawConfig): number | undefined {
  const tools = asRecord((cfg as Record<string, unknown> | undefined)?.tools);
  const cap = asRecord(asRecord(tools?.web)?.fetch)?.maxCharsCap;
  return typeof cap === "number" && Number.isFinite(cap) && cap > 0 ? Math.floor(cap) : undefined;
}

export function missingKeyMessage(): string {
  return `CaptureKit needs an API key. Set ${API_KEY_ENV_VAR} in the Gateway environment, or configure ${CREDENTIAL_PATH}. Get a key at https://app.capturekit.dev (the free plan includes 100 credits).`;
}
