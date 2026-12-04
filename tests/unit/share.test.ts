import { readFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import handler from "../../api/share";

describe("replay link metadata", () => {
  it("returns replay-specific absolute Open Graph metadata", () => {
    let html = "";
    const request = {
      method: "GET",
      url: "/api/share?u=octocat,burkeholland&from=2026-01-01&to=2026-12-03&world=alpine&demo=1",
      headers: {
        "x-forwarded-proto": "https",
        "x-forwarded-host": "preview.example.test",
      },
    } as unknown as VercelRequest;
    const response = {
      setHeader: vi.fn(),
      status: vi.fn().mockReturnThis(),
      send: vi.fn((value: string) => {
        html = value;
      }),
    } as unknown as VercelResponse;

    handler(request, response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(html).toContain(
      'property="og:url" content="https://preview.example.test/race?u=octocat,burkeholland',
    );
    expect(html).toContain(
      'property="og:image" content="https://preview.example.test/api/card?u=octocat,burkeholland',
    );
    expect(html).not.toContain("greensquaregrandprix.com");
  });

  it("ships a static fallback and routes known social crawlers to the metadata endpoint", async () => {
    const config = JSON.parse(
      await readFile(new URL("../../vercel.json", import.meta.url), "utf8"),
    ) as {
      rewrites: Array<{ source: string; destination: string; has?: Array<{ value: string }> }>;
    };
    const botRule = config.rewrites.find(
      (rewrite) => rewrite.source === "/race" && rewrite.destination === "/api/share",
    );
    expect(botRule?.has?.[0].value).toContain("Twitterbot");
    expect(botRule?.has?.[0].value).toContain("Bluesky");
    expect(
      config.rewrites.some(
        (rewrite) => rewrite.source === "/" && rewrite.destination === "/api/share",
      ),
    ).toBe(true);
    const png = await readFile(new URL("../../public/og-default.png", import.meta.url));
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });

  it("uses an absolute default image when a crawler visits the home page", () => {
    let html = "";
    const request = {
      method: "GET",
      url: "/api/share",
      headers: {
        "x-forwarded-proto": "https",
        "x-forwarded-host": "preview.example.test",
      },
    } as unknown as VercelRequest;
    const response = {
      setHeader: vi.fn(),
      status: vi.fn().mockReturnThis(),
      send: vi.fn((value: string) => {
        html = value;
      }),
    } as unknown as VercelResponse;
    handler(request, response);
    expect(response.status).toHaveBeenCalledWith(200);
    expect(html).toContain(
      'property="og:image" content="https://preview.example.test/og-default.png"',
    );
  });
});
