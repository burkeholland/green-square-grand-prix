import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFile, readdir, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleCardRequest } from "../../server/card";

const require = createRequire(import.meta.url);
const { build } = require("@vercel/node") as {
  build: (options: Record<string, unknown>) => Promise<{
    output: { files: Record<string, unknown> };
  }>;
};
const { glob } = require("@vercel/build-utils") as {
  glob: (
    pattern: string,
    options: { cwd: string; dot: boolean; ignore: string[] },
  ) => Promise<Record<string, unknown>>;
};

afterEach(() => vi.unstubAllGlobals());

describe("production social card", () => {
  it("inherits JSX compilation from the root config used by Vercel", async () => {
    const output = join(process.cwd(), "node_modules", ".tmp", "vercel-card");
    await rm(output, { recursive: true, force: true });
    try {
      const tsc = join(dirname(require.resolve("typescript/package.json")), "bin", "tsc");
      execFileSync(process.execPath, [tsc, "-p", "tests/fixtures/tsconfig.vercel-card.json"], { stdio: "pipe" });
      const files = await readdir(output, { recursive: true });
      const cardOutput = files.find((file) => file.endsWith(join("server", "card.js")));
      expect(cardOutput).toBeTruthy();
      const emitted = await readFile(join(output, cardOutput!), "utf8");
      expect(emitted).not.toContain("<div");
    } finally {
      await rm(output, { recursive: true, force: true });
    }
  }, 20_000);

  it("renders a 1200x630 PNG through Vercel OG", async () => {
    const response = await handleCardRequest(
      new Request(
        "https://greensquaregrandprix.com/api/card?u=burkeholland,octocat,torvalds&from=2026-01-01&to=2026-12-03&demo=1",
      ),
    );
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(bytes.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect(bytes.readUInt32BE(16)).toBe(1200);
    expect(bytes.readUInt32BE(20)).toBe(630);
    expect(bytes.byteLength).toBeGreaterThan(20_000);
  });

  it("is fully traced by the installed Vercel builder", async () => {
    const workPath = process.cwd();
    const files = await glob("**/*", {
      cwd: workPath,
      dot: true,
      ignore: [
        "node_modules/**",
        ".git/**",
        "dist/**",
        "test-results/**",
        "playwright-report/**",
        ".vercel/**",
      ],
    });
    const result = await build({
      files,
      entrypoint: "api/card.tsx",
      workPath,
      repoRootPath: workPath,
      config: {
        zeroConfig: true,
        functions: {
          "api/card.tsx": { installCommand: "" },
        },
      },
      meta: { skipDownload: true },
    });
    const traced = Object.keys(result.output.files).map((file) =>
      file.replaceAll("\\", "/"),
    );
    expect(traced).toContain("api/card.js");
    expect(traced).toContain("server/card.js");
    expect(traced).toContain("src/lib/skierArt.js");
    expect(traced).toContain("src/lib/alpineArt.js");
    expect(traced).toContain("server/contributions.js");
    expect(traced).toContain("node_modules/@vercel/og/dist/index.edge.js");
    expect(traced).toContain("node_modules/@vercel/og/dist/resvg.wasm");
  }, 30_000);

  it("falls back to the static card if cold live data is too slow for Edge", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException("Timed out", "TimeoutError");
      }),
    );
    const response = await handleCardRequest(
      new Request(
        "https://greensquaregrandprix.com/api/card?u=octocat&from=2008-01-01&to=2026-12-03",
      ),
    );
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://greensquaregrandprix.com/og-default.png",
    );
  });
});
