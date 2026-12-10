import { describe, expect, it } from 'vitest';
import { accessFromGroups, ADMIN_ACCESS } from '@klasbak/shared';
import { actorFromClaims, requireAccess, requireAdmin, requireStaff } from './auth';

describe('actorFromClaims', () => {
  it('parses the flattened group string HTTP APIs send', () => {
    expect(
      actorFromClaims({ sub: 'u1', 'cognito:groups': '[library:manage photos:upload teacher]' }),
    ).toEqual({
      userId: 'u1',
      access: { admin: false, modules: { library: 'manage', photos: 'upload' } },
    });
  });

  it('ignores unknown groups and handles missing groups', () => {
    const none = { admin: false, modules: {} };
    expect(actorFromClaims({ sub: 'u1', 'cognito:groups': ['hacker'] })?.access).toEqual(none);
    expect(actorFromClaims({ sub: 'u1' })?.access).toEqual(none);
  });

  it('returns undefined without a subject', () => {
    expect(actorFromClaims(undefined)).toBeUndefined();
  });
});

describe('checking access', () => {
  const viewer = { userId: 'u', access: accessFromGroups(['library:view']) };

  it('tells who must sign in from who may not do this', () => {
    expect(() => requireAccess(undefined, 'library', 'view')).toThrow('Sign in');
    expect(() => requireAccess(viewer, 'library', 'manage')).toThrow('not allowed');
    expect(() => requireAdmin(viewer)).toThrow('not allowed');
  });

  it('returns who is allowed', () => {
    const admin = { userId: 'a', access: ADMIN_ACCESS };
    expect(requireAccess(viewer, 'library', 'view')).toBe(viewer);
    expect(requireStaff(viewer)).toBe(viewer);
    expect(requireAdmin(admin)).toBe(admin);
  });
});
