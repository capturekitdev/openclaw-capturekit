import type { OpenClawConfig, OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";
export type WebFetchProviderPlugin = Parameters<OpenClawPluginApi["registerWebFetchProvider"]>[0];
type Record_ = Record<string, unknown>;
/** Enable this plugin when it is picked as the web_fetch provider, respecting deny lists. */
export declare function enableInConfig(config: OpenClawConfig): OpenClawConfig;
export type FetchArgs = {
    url: string;
    extractMode: "markdown" | "text";
    maxChars?: number;
    sourceMaxChars?: number;
    signal?: AbortSignal;
};
/** Fetch one page through CaptureKit and shape it like the other web_fetch providers. */
export declare function runCaptureKitFetch(args: FetchArgs, config?: OpenClawConfig, fetchConfig?: Record_): Promise<Record_>;
export declare function createCaptureKitWebFetchProvider(): WebFetchProviderPlugin;
export {};
