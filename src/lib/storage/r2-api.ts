import type { R2Bucket } from "./r2";

/**
 * R2 through Cloudflare's REST API with an API token (R2 edit permission): for scripts that run
 * outside the Worker and have no S3 access keys, such as the nightly demo reset in GitHub
 * Actions. Whole objects only (no ranges); the site itself reads through the binding or S3.
 */
export function r2ApiBucket(config: {
  accountId: string;
  bucket: string;
  apiToken: string;
  fetch?: typeof fetch;
}): R2Bucket {
  const doFetch = config.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const base = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/r2/buckets/${encodeURIComponent(config.bucket)}/objects`;
  const auth = { authorization: `Bearer ${config.apiToken}` };
  const url = (key: string) => `${base}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const fail = async (res: Response, what: string) =>
    new Error(`R2 (API) answered ${res.status} to ${what}: ${(await res.text()).slice(0, 200)}`);

  const read = async (key: string) => {
    const res = await doFetch(url(key), { headers: auth });
    if (res.status === 404) return null;
    if (!res.ok) throw await fail(res, `GET ${key}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    return { res, bytes };
  };
  const meta = (key: string, res: Response, size: number) => ({
    key,
    size,
    httpEtag: res.headers.get("etag") ?? '""',
    uploaded: new Date(res.headers.get("last-modified") ?? Date.now()),
    httpMetadata: { contentType: res.headers.get("content-type") ?? "application/octet-stream" },
  });

  return {
    async put(key, value, options) {
      const contentType = options?.httpMetadata?.contentType ?? "application/octet-stream";
      const res = await doFetch(url(key), {
        method: "PUT",
        headers: { ...auth, "content-type": contentType },
        body: value as BodyInit,
      });
      if (!res.ok) throw await fail(res, `PUT ${key}`);
      return {
        key,
        size: value.byteLength,
        httpEtag: '""',
        uploaded: new Date(),
        httpMetadata: { contentType },
      };
    },
    async get(key) {
      const found = await read(key);
      if (!found) return null;
      const { res, bytes } = found;
      return {
        ...meta(key, res, bytes.byteLength),
        body: new ReadableStream<Uint8Array>({
          start(c) {
            c.enqueue(bytes);
            c.close();
          },
        }),
        arrayBuffer: async () =>
          bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
      };
    },
    async head(key) {
      const found = await read(key);
      return found ? meta(key, found.res, found.bytes.byteLength) : null;
    },
    async delete(keys) {
      for (const key of Array.isArray(keys) ? keys : [keys]) {
        const res = await doFetch(url(key), { method: "DELETE", headers: auth });
        if (!res.ok && res.status !== 404) throw await fail(res, `DELETE ${key}`);
      }
    },
    async list({ prefix, cursor, limit }) {
      const q = new URLSearchParams({ prefix, per_page: String(Math.min(limit ?? 1000, 1000)) });
      if (cursor) q.set("cursor", cursor);
      const res = await doFetch(`${base}?${q}`, { headers: auth });
      if (!res.ok) throw await fail(res, `LIST ${prefix}`);
      const body = (await res.json()) as {
        result?: Array<{ key: string }>;
        result_info?: { cursor?: string; is_truncated?: boolean | string };
      };
      const next = body.result_info?.cursor;
      const truncated =
        body.result_info?.is_truncated === true || body.result_info?.is_truncated === "true";
      return {
        objects: (body.result ?? []).map((o) => ({ key: o.key })),
        truncated: truncated && Boolean(next),
        cursor: next,
      };
    },
  } as R2Bucket;
}
