/** Browser-side calls to this site's API, with messages people can act on. */

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function send<T = { ok: true }>(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
    });
  } catch {
    throw new RequestError('Could not reach the server. Please check your internet connection and try again. Nothing was saved.', 0);
  }
  let data: { error?: string; fields?: Record<string, string> } & Record<string, unknown> = {};
  try {
    data = await response.json();
  } catch {
    /* a non-JSON error page */
  }
  if (!response.ok) {
    throw new RequestError(
      data.error || `The server could not complete this (error ${response.status}). Nothing was saved. Please try again.`,
      response.status,
      data.fields ?? {},
    );
  }
  return data as T;
}
