export declare const PLUGIN_ID = "capturekit";
export declare const PROVIDER_ID = "capturekit";
export declare const SCREENSHOT_TOOL_NAME = "capturekit_screenshot";
export declare const API_BASE_URL = "https://api.capturekit.dev";
export declare const API_KEY_ENV_VAR = "CAPTUREKIT_API_KEY";
export declare const CREDENTIAL_PATH = "plugins.entries.capturekit.config.webFetch.apiKey";
export declare const SIGNUP_URL = "https://app.capturekit.dev";
export declare const DOCS_URL = "https://docs.capturekit.dev";
export declare const DEFAULT_TIMEOUT_SECONDS = 60;
export declare const MAX_TIMEOUT_SECONDS = 300;
export declare const DEFAULT_MAX_CHARS = 50000;
export declare const METADATA_MAX_CHARS = 4000;
export declare const ERROR_DETAIL_MAX_CHARS = 500;
/** Upper bound for a JSON body from the content endpoint. */
export declare const CONTENT_RESPONSE_MAX_BYTES: number;
/** OpenClaw drops tool-result images above 10 MiB, so refuse larger captures up front. */
export declare const SCREENSHOT_MAX_BYTES: number;
export declare const USER_AGENT = "openclaw-capturekit/1.0.0";
