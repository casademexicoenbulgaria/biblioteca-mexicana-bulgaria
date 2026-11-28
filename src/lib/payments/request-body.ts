import "server-only";

export class PayloadTooLarge extends Error {}

export async function readLimitedBody(
  request: Request,
  maxBytes: number
): Promise<string> {
  const length = request.headers.get("content-length");

  if (length && Number(length) > maxBytes) {
    throw new PayloadTooLarge();
  }

  if (!request.body) {
    throw new Error("Missing request body");
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) break;

      size += value.byteLength;

      if (size > maxBytes) {
        await reader.cancel();
        throw new PayloadTooLarge();
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks).toString("utf8");
}
