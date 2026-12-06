import type { OpenClawConfig } from "openclaw/plugin-sdk/plugin-entry";
export type CaptureKitSettings = {
    apiKey?: string;
    mainContentOnly: boolean;
    removeCookieBanners: boolean;
    timeoutSeconds: number;
};
/** `plugins.entries.capturekit.config.webFetch`. */
export declare function readWebFetchSection(cfg?: OpenClawConfig): Record<string, unknown> | undefined;
/** Legacy `tools.web.fetch.capturekit` block written by older setup flows. */
export declare function readLegacyFetchSection(fetchConfig?: Record<string, unknown>): Record<string, unknown> | undefined;
/**
 * Resolve the API key: plugin config (plain value or env SecretRef), then the legacy
 * `tools.web.fetch.capturekit.apiKey`, then the CAPTUREKIT_API_KEY environment variable.
 * A SecretRef that the operator blocked never falls back to the environment.
 */
export declare function resolveApiKey(cfg?: OpenClawConfig, fetchConfig?: Record<string, unknown>): string | undefined;
export declare function clampTimeoutSeconds(value: unknown, fallback?: number): number;
export declare function resolveSettings(cfg?: OpenClawConfig, fetchConfig?: Record<string, unknown>): CaptureKitSettings;
/** Read the host-wide `tools.web.fetch.maxCharsCap`, when set. */
export declare function readMaxCharsCap(cfg?: OpenClawConfig): number | undefined;
export declare function missingKeyMessage(): string;
