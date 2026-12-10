import {
  CloseFoundItemsRequestSchema,
  CreateFoundItemRequestSchema,
  FoundItemPhotoSchema,
  LostFoundSettingsSchema,
  SetFoundItemStatusRequestSchema,
  UpdateFoundItemRequestSchema,
  type Level,
} from '@klasbak/shared';
import type { Context } from 'hono';
import { requireAccess } from '../lib/auth';
import {
  createApp,
  getActor,
  IdSchema,
  parse,
  readJson,
  toLambdaHandler,
  type Env,
} from '../lib/http';
import * as lostFound from './service';

/*
 * Verloren voorwerpen (decision 042). Often kept by the secretariat or the reception, who need
 * no rights in the library. Owners are personal data: request logs hold route patterns,
 * never paths or bodies.
 */
export const app = createApp().basePath('/api/lost-found');

/** Access first: someone without rights learns nothing about what this school has switched on. */
async function authorize(c: Context<Env>, level: Level<'lostFound'>) {
  const actor = requireAccess(getActor(c), 'lostFound', level);
  await lostFound.assertLostFoundEnabled();
  return actor;
}

const itemId = (c: Context<Env>) => parse(IdSchema, c.req.param('id'));

// Parents and pupils: no sign-in. Only open, public items without an owner (see the service).
app.get('/public', async (c) => c.json(await lostFound.getPublicLostFound()));

app.get('/items', async (c) => {
  await authorize(c, 'view');
  return c.json(await lostFound.listFoundItems());
});

app.post('/items', async (c) => {
  const actor = await authorize(c, 'manage');
  const body = parse(CreateFoundItemRequestSchema, await readJson(c));
  if (body.item.ownerId) parse(IdSchema, body.item.ownerId);
  return c.json(await lostFound.createFoundItem(actor, body), 201);
});

app.post('/items/close', async (c) => {
  const actor = await authorize(c, 'manage');
  const { ids, status } = parse(CloseFoundItemsRequestSchema, await readJson(c));
  const valid = ids.map((id) => parse(IdSchema, id));
  return c.json(await lostFound.closeFoundItems(actor, valid, status));
});

app.get('/items/:id', async (c) => {
  await authorize(c, 'view');
  return c.json(await lostFound.getFoundItem(itemId(c)));
});

app.put('/items/:id', async (c) => {
  const actor = await authorize(c, 'manage');
  const id = itemId(c);
  const { item, version } = parse(UpdateFoundItemRequestSchema, await readJson(c));
  if (item.ownerId) parse(IdSchema, item.ownerId);
  return c.json(await lostFound.updateFoundItem(actor, id, item, version));
});

app.delete('/items/:id', async (c) => {
  const actor = await authorize(c, 'manage');
  await lostFound.deleteFoundItem(actor, itemId(c));
  return c.body(null, 204);
});

app.post('/items/:id/status', async (c) => {
  const actor = await authorize(c, 'manage');
  const id = itemId(c);
  const { status } = parse(SetFoundItemStatusRequestSchema, await readJson(c));
  return c.json(await lostFound.setFoundItemStatus(actor, id, status));
});

app.put('/items/:id/photo', async (c) => {
  const actor = await authorize(c, 'manage');
  const id = itemId(c);
  const photo = parse(FoundItemPhotoSchema, await readJson(c));
  return c.json(await lostFound.replacePhoto(actor, id, photo));
});

app.delete('/items/:id/photo', async (c) => {
  const actor = await authorize(c, 'manage');
  return c.json(await lostFound.removePhoto(actor, itemId(c)));
});

// The whole school's names: only for who notes an owner.
app.get('/owners', async (c) => {
  await authorize(c, 'manage');
  return c.json(await lostFound.listOwners());
});

app.get('/settings', async (c) => {
  await authorize(c, 'view');
  return c.json(await lostFound.getLostFoundSettings());
});

app.put('/settings', async (c) => {
  const actor = await authorize(c, 'manage');
  const settings = parse(LostFoundSettingsSchema, await readJson(c));
  return c.json(await lostFound.saveLostFoundSettings(actor, settings));
});

export const handler = toLambdaHandler(app);
