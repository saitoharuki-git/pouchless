import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import type { Plugin, ResolvedConfig } from "vite";

export type BuiltFile = { path: string; content: string | Uint8Array };

export const SERVICE_WORKER_FILE = "sw.js";

/**
 * The app shell to cache for offline use, picked from every built file, and a
 * version that changes whenever any cached file does, so a deploy replaces the
 * old cache.
 */
export function precache(files: BuiltFile[]): { urls: string[]; version: string } {
  const shell = files
    .filter((f) => f.path !== SERVICE_WORKER_FILE && !f.path.endsWith(".map"))
    .sort((a, b) => a.path.localeCompare(b.path));

  const hash = createHash("sha256");
  for (const f of shell) {
    hash.update(f.path).update("\0").update(f.content).update("\0");
  }

  return { urls: ["./", ...shell.map((f) => f.path)], version: hash.digest("hex").slice(0, 12) };
}

/** After a build, writes `sw.js` into the output folder, caching the built app shell. */
export function serviceWorker(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "pouchless-service-worker",
    apply: "build",
    configResolved(resolved) {
      config = resolved;
    },
    async closeBundle() {
      const outDir = join(config.root, config.build.outDir);
      const paths = await readdir(outDir, { recursive: true, withFileTypes: true });
      const files = await Promise.all(
        paths
          .filter((entry) => entry.isFile())
          .map(async (entry) => {
            const absolute = join(entry.parentPath, entry.name);
            return {
              path: relative(outDir, absolute).split(sep).join("/"),
              content: await readFile(absolute),
            };
          }),
      );
      const { urls, version } = precache(files);
      const template = await readFile(new URL("./sw-template.js", import.meta.url), "utf8");
      const source = template
        .replace('"__VERSION__"', JSON.stringify(`pouchless-${version}`))
        .replace('["__URLS__"]', JSON.stringify(urls));
      await writeFile(join(outDir, SERVICE_WORKER_FILE), source);
    },
  };
}
