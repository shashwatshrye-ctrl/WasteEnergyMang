import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApi } from "./server/api.mjs";
import { buildEngine } from "./server/engine.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, "dist");
const production =
  process.argv.includes("--production") ||
  process.env.NODE_ENV === "production";

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

if (production && !existsSync(path.join(dist, "index.html"))) {
  console.error('There is no production build yet. Run "npm run build" first.');
  process.exit(1);
}

let handleApi;
try {
  handleApi = createApi(await buildEngine());
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

function serveBuild(pathname, response) {
  const requested = path.join(dist, pathname);
  const found =
    requested.startsWith(dist + path.sep) &&
    existsSync(requested) &&
    statSync(requested).isFile();
  const file = found ? requested : path.join(dist, "index.html");
  response.writeHead(200, {
    "content-type":
      contentTypes[path.extname(file)] ?? "application/octet-stream",
    // Vite puts a content hash in every file name under assets.
    "cache-control":
      pathname.startsWith("/assets/") && found
        ? "public, max-age=31536000, immutable"
        : "no-cache",
  });
  createReadStream(file).pipe(response);
}

const server = createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(
      new URL(request.url, "http://localhost").pathname,
    );
  } catch {
    response.writeHead(400);
    response.end("Invalid URL");
    return;
  }
  if (pathname.startsWith("/api/")) handleApi(request, response, pathname);
  else if (production) serveBuild(pathname, response);
  else vite.middlewares(request, response);
});

const vite = production
  ? null
  : await import("vite").then(({ createServer: createVite }) =>
      createVite({
        configFile: path.join(root, "vite.config.js"),
        root,
        server: { middlewareMode: true, hmr: { server } },
        appType: "spa",
      }),
    );

const port = Number(process.env.PORT || 5173);
server.on("error", (error) => {
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${port} is already in use. Set PORT to another number.`
      : error.message,
  );
  process.exit(1);
});
server.listen(port, "127.0.0.1", () => {
  console.log(`WattCycle is ready at http://127.0.0.1:${port}`);
});

async function shutdown() {
  await vite?.close();
  server.close();
  server.closeAllConnections();
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
