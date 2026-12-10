import './env';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { readFile } from 'node:fs/promises';
import { Hono } from 'hono';
import type { LambdaEvent } from 'hono/aws-lambda';
import { app as catalog } from '../catalog/handler';
import { app as circulation } from '../circulation/handler';
import { app as equipment } from '../equipment/handler';
import { app as lostFound } from '../lost-found/handler';
import { app as photos } from '../photos/handler';
import { app as readers } from '../readers/handler';
import { app as safety } from '../safety/handler';
import { app as staff } from '../staff/handler';
import { logger } from '../lib/observability';
import { localPath, writeLocalFile } from '../lib/photo-files';
import { rebuildSearchIndex } from '../search-indexer/rebuild';
import { ensureLocalTable, migrateLocalData } from './table';

/*
 * Local development server. It runs the same Hono apps as the Lambdas and stands in for
 * what AWS does around them:
 *   - API Gateway's JWT authorizer → a dev sign-in: "Authorization: Dev <groups>"
 *   - the DynamoDB stream + indexer Lambda → rebuild the search index after each change
 *   - S3 + CloudFront → serve /search, /covers, /branding, /lost-found and /config.json from disk
 *   - signed links to the photos bucket → /local-photos, a folder on disk (no checks: local only)
 * It is never deployed: SAM only builds the Lambda handlers.
 */

const PORT = Number(process.env.PORT ?? 3000);
const publicDir = process.env.LOCAL_PUBLIC_DIR ?? '.local/public';
const photosDir = process.env.LOCAL_PHOTOS_DIR ?? '.local/photos';

function fakeEvent(authorization: string | undefined): { event: LambdaEvent } {
  // One or more access groups: "admin", or "library:manage,photos:upload".
  const groups = authorization?.match(/^Dev ([\w:,]+)$/)?.[1];
  const authorizer = groups
    ? {
        jwt: {
          claims: {
            sub: `dev-${groups}`,
            username: `dev-${groups}`,
            'cognito:groups': `[${groups}]`,
          },
        },
      }
    : undefined;
  return {
    event: {
      requestContext: { requestId: crypto.randomUUID(), authorizer },
    } as unknown as LambdaEvent,
  };
}

await ensureLocalTable();
await migrateLocalData();
await rebuildSearchIndex();

const server = new Hono();

server.get('/config.json', (c) =>
  c.json({
    libraryName: 'Bibliotheek (lokaal)',
    devAuth: true,
    institutionNumber: process.env.INSTITUTION_NUMBER,
  }),
);
// Like the S3 file in the cloud: always revalidated, so a reload shows the latest index.
server.use('/search/*', async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-cache');
});
server.use('/search/*', serveStatic({ root: publicDir }));
server.use('/covers/*', serveStatic({ root: publicDir }));
server.use('/branding/*', serveStatic({ root: publicDir }));
server.use('/lost-found/*', serveStatic({ root: publicDir }));

server.all('/api/catalog/*', async (c) => {
  const response = await catalog.fetch(c.req.raw, fakeEvent(c.req.header('authorization')));
  if (c.req.method !== 'GET' && response.ok) await rebuildSearchIndex();
  return response;
});
server.all('/api/readers/*', (c) =>
  readers.fetch(c.req.raw, fakeEvent(c.req.header('authorization'))),
);
server.all('/api/readers', (c) =>
  readers.fetch(c.req.raw, fakeEvent(c.req.header('authorization'))),
);
server.all('/api/staff', (c) => staff.fetch(c.req.raw, fakeEvent(c.req.header('authorization'))));
server.all('/api/staff/*', (c) => staff.fetch(c.req.raw, fakeEvent(c.req.header('authorization'))));
server.all('/api/equipment/*', (c) =>
  equipment.fetch(c.req.raw, fakeEvent(c.req.header('authorization'))),
);
server.all('/api/lost-found/*', (c) =>
  lostFound.fetch(c.req.raw, fakeEvent(c.req.header('authorization'))),
);
server.all('/api/safety/*', (c) =>
  safety.fetch(c.req.raw, fakeEvent(c.req.header('authorization'))),
);
server.all('/api/photos/*', (c) =>
  photos.fetch(c.req.raw, fakeEvent(c.req.header('authorization'))),
);
// Like a presigned S3 POST: the form's fields, then the file.
server.post('/local-photos', async (c) => {
  const form = await c.req.formData();
  const key = form.get('key');
  const file = form.get('file');
  if (typeof key !== 'string' || !(file instanceof File)) return c.text('Bad upload', 400);
  await writeLocalFile(photosDir, key, new Uint8Array(await file.arrayBuffer()));
  return c.body(null, 204);
});
server.get('/local-photos/*', async (c) => {
  const key = decodeURIComponent(c.req.path.slice('/local-photos/'.length));
  try {
    const bytes = await readFile(localPath(photosDir, key));
    const download = c.req.query('download');
    return c.body(bytes, 200, {
      'Content-Type': 'image/jpeg',
      ...(download ? { 'Content-Disposition': `attachment; filename="${download}"` } : {}),
    });
  } catch {
    return c.text('Not found', 404);
  }
});
server.all('/api/circulation/*', async (c) => {
  const response = await circulation.fetch(c.req.raw, fakeEvent(c.req.header('authorization')));
  // Loans change copy statuses, and availability is part of the search index.
  if (c.req.method !== 'GET' && response.ok) await rebuildSearchIndex();
  return response;
});

serve({ fetch: server.fetch, port: PORT }, ({ port }) => {
  logger.info(`Local API on http://localhost:${port}`);
});
