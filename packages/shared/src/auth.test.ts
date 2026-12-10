import { describe, expect, it } from 'vitest';
import {
  ACCESS_GROUPS,
  accessFromGroups,
  AccessSchema,
  can,
  groupsFromAccess,
  isStaff,
  type Access,
} from './auth';

const access = (modules: Access['modules']): Access => ({ admin: false, modules });

describe('access per module', () => {
  it('lets a level do what the lower ones do, in that module only', () => {
    const ict = access({ equipment: 'manage', library: 'view' });
    expect(can(ict, 'equipment', 'view')).toBe(true);
    expect(can(ict, 'equipment', 'manage')).toBe(true);
    expect(can(ict, 'library', 'view')).toBe(true);
    expect(can(ict, 'library', 'manage')).toBe(false);
    expect(can(ict, 'photos', 'upload')).toBe(false);
  });

  it('lets administrators do everything', () => {
    expect(can({ admin: true, modules: {} }, 'photos', 'manage')).toBe(true);
  });

  it('goes to Cognito groups and back unchanged', () => {
    const several = access({ library: 'view', photos: 'upload', lostFound: 'manage' });
    const groups = groupsFromAccess(several);
    expect(groups).toEqual(['library:view', 'photos:upload', 'lostFound:manage']);
    expect(accessFromGroups(groups)).toEqual(several);
    for (const group of groups) expect(ACCESS_GROUPS).toContain(group);
  });

  it('keeps what the old roles gave', () => {
    expect(accessFromGroups(['librarian'])).toEqual(
      access({ library: 'manage', equipment: 'manage', lostFound: 'manage' }),
    );
    expect(accessFromGroups(['equipment'])).toEqual(access({ equipment: 'manage' }));
    expect(accessFromGroups(['photographer'])).toEqual(access({ photos: 'upload' }));
    expect(accessFromGroups(['lostfound'])).toEqual(access({ lostFound: 'manage' }));
  });

  it('gives nothing for unknown groups, and the highest of two levels', () => {
    const none = accessFromGroups(['teacher', 'library:everything', 'constructor', 3]);
    expect(isStaff(none)).toBe(false);
    expect(accessFromGroups(['library:manage', 'library:view'])).toEqual(
      access({ library: 'manage' }),
    );
  });

  it('refuses access to nothing and levels a module does not have', () => {
    expect(AccessSchema.safeParse(access({})).success).toBe(false);
    expect(AccessSchema.safeParse({ admin: false, modules: { library: 'upload' } }).success).toBe(
      false,
    );
    expect(AccessSchema.parse({ admin: true, modules: { library: 'view' } })).toEqual({
      admin: true,
      modules: {},
    });
  });
});
