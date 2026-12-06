import { afterEach, describe, expect, it, vi } from "vitest";
import { handleUserSearchRequest, rankSuggestions } from "../../server/users";

const user = (login: string, name: string | null = null) => ({
  login,
  name,
  avatarUrl: `https://avatars.example/${login}`,
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("skier autocomplete", () => {
  it("puts the exact login first, then prefix matches, without duplicates", () => {
    const ranked = rankSuggestions("burke", [
      user("theburkester"),
      user("burkeholland"),
      user("Burke"),
      user("burkeholland"),
    ]);
    expect(ranked.map((entry) => entry.login)).toEqual(["Burke", "burkeholland", "theburkester"]);
  });

  it("rejects searches that can't be GitHub logins and skips empty ones", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const bad = await handleUserSearchRequest(new Request("https://x.test/api/users?q=a%20b"), "token");
    expect(bad.status).toBe(400);
    const empty = await handleUserSearchRequest(new Request("https://x.test/api/users?q=%40"), "token");
    expect(await empty.json()).toEqual({ users: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns real names from GitHub and keeps organizations out", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            exact: { __typename: "User", login: "octo", name: "Octo Person", avatarUrl: "a" },
            search: {
              nodes: [
                { __typename: "Organization", login: "octo-org" },
                { __typename: "User", login: "octocat", name: "The Octocat", avatarUrl: "b" },
              ],
            },
          },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const response = await handleUserSearchRequest(new Request("https://x.test/api/users?q=@octo"), "token");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      users: [
        { login: "octo", name: "Octo Person", avatarUrl: "a" },
        { login: "octocat", name: "The Octocat", avatarUrl: "b" },
      ],
    });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.variables).toEqual({ search: "octo in:login type:user", login: "octo" });
  });

  it("reports GitHub outages instead of an empty list", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 503 })));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = await handleUserSearchRequest(new Request("https://x.test/api/users?q=outage"), "token");
    expect(response.status).toBe(502);
  });
});
