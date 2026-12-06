export interface UserSuggestion {
  login: string;
  name: string | null;
  avatarUrl: string;
}

const PREFIX_PATTERN = /^[A-Za-z0-9-]{1,39}$/;
const LOGIN_PATTERN = /^(?!-)(?!.*--)[A-Za-z0-9-]{1,39}(?<!-)$/;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_RESULTS = 6;
const cache = new Map<string, { expiresAt: number; value: UserSuggestion[] }>();
const windows = new Map<string, { count: number; resetsAt: number }>();

function json(body: unknown, status: number, cacheControl = "private, max-age=0"): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cacheControl },
  });
}

function rateLimited(request: Request): boolean {
  const now = Date.now();
  const identity =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "anonymous";
  const existing = windows.get(identity);
  const window = existing && existing.resetsAt > now ? existing : { count: 0, resetsAt: now + 60_000 };
  window.count += 1;
  windows.set(identity, window);
  if (windows.size > 1_000) {
    for (const [key, value] of windows) if (value.resetsAt <= now) windows.delete(key);
  }
  return window.count > 90;
}

type GraphqlUser = { __typename?: string; login?: string; name?: string | null; avatarUrl?: string } | null;

async function searchWithToken(query: string, token: string): Promise<UserSuggestion[]> {
  const exact = LOGIN_PATTERN.test(query);
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({
      query: `query SkierSearch($search: String!${exact ? ", $login: String!" : ""}) {
        ${exact ? "exact: user(login: $login) { __typename login name avatarUrl(size: 64) }" : ""}
        search(query: $search, type: USER, first: ${MAX_RESULTS + 2}) {
          nodes { __typename ... on User { login name avatarUrl(size: 64) } }
        }
      }`,
      variables: { search: `${query} in:login type:user`, ...(exact ? { login: query } : {}) },
    }),
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`GitHub search failed with ${response.status}`);
  const payload = (await response.json()) as {
    data?: { exact?: GraphqlUser; search?: { nodes?: GraphqlUser[] } } | null;
  };
  const users = [payload.data?.exact ?? null, ...(payload.data?.search?.nodes ?? [])];
  return users
    .filter((user): user is NonNullable<GraphqlUser> => Boolean(user?.login) && user?.__typename === "User")
    .map((user) => ({ login: user.login!, name: user.name || null, avatarUrl: user.avatarUrl ?? "" }));
}

async function searchWithoutToken(query: string): Promise<UserSuggestion[]> {
  const url = `https://api.github.com/search/users?q=${encodeURIComponent(`${query} in:login type:user`)}&per_page=${MAX_RESULTS + 2}`;
  const response = await fetch(url, {
    headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`GitHub search failed with ${response.status}`);
  const payload = (await response.json()) as { items?: Array<{ login: string; avatar_url: string }> };
  return (payload.items ?? []).map((item) => ({ login: item.login, name: null, avatarUrl: item.avatar_url }));
}

// Exact login first, then logins that start with what was typed, then everything else GitHub matched.
export function rankSuggestions(query: string, users: UserSuggestion[]): UserSuggestion[] {
  const typed = query.toLowerCase();
  const seen = new Set<string>();
  const unique = users.filter((user) => {
    const key = user.login.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const score = (login: string) => {
    const lower = login.toLowerCase();
    return lower === typed ? 0 : lower.startsWith(typed) ? 1 : 2;
  };
  return unique
    .map((user, index) => ({ user, index }))
    .sort((a, b) => score(a.user.login) - score(b.user.login) || a.index - b.index)
    .slice(0, MAX_RESULTS)
    .map(({ user }) => user);
}

export async function handleUserSearchRequest(request: Request, token: string | undefined): Promise<Response> {
  const query = (new URL(request.url).searchParams.get("q") ?? "").trim().replace(/^@/, "");
  if (!query) return json({ users: [] }, 200);
  if (!PREFIX_PATTERN.test(query)) {
    return json({ error: { code: "INVALID_QUERY", message: "Search with letters, numbers, or hyphens." } }, 400);
  }
  const key = query.toLowerCase();
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return json({ users: cached.value }, 200, "public, max-age=300, s-maxage=86400");
  }
  if (rateLimited(request)) {
    return json({ error: { code: "RATE_LIMITED", message: "Too many searches. Try again in a minute." } }, 429);
  }
  try {
    const found = token ? await searchWithToken(query, token) : await searchWithoutToken(query);
    const users = rankSuggestions(query, found);
    if (cache.size >= 500) {
      const oldest = cache.keys().next().value as string | undefined;
      if (oldest) cache.delete(oldest);
    }
    cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value: users });
    return json({ users }, 200, "public, max-age=300, s-maxage=86400");
  } catch (error) {
    console.error("GitHub user search failed", error);
    return json({ error: { code: "SEARCH_UNAVAILABLE", message: "GitHub search is unavailable right now." } }, 502);
  }
}
