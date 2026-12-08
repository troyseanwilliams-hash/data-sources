import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import {
  createSitemapXml,
  EXACT_ROBOTS_TXT,
  injectRouteSeo,
  KNOWN_CLIENT_ROUTES,
  renderNotFoundHtml,
} from "./publicSeo";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  const projectRoot = path.resolve(distPath, "..", "..");
  const indexPath = path.join(distPath, "index.html");
  const indexTemplate = fs.readFileSync(indexPath, "utf8");
  const publicHubPath = path.join(projectRoot, "public-hub");

  // Register dynamic files before static middleware so public-hub cannot shadow them.
  app.get("/sitemap.xml", async (_req, res, next) => {
    try {
      const xml = await createSitemapXml(projectRoot, indexPath);
      res.status(200).type("application/xml").send(xml);
    } catch (error) {
      next(error);
    }
  });
  app.get("/robots.txt", (_req, res) => {
    res.status(200).type("text/plain").send(EXACT_ROBOTS_TXT);
  });

  if (fs.existsSync(publicHubPath) && fs.statSync(publicHubPath).isDirectory()) {
    app.use(express.static(publicHubPath));
  }

  app.get(KNOWN_CLIENT_ROUTES, (req, res) => {
    res.status(200).type("html").send(injectRouteSeo(indexTemplate, req.path));
  });

  app.use(express.static(distPath));
  app.use((_req, res) => {
    res.status(404).type("html").send(renderNotFoundHtml(projectRoot));
  });
}
