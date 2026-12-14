import 'server-only';
import { NextResponse } from 'next/server';
import { currentUser, type User } from './auth';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const invalid = (fields: Record<string, string>) =>
  new ApiError(422, Object.keys(fields).length === 1 ? Object.values(fields)[0]! : 'Some details need fixing. They are marked below.', fields);

export const notFound = (what: string) => new ApiError(404, `This ${what} no longer exists. It may have been deleted by someone else.`);

/**
 * Writes are only accepted from pages on this same site. Browsers always send
 * Origin on POST, PUT, PATCH and DELETE, so a form on another site cannot act
 * with a signed-in team member's cookie.
 */
function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

type Handler<C> = (request: Request, context: C & { user: User }) => Promise<unknown>;
type PublicHandler<C> = (request: Request, context: C) => Promise<unknown>;

function toResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message, fields: error.fields }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json(
    { error: 'Something went wrong on our side and nothing was saved. Please try again in a minute.' },
    { status: 500 },
  );
}

/** Wraps a control-panel endpoint: same-origin check, sign-in check, JSON errors. */
type NoParams = { params: Promise<Record<string, string>> };

export function adminRoute<C extends object = NoParams>(handler: Handler<C>) {
  return async (request: Request, context: C) => {
    try {
      if (request.method !== 'GET' && !sameOrigin(request)) throw new ApiError(403, 'This request came from another website and was blocked.');
      const user = await currentUser();
      if (!user) throw new ApiError(401, 'Your session has ended. Please sign in again; your changes on this page are still here.');
      const result = await handler(request, { ...context, user });
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return toResponse(error);
    }
  };
}

export function publicRoute<C extends object = NoParams>(handler: PublicHandler<C>) {
  return async (request: Request, context: C) => {
    try {
      if (request.method !== 'GET' && !sameOrigin(request)) throw new ApiError(403, 'This request came from another website and was blocked.');
      const result = await handler(request, context);
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      return toResponse(error);
    }
  };
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    /* fall through */
  }
  throw new ApiError(400, 'The request could not be read. Please reload the page and try again.');
}

export async function paramId(params: Promise<{ id: string }>): Promise<number> {
  const { id } = await params;
  const value = Number(id);
  if (!Number.isInteger(value) || value <= 0) throw new ApiError(404, 'Not found.');
  return value;
}
