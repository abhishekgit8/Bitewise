/** Small browser-side fetch helper for client components. */

export async function postJson<T = { ok: true }>(
  url: string,
  body: unknown,
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(data.error ?? "That didn't work. Please try again.");
  }

  return data;
}

export async function putJson<T = { ok: true }>(
  url: string,
  body: unknown,
): Promise<T> {
  const response = await fetch(url, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(data.error ?? "That didn't work. Please try again.");
  }

  return data;
}

export async function deleteJson<T = { ok: true }>(url: string): Promise<T> {
  const response = await fetch(url, { method: "DELETE" });
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!response.ok) {
    throw new Error(data.error ?? "That didn't work. Please try again.");
  }

  return data;
}

/**
 * Turn a thrown value into copy that is safe to show. Network failures get an
 * explicit "you're offline, nothing was lost" message instead of the browser's
 * raw `Failed to fetch`.
 */
export function friendlyError(
  cause: unknown,
  fallback = "That didn't work. Please try again.",
): string {
  const offlineMessage =
    "You look offline. Reconnect and try again — nothing you entered was lost.";

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return offlineMessage;
  }

  if (cause instanceof Error) {
    if (/failed to fetch|network ?error|load failed/i.test(cause.message)) {
      return offlineMessage;
    }
    if (cause.message) return cause.message;
  }

  return fallback;
}
