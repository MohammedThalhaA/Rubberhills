/**
 * CMS storage in a PRIVATE Vercel Blob store.
 *
 * Nothing in the store has a public link: photos and the brochure are served
 * through the website (/uploads/…), and the admin account, drafts and CVs are
 * only ever read by the API.
 */
import { put, get, del, list } from '@vercel/blob';
import { ApiError } from './cmsCore.js';

/** Connected by Vercel when a Blob store is linked to the project. */
export const isBlobConfigured = (env) => Boolean(env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID);

async function explain(work) {
  try {
    return await work();
  } catch (err) {
    console.error('[cms] Vercel Blob:', err);
    if (/private|public|access|store|: 40[013]\b/i.test(err?.message || '')) {
      throw new ApiError(503, 'The admin storage could not be opened. In Vercel → Storage, check that a Blob store with Private access is connected to this project, then redeploy.');
    }
    throw new ApiError(503, 'The admin storage is not responding. Please try again in a moment.');
  }
}

export function createBlobStorage() {
  // useCache: false → always the newest version, straight from storage
  const read = (key, useCache) => explain(() => get(key, { access: 'private', useCache }));

  return {
    async readJson(key) {
      const res = await read(key, false);
      return res?.stream ? JSON.parse(await new Response(res.stream).text()) : null;
    },
    writeJson: (key, value, { create = false } = {}) =>
      explain(() =>
        put(key, JSON.stringify(value), {
          access: 'private',
          contentType: 'application/json',
          addRandomSuffix: false,
          allowOverwrite: !create,
        })
      ),
    putFile: (key, buffer, contentType) =>
      explain(() => put(key, buffer, { access: 'private', contentType, addRandomSuffix: false })),
    async getFile(key) {
      const res = await read(key, true);
      return res?.stream ? { body: res.stream, size: res.blob.size } : null;
    },
    remove: (key) => explain(() => del(key)),
    async list(prefix) {
      const keys = [];
      let cursor;
      do {
        const page = await explain(() => list({ prefix, cursor, limit: 1000 }));
        keys.push(...page.blobs.map((b) => b.pathname));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return keys;
    },
  };
}
