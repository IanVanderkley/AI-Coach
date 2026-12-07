/** Bound request bytes before JSON parsing, including chunked requests. */
export async function readFeedbackJson(request: Request): Promise<unknown> {
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/json"
  )
    throw new Error("Invalid request");
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    // Next may reconstruct a loopback URL with localhost instead of the incoming Host.
    const expected = request.headers.get("host");
    const parsed = new URL(origin);
    if (
      !expected ||
      parsed.host !== expected ||
      !["http:", "https:"].includes(parsed.protocol) ||
      parsed.origin !== origin
    )
      throw new Error("Invalid origin");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0,
    text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16384) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}
