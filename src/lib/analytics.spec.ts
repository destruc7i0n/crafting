import { afterEach, describe, expect, it, vi } from "vitest";

const productionOrigin = "https://crafting.thedestruc7i0n.ca";

function stubBrowser(origin: string) {
  const append = vi.fn<(script: HTMLScriptElement) => void>();
  vi.stubGlobal("window", {
    location: new URL("/recipes", origin),
    matchMedia: () => ({ matches: true }),
  });
  vi.stubGlobal("document", {
    head: { append },
    createElement: () => ({}),
    title: "Recipes",
    referrer: "",
  });
  return append;
}

describe("analytics", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it.each([
    { prod: false, origin: productionOrigin },
    { prod: true, origin: "http://localhost:4173" },
    { prod: true, origin: "https://preview.crafting.pages.dev" },
  ])("stays off for $origin (PROD=$prod)", async ({ prod, origin }) => {
    vi.stubEnv("PROD", prod);
    const append = stubBrowser(origin);
    const gtag = vi.fn<() => void>();
    window.gtag = gtag;

    const analytics = await import("./analytics");
    analytics.initializeAnalytics();
    analytics.trackThemeChange({ prev_theme: "system", theme: "dark" });

    expect(append).not.toHaveBeenCalled();
    expect(window.dataLayer).toBeUndefined();
    expect(gtag).not.toHaveBeenCalled();
  });

  it("does not initialize during prerendering", async () => {
    vi.stubEnv("PROD", true);
    const analytics = await import("./analytics");
    expect(() => analytics.initializeAnalytics()).not.toThrow();
  });

  it("loads the tag and queues one page view on the production site", async () => {
    vi.stubEnv("PROD", true);
    const append = stubBrowser(productionOrigin);
    const analytics = await import("./analytics");

    analytics.trackAnalyticsContext({ theme: "system" });
    analytics.initializeAnalytics();
    analytics.initializeAnalytics();
    analytics.trackThemeChange({ prev_theme: "system", theme: "dark" });

    expect(append).toHaveBeenCalledTimes(1);
    expect(append).toHaveBeenCalledWith({
      async: true,
      src: "https://www.googletagmanager.com/gtag/js?id=G-BZ61P6Z37L",
    });
    expect(window.dataLayer?.map((args) => Array.from(args))).toEqual([
      ["js", expect.any(Date)],
      ["config", "G-BZ61P6Z37L", { send_page_view: false }],
      [
        "event",
        "page_view",
        expect.objectContaining({ page_location: window.location.href, theme: "system" }),
      ],
      ["event", "change_theme", expect.objectContaining({ theme: "dark" })],
    ]);
  });
});
