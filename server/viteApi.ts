import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { handleCardRequest } from "./card.tsx";
import { handleContributionsRequest } from "./contributions.ts";
import { handleUserSearchRequest } from "./users.ts";

async function sendResponse(response: ServerResponse, result: Response): Promise<void> {
  response.statusCode = result.status;
  result.headers.forEach((value, key) => response.setHeader(key, value));
  const content = Buffer.from(await result.arrayBuffer());
  response.end(content);
}

function requestFor(request: IncomingMessage): Request {
  const host = request.headers.host ?? "localhost:5173";
  return new Request(`http://${host}${request.url ?? "/"}`, {
    method: request.method ?? "GET",
    headers: new Headers(request.headers as Record<string, string>),
  });
}

export function viteApi(token?: string): Plugin {
  return {
    name: "green-square-api",
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        if (!request.url?.startsWith("/api/")) {
          next();
          return;
        }
        try {
          if (request.url.startsWith("/api/contributions")) {
            await sendResponse(
              response,
              await handleContributionsRequest(requestFor(request), token),
            );
          } else if (request.url.startsWith("/api/card")) {
            await sendResponse(response, await handleCardRequest(requestFor(request)));
          } else if (request.url.startsWith("/api/users")) {
            await sendResponse(response, await handleUserSearchRequest(requestFor(request), token));
          } else {
            next();
          }
        } catch (error) {
          console.error("Local API request failed", error);
          response.statusCode = 500;
          response.setHeader("Content-Type", "application/json; charset=utf-8");
          response.end(
            JSON.stringify({
              error: {
                code: "INTERNAL_ERROR",
                message: "The local race service could not complete the request.",
              },
            }),
          );
        }
      });
    },
  };
}
