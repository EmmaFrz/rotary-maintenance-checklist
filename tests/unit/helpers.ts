import { NextRequest } from "next/server";

export const TEST_HOST = "localhost:3000";

/** Builds a same-origin request as the browser would send it. */
export function apiRequest(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string>; cookie?: string } = {},
) {
  const headers: Record<string, string> = {
    host: TEST_HOST,
    origin: `http://${TEST_HOST}`,
    "content-type": "application/json",
    ...init.headers,
  };
  if (init.cookie) headers.cookie = init.cookie;
  return new NextRequest(`http://${TEST_HOST}${path}`, {
    method: init.method ?? "GET",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}
