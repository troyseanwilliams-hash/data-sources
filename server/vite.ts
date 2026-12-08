import express, { type Express } from "express";
import { createServer as createViteServer, createLogger } from "vite";
import { type Server } from "http";
import viteConfig from "../vite.config";
import fs from "fs";
import path from "path";
import { nanoid } from "nanoid";
import {
  createSitemapXml,
  EXACT_ROBOTS_TXT,
  injectRouteSeo,
  KNOWN_CLIENT_ROUTES,
  renderNotFoundHtml,
} from "./publicSeo";

const viteLogger = createLogger();

export async function setupVite(server: Server, app: Express) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server, path: "/vite-hmr" },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    customLogger: {
      ...viteLogger,
      error: (msg, options) => {
        viteLogger.error(msg, options);
        process.exit(1);
      },
    },
    server: serverOptions,
    appType: "custom",
  });

  const projectRoot = path.resolve(import.meta.dirname, "..");
  const publicHubPath = path.join(projectRoot, "public-hub");
  const sourceIndexPath = path.join(projectRoot, "client", "index.html");

  app.get("/sitemap.xml", async (_req, res, next) => {
    try {
      const xml = await createSitemapXml(projectRoot, sourceIndexPath);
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

  app.get(KNOWN_CLIENT_ROUTES, async (req, res, next) => {
    const url = req.originalUrl;

    try {
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html",
      );

      // always reload the index.html file from disk incase it changes
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`,
      );
      const transformedTemplate = await vite.transformIndexHtml(url, template);
      const page = injectRouteSeo(transformedTemplate, req.path);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e as Error);
      next(e);
    }
  });

  app.use(vite.middlewares);
  app.use((_req, res) => {
    res.status(404).type("html").send(renderNotFoundHtml(projectRoot));
  });
}
