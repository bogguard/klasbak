import { MODULE_LEVELS, MODULES, type Module } from '@klasbak/shared';
import type { Hono } from 'hono';
import type { LambdaEvent } from 'hono/aws-lambda';
import { describe, expect, it } from 'vitest';
import { app as catalog } from '../catalog/handler';
import { app as circulation } from '../circulation/handler';
import { app as equipment } from '../equipment/handler';
import { app as lostFound } from '../lost-found/handler';
import { app as photos } from '../photos/handler';
import { app as readers } from '../readers/handler';
import { app as safety } from '../safety/handler';
import { app as staff } from '../staff/handler';
import type { Env } from './http';

/*
 * Every route of every API, so a new route can't be forgotten: it is refused for who has no
 * access unless it is listed here. Only refusals are tried, so no test touches any data.
 */

const APPS: Array<{ app: Hono<Env>; module: Module | 'admin' }> = [
  { app: catalog, module: 'library' },
  { app: circulation, module: 'library' },
  { app: readers, module: 'library' },
  { app: equipment, module: 'equipment' },
  { app: photos, module: 'photos' },
  { app: lostFound, module: 'lostFound' },
  { app: safety, module: 'safety' },
  { app: staff, module: 'admin' },
];

const PUBLIC = [
  'GET /api/catalog/public/titles/:id',
  'POST /api/photos/public/access',
  'GET /api/lost-found/public',
  'POST /api/safety/public/class',
  'POST /api/safety/public/status',
  'POST /api/safety/public/report',
];
/** All staff: the menu shows the modules that are switched on. */
const ANY_STAFF = ['GET /api/circulation/settings'];

const ADMIN_ONLY = [
  'PUT /api/circulation/settings',
  'PUT /api/circulation/branding',
  'PUT /api/circulation/branding/logo',
  'DELETE /api/circulation/branding/logo',
  'GET /api/circulation/export',
  'POST /api/readers/import',
  'POST /api/readers/deactivate',
  'DELETE /api/readers/:id',
];

/** What a module's lowest level may do: look, and for the photographer also upload and sort. */
const LOWEST_LEVEL = [
  'GET /api/catalog/titles/:id',
  'GET /api/catalog/copies/:barcode',
  'GET /api/catalog/exchanges',
  'GET /api/catalog/exchanges/:id',
  'GET /api/circulation/loans',
  'POST /api/circulation/my-books',
  'GET /api/circulation/statistics',
  'GET /api/readers',
  'GET /api/readers/:id',
  'GET /api/equipment/assets',
  'GET /api/equipment/assets/:id',
  'GET /api/lost-found/items',
  'GET /api/lost-found/items/:id',
  'GET /api/lost-found/settings',
  'GET /api/safety/setup',
  'GET /api/safety/evacuations',
  'GET /api/safety/evacuations/:id',
  'GET /api/photos/pupils',
  'GET /api/photos/days',
  'GET /api/photos/days/:id',
  'POST /api/photos/days/:id/uploads',
  'POST /api/photos/days/:id/photos',
  'PUT /api/photos/days/:id/photos/:photoId',
  'DELETE /api/photos/days/:id/photos/:photoId',
  'POST /api/photos/days/:id/images',
];

const ROUTES = APPS.flatMap(({ app, module }) =>
  app.routes
    .filter((route) => route.method !== 'ALL') // middleware
    .map(({ method, path }) => ({ app, module, method, path, name: `${method} ${path}` })),
);
const PROTECTED = ROUTES.filter((route) => !PUBLIC.includes(route.name));

type Route = (typeof ROUTES)[number];

async function statusFor(route: Route, groups: string[] | undefined): Promise<number> {
  const claims = { sub: 'u', username: 'u', 'cognito:groups': `[${groups?.join(' ') ?? ''}]` };
  const response = await route.app.request(
    route.path.replaceAll(/:\w+/g, '01JABCDEFGHJKMNPQRSTVWXYZ0'),
    {
      method: route.method,
      headers: { 'content-type': 'application/json' },
      body: route.method === 'GET' ? undefined : '{}',
    },
    {
      event: {
        requestContext: { requestId: 'r', authorizer: groups && { jwt: { claims } } },
      } as unknown as LambdaEvent,
    },
  );
  return response.status;
}

const manage = (modules: readonly Module[]) => modules.map((module) => `${module}:manage`);

describe('access to every route', () => {
  it('knows every route it lists', () => {
    const names = ROUTES.map((route) => route.name);
    expect(names).toEqual(
      expect.arrayContaining([...PUBLIC, ...ANY_STAFF, ...ADMIN_ONLY, ...LOWEST_LEVEL]),
    );
  });

  it.each(PROTECTED)('$name: refuses visitors, and readers and teachers', async (route) => {
    expect(await statusFor(route, undefined)).toBe(401);
    expect(await statusFor(route, ['teacher', 'reader'])).toBe(403);
  });

  it.each(PROTECTED.filter((route) => !ANY_STAFF.includes(route.name)))(
    '$name: refuses who manages every other module',
    async (route) => {
      const others = MODULES.filter((module) => module !== route.module);
      expect(await statusFor(route, manage(others))).toBe(403);
    },
  );

  it.each(PROTECTED.filter(({ name }) => ![...ANY_STAFF, ...LOWEST_LEVEL].includes(name)))(
    '$name: refuses the lowest level of every module',
    async (route) => {
      const lowest = MODULES.map((module) => `${module}:${MODULE_LEVELS[module][0]}`);
      expect(await statusFor(route, lowest)).toBe(403);
    },
  );

  it.each(PROTECTED.filter(({ name, module }) => ADMIN_ONLY.includes(name) || module === 'admin'))(
    '$name: refuses who manages every module but is no administrator',
    async (route) => {
      expect(await statusFor(route, manage(MODULES))).toBe(403);
    },
  );
});
