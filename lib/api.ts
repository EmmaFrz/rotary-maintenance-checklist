import { NextResponse, type NextRequest } from "next/server";

type Handler<C> = (request: NextRequest, context: C) => Promise<Response>;

/** Turns unexpected errors into `500 { error }` without leaking internals or personal data. */
export function apiHandler<C>(handler: Handler<C>): Handler<C> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      console.error(
        `${request.method} ${request.nextUrl.pathname} failed:`,
        (error as Error)?.name,
      );
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

/** True when the Origin header matches the site the request was sent to (SPEC 16.3). */
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const forbidden = () => NextResponse.json({ error: "Forbidden" }, { status: 403 });
