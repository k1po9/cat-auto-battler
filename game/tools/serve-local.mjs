import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../cocos/build/web-mobile", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".wasm": "application/wasm",
};

async function serveBuild(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://127.0.0.1").pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (pathname === "/favicon.ico") {
    response.writeHead(204).end();
    return;
  }
  const file = resolve(root, pathname === "/" ? "index.html" : `.${pathname}`);
  const entry = file.startsWith(root + sep) ? await stat(file).catch(() => null) : null;
  if (!entry?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    "Content-Type": types[extname(file)] ?? "application/octet-stream",
    "Content-Length": entry.size,
    "Cache-Control": "no-cache",
  });
  if (request.method === "HEAD") response.end();
  else createReadStream(file).on("error", (error) => response.destroy(error)).pipe(response);
}

export async function startLocalServer(port = 41736) {
  if (!(await stat(resolve(root, "index.html")).catch(() => null))?.isFile()) {
    throw new Error("先在 Cocos Creator 中构建 Web Mobile，输出到 cocos/build/web-mobile。");
  }

  const server = createServer(serveBuild);
  await new Promise((ready, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", reject);
      ready();
    });
  });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const server = await startLocalServer();
    console.log(`本地试玩 http://127.0.0.1:${server.address().port}/`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
