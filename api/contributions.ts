import type { VercelRequest, VercelResponse } from "@vercel/node";
import { handleContributionsRequest } from "../server/contributions.ts";

export const config = {
  maxDuration: 120,
};

export default async function handler(
  request: VercelRequest,
  response: VercelResponse,
): Promise<void> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.status(405).json({
      error: { code: "METHOD_NOT_ALLOWED", message: "Use GET for race data." },
    });
    return;
  }

  const protocol = request.headers["x-forwarded-proto"] ?? "https";
  const host = request.headers["x-forwarded-host"] ?? request.headers.host;
  const result = await handleContributionsRequest(
    new Request(`${protocol}://${host}${request.url ?? ""}`, {
      method: request.method,
      headers: new Headers(request.headers as Record<string, string>),
    }),
    process.env.GITHUB_TOKEN,
  );
  const body = await result.text();
  response.status(result.status);
  result.headers.forEach((value, key) => response.setHeader(key, value));
  response.send(body);
}
