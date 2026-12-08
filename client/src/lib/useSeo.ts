import { useEffect } from "react";
import { getRouteSeoData, type RouteSeoData } from "@shared/seoConfig";

export function useSeo(seo: RouteSeoData): void {
  const structuredData = seo.structuredData
    ? JSON.stringify(seo.structuredData).replace(/</g, "\\u003c")
    : "";

  useEffect(() => {
    document.title = seo.title;

    const setMeta = (
      attribute: "name" | "property",
      key: string,
      content: string,
    ) => {
      let element = document.head.querySelector<HTMLMetaElement>(
        `meta[${attribute}="${key}"]`,
      );
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }
      element.content = content;
    };

    setMeta("name", "description", seo.description);
    setMeta("name", "robots", seo.robots);
    setMeta("property", "og:title", seo.title);
    setMeta("property", "og:description", seo.description);
    setMeta("property", "og:type", "website");
    setMeta("property", "og:url", seo.canonical);
    setMeta("property", "og:site_name", "GlidePathway");
    setMeta("property", "og:image", "https://glidepathway.com/og-image.png");
    setMeta("property", "og:image:width", "1200");
    setMeta("property", "og:image:height", "630");
    setMeta("name", "twitter:card", "summary_large_image");

    let canonical = document.head.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = seo.canonical;

    const existingJsonLd = document.getElementById("route-seo-jsonld");
    if (structuredData) {
      const script =
        existingJsonLd instanceof HTMLScriptElement
          ? existingJsonLd
          : document.createElement("script");
      script.id = "route-seo-jsonld";
      script.type = "application/ld+json";
      script.textContent = structuredData;
      if (!script.isConnected) document.head.appendChild(script);
    } else {
      existingJsonLd?.remove();
    }
  }, [seo.title, seo.description, seo.canonical, seo.robots, structuredData]);
}

export function useRouteSeo(pathname: string, isAuthenticated: boolean): void {
  useSeo(getRouteSeoData(pathname, isAuthenticated));
}
