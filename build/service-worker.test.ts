import { describe, expect, it } from "vitest";
import { precache } from "./service-worker";

const file = (path: string, content = path) => ({ path, content });

describe("precache", () => {
  it("lists every built file as a URL relative to the service worker", () => {
    const { urls } = precache([file("index.html"), file("assets/index-abc.js"), file("icon.svg")]);

    expect(urls.sort()).toEqual(["./", "assets/index-abc.js", "icon.svg", "index.html"]);
  });
});

describe("precache leaves out", () => {
  it("the service worker itself and source maps", () => {
    const { urls } = precache([file("index.html"), file("sw.js"), file("assets/index-abc.js.map")]);

    expect(urls.sort()).toEqual(["./", "index.html"]);
  });
});

describe("precache version", () => {
  const shell = [file("index.html", "<html>"), file("icon.svg", "<svg>")];

  it("stays the same when no file changes", () => {
    expect(precache(shell).version).toBe(precache([...shell].reverse()).version);
  });

  it("changes when a file's content changes, even under the same name", () => {
    const changedIcon = [file("index.html", "<html>"), file("icon.svg", "<svg changed>")];

    expect(precache(changedIcon).version).not.toBe(precache(shell).version);
  });

  it("changes when a file is added", () => {
    expect(precache([...shell, file("assets/new.js")]).version).not.toBe(precache(shell).version);
  });

  it("ignores changes to files that are not cached", () => {
    expect(precache([...shell, file("assets/a.js.map", "new map")]).version).toBe(
      precache([...shell, file("assets/a.js.map", "old map")]).version,
    );
  });
});
