import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const CANDIDATE_EXTS = [".ts", ".tsx", ".mjs", ".js", "/index.ts", "/index.tsx", "/index.js"];

function resolveFile(basePath) {
  if (existsSync(basePath)) return pathToFileURL(basePath).href;
  for (const ext of CANDIDATE_EXTS) {
    const candidate = basePath + ext;
    if (existsSync(candidate)) return pathToFileURL(candidate).href;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    let resolved = null;
    if (specifier.startsWith("@/")) {
      resolved = resolveFile(join(ROOT, specifier.slice(2)));
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file:")
    ) {
      const base = resolve(dirname(fileURLToPath(context.parentURL)), specifier);
      resolved = resolveFile(base);
    }
    if (resolved) {
      const format = /\.tsx?$/.test(resolved) ? "module-typescript" : undefined;
      return format
        ? { url: resolved, format, shortCircuit: true }
        : { url: resolved, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
