export const PLUGIN_ID = "capturekit";
export const PROVIDER_ID = "capturekit";
export const SCREENSHOT_TOOL_NAME = "capturekit_screenshot";

export const API_BASE_URL = "https://api.capturekit.dev";
export const API_KEY_ENV_VAR = "CAPTUREKIT_API_KEY";
export const CREDENTIAL_PATH = "plugins.entries.capturekit.config.webFetch.apiKey";

export const SIGNUP_URL = "https://app.capturekit.dev";
export const DOCS_URL = "https://docs.capturekit.dev";

export const DEFAULT_TIMEOUT_SECONDS = 60;
export const MAX_TIMEOUT_SECONDS = 300;
export const DEFAULT_MAX_CHARS = 50_000;
export const METADATA_MAX_CHARS = 4_000;
export const ERROR_DETAIL_MAX_CHARS = 500;

/** Upper bound for a JSON body from the content endpoint. */
export const CONTENT_RESPONSE_MAX_BYTES = 32 * 1024 * 1024;
/** OpenClaw drops tool-result images above 10 MiB, so refuse larger captures up front. */
export const SCREENSHOT_MAX_BYTES = 10 * 1024 * 1024;

export const USER_AGENT = "openclaw-capturekit/1.0.0";
