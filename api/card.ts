import { handleCardRequest } from "../server/card.ts";

export const config = {
  maxDuration: 60,
};

export function GET(request: Request): Promise<Response> {
  return handleCardRequest(request);
}

export function HEAD(request: Request): Promise<Response> {
  return handleCardRequest(request);
}