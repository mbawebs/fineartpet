import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const client = resolve("dist/client");
const server = resolve("dist/server");
const workerModules = resolve(client, "_worker");
const workerDeployConfig = resolve(".wrangler/deploy/config.json");

if (!existsSync(resolve(server, "index.js")) || !existsSync(resolve(client, "_next"))) {
  throw new Error("Build the application before packaging the Cloudflare Pages Worker.");
}

rmSync(workerModules, { recursive: true, force: true });
rmSync(workerDeployConfig, { force: true });
mkdirSync(workerModules, { recursive: true });
cpSync(server, workerModules, { recursive: true });
writeFileSync(resolve(client, "_worker.js"), `import worker from "./_worker/index.js";

export default {
  async fetch(request, env, ctx) {
    const pathname = new URL(request.url).pathname;

    if (
      env.ASSETS &&
      (pathname.startsWith("/_next/static/") ||
        pathname.startsWith("/portraits/") ||
        pathname === "/favicon.svg")
    ) {
      return env.ASSETS.fetch(request);
    }

    return worker.fetch(request, env, ctx);
  },
};
`);
writeFileSync(resolve(client, ".assetsignore"), "_worker/**\n");

console.log("Prepared Cloudflare Pages advanced-mode output in dist/client.");
