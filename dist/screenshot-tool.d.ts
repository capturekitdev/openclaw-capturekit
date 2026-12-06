import type { AnyAgentTool, OpenClawConfig } from "openclaw/plugin-sdk/plugin-entry";
import { Type, type Static } from "typebox";
export declare const ScreenshotParameters: Type.TObject<{
    url: Type.TString;
    format: Type.TOptional<Type.TUnion<Type.TLiteral<"png" | "jpeg" | "webp">[]>>;
    fullPage: Type.TOptional<Type.TBoolean>;
    device: Type.TOptional<Type.TUnion<Type.TLiteral<"iphone_14_pro" | "iphone_14_pro_max" | "iphone_13_pro_max" | "iphone_13_mini" | "iphone_12" | "iphone_x" | "ipad" | "pixel_7_pro" | "pixel_6a" | "pixel_5" | "galaxy_s23" | "galaxy_s23_ultra" | "galaxy_s8" | "galaxy_fold4" | "huawei_mate_50_pro" | "huawei_p60_pro" | "redmi_note_11" | "redmi_note_12_pro">[]>>;
    viewportWidth: Type.TOptional<Type.TInteger>;
    viewportHeight: Type.TOptional<Type.TInteger>;
    selector: Type.TOptional<Type.TString>;
    removeCookieBanners: Type.TOptional<Type.TBoolean>;
    removeAds: Type.TOptional<Type.TBoolean>;
    waitUntil: Type.TOptional<Type.TUnion<Type.TLiteral<"load" | "domcontentloaded" | "networkidle0" | "networkidle2">[]>>;
    waitForSelector: Type.TOptional<Type.TString>;
    delay: Type.TOptional<Type.TNumber>;
}>;
export type ScreenshotParams = Static<typeof ScreenshotParameters>;
export declare function createScreenshotTool(getConfig: () => OpenClawConfig | undefined): AnyAgentTool;
