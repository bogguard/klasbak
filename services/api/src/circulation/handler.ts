import {
  LogoUploadRequestSchema,
  MyBooksRequestSchema,
  StatisticsQuerySchema,
  RenewRequestSchema,
  UpdateBrandingRequestSchema,
  ScanRequestSchema,
  UpdateSettingsRequestSchema,
} from '@klasbak/shared';
import { requireAccess, requireAdmin, requireStaff } from '../lib/auth';
import { createApp, getActor, parse, readJson, toLambdaHandler } from '../lib/http';
import * as branding from '../branding/service';
import { exportPage } from '../export/service';
import * as circulation from './service';

export const app = createApp().basePath('/api/circulation');

app.post('/scan', async (c) => {
  const actor = requireAccess(getActor(c), 'library', 'manage');
  const { code, readerId } = parse(ScanRequestSchema, await readJson(c));
  return c.json(await circulation.scan(actor, code, readerId));
});

app.post('/renew', async (c) => {
  const actor = requireAccess(getActor(c), 'library', 'manage');
  const { readerId, loanId } = parse(RenewRequestSchema, await readJson(c));
  return c.json(await circulation.renewLoan(actor, readerId, loanId));
});

app.get('/loans', async (c) => {
  requireAccess(getActor(c), 'library', 'view');
  return c.json(await circulation.listLoans({ overdue: c.req.query('overdue') === 'true' }));
});

// "Mijn boeken": runs on a library device signed in by staff, where pupils scan their card.
app.post('/my-books', async (c) => {
  requireAccess(getActor(c), 'library', 'view');
  const { code } = parse(MyBooksRequestSchema, await readJson(c));
  return c.json(await circulation.myBooks(code));
});

app.get('/statistics', async (c) => {
  requireAccess(getActor(c), 'library', 'view');
  const { from, to } = parse(StatisticsQuerySchema, {
    from: c.req.query('from'),
    to: c.req.query('to'),
  });
  return c.json(await circulation.statistics(from, to));
});

// All staff read these: the menu shows the modules that are switched on.
app.get('/settings', async (c) => {
  requireStaff(getActor(c));
  return c.json(await circulation.getSettings());
});

app.put('/settings', async (c) => {
  const actor = requireAdmin(getActor(c));
  const body = parse(UpdateSettingsRequestSchema, await readJson(c));
  return c.json(await circulation.updateSettings(actor, body.settings, body.version));
});

// The library's name and logo (administrators). Read by the website from a public file.
app.put('/branding', async (c) => {
  const actor = requireAdmin(getActor(c));
  const { libraryName } = parse(UpdateBrandingRequestSchema, await readJson(c));
  return c.json(await branding.updateLibraryName(actor, libraryName));
});

app.put('/branding/logo', async (c) => {
  const actor = requireAdmin(getActor(c));
  const { image } = parse(LogoUploadRequestSchema, await readJson(c));
  return c.json(await branding.uploadLogo(actor, Buffer.from(image, 'base64')));
});

app.delete('/branding/logo', async (c) => {
  const actor = requireAdmin(getActor(c));
  return c.json(await branding.removeLogo(actor));
});

// Everything the school owns, page by page (administrators; see export/service.ts).
app.get('/export', async (c) => {
  const actor = requireAdmin(getActor(c));
  return c.json(await exportPage(actor, c.req.query('cursor')));
});

export const handler = toLambdaHandler(app);
