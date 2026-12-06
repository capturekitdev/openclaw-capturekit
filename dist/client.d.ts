export declare class CaptureKitError extends Error {
    readonly status?: number;
    constructor(message: string, status?: number);
}
export type QueryValue = string | number | boolean | undefined;
export type RequestOptions = {
    apiKey: string;
    timeoutSeconds: number;
    signal?: AbortSignal;
};
/** The target page must be a public http(s) URL: CaptureKit cannot reach private networks. */
export declare function assertTargetUrl(raw: string): string;
export declare function buildApiUrl(path: string, query: Record<string, QueryValue>): string;
/**
 * GET an API endpoint. The key only ever goes to API_BASE_URL: redirects are not followed.
 */
export declare function getApi(path: string, query: Record<string, QueryValue>, options: RequestOptions, accept: string, maxBytes: number): Promise<{
    bytes: Uint8Array;
    contentType: string;
    status: number;
}>;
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
export declare function fetchPageContent(request: PageContentRequest, options: RequestOptions): Promise<PageContent>;
export declare const SCREENSHOT_FORMATS: readonly ["png", "jpeg", "webp"];
export type ScreenshotFormat = (typeof SCREENSHOT_FORMATS)[number];
export declare const SCREENSHOT_DEVICES: readonly ["iphone_14_pro", "iphone_14_pro_max", "iphone_13_pro_max", "iphone_13_mini", "iphone_12", "iphone_x", "ipad", "pixel_7_pro", "pixel_6a", "pixel_5", "galaxy_s23", "galaxy_s23_ultra", "galaxy_s8", "galaxy_fold4", "huawei_mate_50_pro", "huawei_p60_pro", "redmi_note_11", "redmi_note_12_pro"];
export declare const WAIT_UNTIL_VALUES: readonly ["load", "domcontentloaded", "networkidle0", "networkidle2"];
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
/** GET /v1/capture: the image bytes of a page. */
export declare function captureScreenshot(request: ScreenshotRequest, options: RequestOptions): Promise<Screenshot>;
