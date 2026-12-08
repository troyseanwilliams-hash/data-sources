import fs from "fs";
import path from "path";
import {
  getRouteSeoData,
  SEO_SITE_ORIGIN,
} from "../shared/seoConfig";

export const KNOWN_CLIENT_ROUTES = [
  "/",
  "/pricing",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/welcome",
  "/intake",
  "/assets",
  "/debts",
  "/subscriptions",
  "/insights",
  "/portfolio",
  "/goals",
  "/profile",
  "/signals",
  "/dashboard",
];

const escapeHtml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

export function injectRouteSeo(html: string, pathname: string): string {
  const seo = getRouteSeoData(pathname);
  const jsonLd = seo.structuredData
    ? `<script id="route-seo-jsonld" type="application/ld+json">${JSON.stringify(seo.structuredData).replace(/</g, "\\u003c")}</script>`
    : "";
  const tags = [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="robots" content="${seo.robots}" />`,
    `<link rel="canonical" href="${escapeHtml(seo.canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${escapeHtml(seo.canonical)}" />`,
    `<meta property="og:site_name" content="GlidePathway" />`,
    `<meta property="og:image" content="${SEO_SITE_ORIGIN}/og-image.png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    jsonLd,
  ]
    .filter(Boolean)
    .join("\n    ");

  const cleanHtml = html
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, "")
    .replace(
      /<meta\b(?=[^>]*(?:name|property)=["'](?:description|robots|og:[^"']+|twitter:[^"']+)["'])[^>]*>/gi,
      "",
    )
    .replace(/<link\b(?=[^>]*rel=["']canonical["'])[^>]*>/gi, "")
    .replace(
      /<script\b(?=[^>]*id=["']route-seo-jsonld["'])[^>]*>[\s\S]*?<\/script>/gi,
      "",
    );

  return cleanHtml.replace("</head>", `    ${tags}\n  </head>`);
}

function xmlEscape(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function formatLastmod(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function createSitemapXml(
  projectRoot: string,
  indexFilePath: string,
): Promise<string> {
  const urls: { loc: string; lastmod?: string }[] = [
    { loc: `${SEO_SITE_ORIGIN}/` },
    { loc: `${SEO_SITE_ORIGIN}/pricing` },
  ];

  try {
    const indexStat = await fs.promises.stat(indexFilePath);
    urls[0].lastmod = formatLastmod(indexStat.mtime);
    urls[1].lastmod = formatLastmod(indexStat.mtime);
  } catch {
    // The sitemap remains available if the source or built index is unavailable.
  }

  const hubRoot = path.join(projectRoot, "public-hub");
  try {
    const hubStat = await fs.promises.stat(hubRoot);
    if (!hubStat.isDirectory()) throw new Error("public-hub is not a directory");

    const calculatorsDir = path.join(hubRoot, "calculators");
    try {
      const calculatorsStat = await fs.promises.stat(calculatorsDir);
      if (calculatorsStat.isDirectory()) {
        urls.push({
          loc: `${SEO_SITE_ORIGIN}/calculators/`,
          lastmod: formatLastmod(calculatorsStat.mtime),
        });

        const collectHtmlFiles = async (directory: string): Promise<void> => {
          const entries = await fs.promises.readdir(directory, { withFileTypes: true });
          for (const entry of entries) {
            const absolutePath = path.join(directory, entry.name);
            if (entry.isDirectory()) {
              await collectHtmlFiles(absolutePath);
            } else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) {
              const relativePath = path.relative(hubRoot, absolutePath);
              const urlPath = relativePath
                .split(path.sep)
                .map((segment) => encodeURIComponent(segment))
                .join("/");
              const stat = await fs.promises.stat(absolutePath);
              urls.push({
                loc: `${SEO_SITE_ORIGIN}/${urlPath}`,
                lastmod: formatLastmod(stat.mtime),
              });
            }
          }
        };

        await collectHtmlFiles(calculatorsDir);
      }
    } catch {
      // A hub may be present before its calculator pages are added.
    }

    for (const fileName of [
      "about.html",
      "privacy.html",
      "terms.html",
      "disclaimer.html",
      "contact.html",
    ]) {
      const filePath = path.join(hubRoot, fileName);
      try {
        const stat = await fs.promises.stat(filePath);
        if (stat.isFile()) {
          urls.push({
            loc: `${SEO_SITE_ORIGIN}/${fileName}`,
            lastmod: formatLastmod(stat.mtime),
          });
        }
      } catch {
        // Include only hub pages that exist.
      }
    }
  } catch {
    // public-hub is optional.
  }

  const entries = urls
    .map(
      ({ loc, lastmod }) =>
        `  <url><loc>${xmlEscape(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}</url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

export function renderNotFoundHtml(projectRoot: string): string {
  const custom404 = path.join(projectRoot, "public-hub", "404.html");
  if (fs.existsSync(custom404) && fs.statSync(custom404).isFile()) {
    return fs.readFileSync(custom404, "utf8");
  }

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>Page not found | GlidePathway</title>
  <style>body{font:16px/1.6 system-ui,sans-serif;margin:0;padding:4rem 1.5rem;color:#20243b;background:#f7f8fc}main{max-width:42rem;margin:auto}a{color:#4f46e5}</style>
</head>
<body><main><h1>Page not found</h1><p>That GlidePathway page could not be found.</p><p><a href="/">Go to the home page</a> · <a href="/pricing">View pricing</a></p></main></body>
</html>`;
}

export const EXACT_ROBOTS_TXT = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /login
Disallow: /register
Disallow: /welcome
Disallow: /intake
Sitemap: https://glidepathway.com/sitemap.xml
`;
