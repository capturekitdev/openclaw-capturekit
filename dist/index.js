import { definePluginEntry } from "openclaw/plugin-sdk/plugin-entry";
import { PLUGIN_ID } from "./constants.js";
import { createCaptureKitWebFetchProvider } from "./fetch-provider.js";
import { createScreenshotTool } from "./screenshot-tool.js";
export default definePluginEntry({
    id: PLUGIN_ID,
    name: "CaptureKit",
    description: "CaptureKit web_fetch provider (pages as clean Markdown, rendered in a real browser) and a screenshot tool.",
    register(api) {
        api.registerWebFetchProvider(createCaptureKitWebFetchProvider());
        api.registerTool(createScreenshotTool(() => api.config));
    },
});
export { createCaptureKitWebFetchProvider, runCaptureKitFetch } from "./fetch-provider.js";
export { createScreenshotTool } from "./screenshot-tool.js";
