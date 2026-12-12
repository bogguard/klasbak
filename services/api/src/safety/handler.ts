import {
  CheckCodeRequestSchema,
  DeskReportRequestSchema,
  PupilFoundRequestSchema,
  RenewClassCodeRequestSchema,
  ReportClassRequestSchema,
  SaveEvaluationRequestSchema,
  StartEvacuationRequestSchema,
  UpdateSafetySetupRequestSchema,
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
import * as safety from './service';

/*
 * Veiligheid en preventie (decision 046): evacuation. Teachers report their class without an
 * account, with the code on the class sheet. Codes and names travel in bodies only: request logs
 * hold route patterns, never paths or bodies.
 */
export const app = createApp().basePath('/api/safety');

/** Access first: someone without rights learns nothing about what this school has switched on. */
async function authorize(c: Context<Env>, level: Level<'safety'>) {
  const actor = requireAccess(getActor(c), 'safety', level);
  await safety.assertSafetyEnabled();
  return actor;
}

const evacuationId = (c: Context<Env>) => parse(IdSchema, c.req.param('id'));

// ---------------------------------------------------------------- A class's phone, no sign-in.
// The code is the permission (see the throttling in the template).

app.post('/public/class', async (c) => {
  const { code } = parse(CheckCodeRequestSchema, await readJson(c));
  return c.json(await safety.openClass(code));
});

app.post('/public/status', async (c) => {
  const { code } = parse(CheckCodeRequestSchema, await readJson(c));
  return c.json(await safety.classStatus(code));
});

app.post('/public/report', async (c) => {
  const request = parse(ReportClassRequestSchema, await readJson(c));
  return c.json(await safety.reportClass(request));
});

// ---------------------------------------------------------------- Preparation

app.get('/setup', async (c) => {
  await authorize(c, 'view');
  return c.json(await safety.getSetup());
});

app.put('/setup', async (c) => {
  const actor = await authorize(c, 'manage');
  const { setup, version } = parse(UpdateSafetySetupRequestSchema, await readJson(c));
  return c.json(await safety.updateSetup(actor, setup, version));
});

// The whole school's names: only for who prints the sheets or enters a paper one.
app.get('/classes', async (c) => {
  await authorize(c, 'manage');
  return c.json(await safety.listClasses());
});

app.post('/codes', async (c) => {
  const actor = await authorize(c, 'manage');
  return c.json(await safety.ensureClassCodes(actor));
});

app.post('/codes/renew', async (c) => {
  const actor = await authorize(c, 'manage');
  const { group } = parse(RenewClassCodeRequestSchema, await readJson(c));
  return c.json(await safety.renewClassCode(actor, group));
});

// ---------------------------------------------------------------- Evacuations

app.get('/evacuations', async (c) => {
  await authorize(c, 'view');
  return c.json(await safety.listEvacuations());
});

app.post('/evacuations', async (c) => {
  const actor = await authorize(c, 'manage');
  const request = parse(StartEvacuationRequestSchema, await readJson(c));
  return c.json(await safety.startEvacuation(actor, request), 201);
});

app.get('/evacuations/:id', async (c) => {
  await authorize(c, 'view');
  return c.json(await safety.getEvacuationDetail(evacuationId(c)));
});

app.delete('/evacuations/:id', async (c) => {
  const actor = await authorize(c, 'manage');
  await safety.deleteEvacuation(actor, evacuationId(c));
  return c.body(null, 204);
});

app.post('/evacuations/:id/reports', async (c) => {
  const actor = await authorize(c, 'manage');
  const id = evacuationId(c);
  const { group, ...check } = parse(DeskReportRequestSchema, await readJson(c));
  return c.json(await safety.reportFromDesk(actor, id, group, check));
});

app.post('/evacuations/:id/found', async (c) => {
  const actor = await authorize(c, 'manage');
  const id = evacuationId(c);
  const { group, pupilId } = parse(PupilFoundRequestSchema, await readJson(c));
  return c.json(await safety.pupilFound(actor, id, group, pupilId));
});

app.post('/evacuations/:id/cleared', async (c) => {
  const actor = await authorize(c, 'manage');
  return c.json(await safety.buildingsCleared(actor, evacuationId(c)));
});

app.post('/evacuations/:id/end', async (c) => {
  const actor = await authorize(c, 'manage');
  return c.json(await safety.endEvacuation(actor, evacuationId(c)));
});

app.put('/evacuations/:id/evaluation', async (c) => {
  const actor = await authorize(c, 'manage');
  const id = evacuationId(c);
  const { evaluation, version } = parse(SaveEvaluationRequestSchema, await readJson(c));
  return c.json(await safety.saveEvaluation(actor, id, evaluation, version));
});

export const handler = toLambdaHandler(app);
