import {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminGetUserCommand,
  AdminListGroupsForUserCommand,
  AdminRemoveUserFromGroupCommand,
  CognitoIdentityProviderClient,
  ListUsersInGroupCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ADMIN_ACCESS, type Access } from '@klasbak/shared';
import type { LambdaEvent } from 'hono/aws-lambda';
import { mockClient } from 'aws-sdk-client-mock';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from './handler';
import { cognitoDirectory } from './cognito-directory';
import { temporaryPassword } from './service';

const ddb = mockClient(DynamoDBDocumentClient);
const cognito = mockClient(CognitoIdentityProviderClient);

function request(
  method: string,
  path: string,
  as: { username: string; group: string },
  body?: unknown,
) {
  const claims = {
    sub: `sub-${as.username}`,
    username: as.username,
    'cognito:groups': `[${as.group}]`,
  };
  return app.request(
    path,
    {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    {
      event: {
        requestContext: { requestId: 'r', authorizer: { jwt: { claims } } },
      } as unknown as LambdaEvent,
    },
  );
}

const admin = { username: 'dev-admin', group: 'admin' };
const LIBRARY = { admin: false, modules: { library: 'manage' } } as const;

beforeEach(() => {
  vi.stubEnv('STAFF_DIRECTORY', 'memory');
  ddb.reset();
  cognito.reset();
  ddb.on(PutCommand).resolves({});
});
afterEach(() => vi.unstubAllEnvs());

describe('staff accounts', () => {
  it('is for admins only', async () => {
    const res = await request('GET', '/api/staff', {
      username: 'dev-librarian',
      group: 'library:manage',
    });
    expect(res.status).toBe(403);
  });

  it('creates an account and shows its temporary password once', async () => {
    const res = await request('POST', '/api/staff', admin, {
      username: 'Juf.An',
      name: 'An Wouters',
      access: LIBRARY,
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      member: { username: string; status: string };
      credentials: { temporaryPassword: string };
    };
    expect(body.member).toMatchObject({ username: 'juf.an', status: 'invited' });
    expect(body.credentials.temporaryPassword).toMatch(/^[\w]{4}-[\w]{4}-[\w]{4}$/);
    expect(ddb.commandCalls(PutCommand)[0]?.args[0].input.Item).toMatchObject({
      action: 'staff.created',
    });

    const again = await request('POST', '/api/staff', admin, {
      username: 'juf.an',
      name: 'X',
      access: ADMIN_ACCESS,
    });
    expect(await again.json()).toMatchObject({ error: { code: 'USERNAME_TAKEN' } });
  });

  it('refuses an account without any access', async () => {
    const res = await request('POST', '/api/staff', admin, {
      username: 'niemand',
      name: 'Niemand',
      access: { admin: false, modules: {} },
    });
    expect(res.status).toBe(400);
  });

  it('never lets you change your own account', async () => {
    const res = await request('PATCH', '/api/staff/dev-admin', admin, { enabled: false });
    expect(await res.json()).toMatchObject({ error: { code: 'CANNOT_CHANGE_SELF' } });
  });

  it('always keeps at least one active admin', async () => {
    await request('POST', '/api/staff', admin, {
      username: 'meester.jo',
      name: 'Jo',
      access: ADMIN_ACCESS,
    });
    const jo = { username: 'meester.jo', group: 'admin' };

    // With two admins, one may limit the other to the library…
    expect((await request('PATCH', '/api/staff/dev-admin', jo, { access: LIBRARY })).status).toBe(
      200,
    );
    // …but then Jo is the last active admin and can't be deactivated.
    const res = await request('PATCH', '/api/staff/meester.jo', admin, { enabled: false });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: 'LAST_ADMIN' } });

    await request('PATCH', '/api/staff/dev-admin', jo, { access: ADMIN_ACCESS }); // restore for other tests
  });
});

describe('temporaryPassword', () => {
  it('avoids characters that look alike', () => {
    for (let i = 0; i < 50; i++) expect(temporaryPassword()).not.toMatch(/[0O1lI]/);
  });
});

describe('cognitoDirectory', () => {
  const groupsIn = (
    command: typeof AdminAddUserToGroupCommand | typeof AdminRemoveUserFromGroupCommand,
  ) =>
    cognito
      .commandCalls(command as typeof AdminAddUserToGroupCommand)
      .map((call) => call.args[0].input.GroupName);

  it('creates the user without emailing, then adds a group per module', async () => {
    cognito
      .on(AdminCreateUserCommand)
      .resolves({ User: { Username: 'juf.an', UserStatus: 'FORCE_CHANGE_PASSWORD' } });
    cognito.on(AdminAddUserToGroupCommand).resolves({});

    const access: Access = { admin: false, modules: { library: 'view', photos: 'upload' } };
    const member = await cognitoDirectory.create(
      { username: 'juf.an', name: 'An', email: 'an@example.org', access },
      'Abcd-Efgh-Jkmn',
    );

    expect(member).toMatchObject({ username: 'juf.an', status: 'invited', access });
    expect(cognito.commandCalls(AdminCreateUserCommand)[0]?.args[0].input).toMatchObject({
      MessageAction: 'SUPPRESS',
      TemporaryPassword: 'Abcd-Efgh-Jkmn',
    });
    expect(groupsIn(AdminAddUserToGroupCommand)).toEqual(['library:view', 'photos:upload']);
  });

  it('leaves no half account behind when a group fails', async () => {
    cognito.on(AdminCreateUserCommand).resolves({ User: { Username: 'juf.an' } });
    cognito.on(AdminAddUserToGroupCommand).resolvesOnce({}).rejects(new Error('throttled'));

    const access: Access = { admin: false, modules: { library: 'view', photos: 'upload' } };
    await expect(
      cognitoDirectory.create({ username: 'juf.an', name: 'An', access }, 'Abcd-Efgh-Jkmn'),
    ).rejects.toThrow('throttled');
    expect(cognito.commandCalls(AdminDeleteUserCommand)[0]?.args[0].input.Username).toBe('juf.an');
  });

  it('changes only the groups that differ, and replaces an old role', async () => {
    cognito
      .on(AdminListGroupsForUserCommand)
      .resolves({ Groups: [{ GroupName: 'librarian' }, { GroupName: 'photos:upload' }] });

    await cognitoDirectory.setAccess('juf.an', {
      admin: false,
      modules: { library: 'manage', photos: 'upload' },
    });

    expect(groupsIn(AdminAddUserToGroupCommand)).toEqual(['library:manage']);
    expect(groupsIn(AdminRemoveUserFromGroupCommand)).toEqual(['librarian']);
  });

  it('lists someone in several groups once, with all their access', async () => {
    cognito.on(ListUsersInGroupCommand).resolves({ Users: [] });
    for (const GroupName of ['equipment:view', 'lostfound'])
      cognito
        .on(ListUsersInGroupCommand, { GroupName })
        .resolves({ Users: [{ Username: 'onthaal', UserStatus: 'CONFIRMED' }] });
    cognito.on(AdminGetUserCommand).resolves({ Username: 'onthaal' });

    const members = await cognitoDirectory.list();

    expect(members).toHaveLength(1);
    expect(members[0]?.access.modules).toEqual({ equipment: 'view', lostFound: 'manage' });
  });
});
