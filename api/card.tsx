import { handleCardRequest } from "../server/card";

export const config = {
  runtime: "edge",
};

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Use GET for social cards.", { status: 405 });
  }
  return handleCardRequest(request);
}
