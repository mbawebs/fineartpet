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
writeFileSync(resolve(client, "_worker.js"), 'export { default } from "./_worker/index.js";\n');
writeFileSync(resolve(client, ".assetsignore"), "_worker/**\n");

console.log("Prepared Cloudflare Pages advanced-mode output in dist/client.");
