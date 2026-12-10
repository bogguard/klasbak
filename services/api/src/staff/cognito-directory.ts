import {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminDisableUserCommand,
  AdminEnableUserCommand,
  AdminGetUserCommand,
  AdminListGroupsForUserCommand,
  AdminRemoveUserFromGroupCommand,
  AdminSetUserMFAPreferenceCommand,
  AdminSetUserPasswordCommand,
  AdminUserGlobalSignOutCommand,
  CognitoIdentityProviderClient,
  ListUsersInGroupCommand,
  UserNotFoundException,
  UsernameExistsException,
  type AttributeType,
  type UserType,
} from '@aws-sdk/client-cognito-identity-provider';
import {
  ACCESS_GROUPS,
  accessFromGroups,
  groupsFromAccess,
  isStaff,
  type Access,
  type StaffMember,
} from '@klasbak/shared';
import { ConflictError } from '../lib/errors';
import { tracer } from '../lib/observability';
import type { StaffDirectory } from './directory';

let client: CognitoIdentityProviderClient | undefined;
const cognito = () => (client ??= tracer.captureAWSv3Client(new CognitoIdentityProviderClient({})));
const pool = () => process.env.USER_POOL_ID;

const attribute = (attributes: AttributeType[] | undefined, name: string) =>
  attributes?.find((a) => a.Name === name)?.Value;

async function mfaEnabled(username: string): Promise<boolean> {
  const user = await cognito().send(
    new AdminGetUserCommand({ UserPoolId: pool(), Username: username }),
  );
  return Boolean(user.UserMFASettingList?.includes('SOFTWARE_TOKEN_MFA'));
}

function toMember(user: UserType, access: Access, mfa: boolean): StaffMember {
  return {
    username: user.Username ?? '',
    name: attribute(user.Attributes, 'name'),
    email: attribute(user.Attributes, 'email'),
    access,
    status: user.UserStatus === 'FORCE_CHANGE_PASSWORD' ? 'invited' : 'active',
    enabled: user.Enabled ?? true,
    mfaEnabled: mfa,
    createdAt: user.UserCreateDate?.toISOString(),
  };
}

async function usersInGroup(group: string): Promise<UserType[]> {
  const users: UserType[] = [];
  let next: string | undefined;
  do {
    const page = await cognito().send(
      new ListUsersInGroupCommand({ UserPoolId: pool(), GroupName: group, NextToken: next }),
    );
    users.push(...(page.Users ?? []));
    next = page.NextToken;
  } while (next);
  return users;
}

async function groupsOf(username: string): Promise<string[]> {
  // At most one group per module (and a few old ones), so always a single page.
  const { Groups } = await cognito().send(
    new AdminListGroupsForUserCommand({ UserPoolId: pool(), Username: username }),
  );
  return (Groups ?? []).flatMap((group) => group.GroupName ?? []);
}

async function addToGroups(username: string, groups: string[]): Promise<void> {
  for (const group of groups) {
    await cognito().send(
      new AdminAddUserToGroupCommand({ UserPoolId: pool(), Username: username, GroupName: group }),
    );
  }
}

export const cognitoDirectory: StaffDirectory = {
  async list() {
    const byUsername = new Map<string, { user: UserType; groups: string[] }>();
    // One call per group, one after the other: Cognito limits how fast these may come.
    for (const group of ACCESS_GROUPS) {
      for (const user of await usersInGroup(group)) {
        const known = byUsername.get(user.Username ?? '');
        if (known) known.groups.push(group);
        else byUsername.set(user.Username ?? '', { user, groups: [group] });
      }
    }
    // A handful of staff: one extra call each for their two-step status is fine.
    return Promise.all(
      [...byUsername.values()].map(async ({ user, groups }) =>
        toMember(user, accessFromGroups(groups), await mfaEnabled(user.Username ?? '')),
      ),
    );
  },

  async get(username) {
    try {
      const [user, groups] = await Promise.all([
        cognito().send(new AdminGetUserCommand({ UserPoolId: pool(), Username: username })),
        groupsOf(username),
      ]);
      const access = accessFromGroups(groups);
      if (!isStaff(access)) return undefined;
      return toMember(
        {
          Username: user.Username,
          Attributes: user.UserAttributes,
          UserStatus: user.UserStatus,
          Enabled: user.Enabled,
          UserCreateDate: user.UserCreateDate,
        },
        access,
        Boolean(user.UserMFASettingList?.includes('SOFTWARE_TOKEN_MFA')),
      );
    } catch (error) {
      if (error instanceof UserNotFoundException) return undefined;
      throw error;
    }
  },

  async create(input, temporaryPassword) {
    try {
      const { User } = await cognito().send(
        new AdminCreateUserCommand({
          UserPoolId: pool(),
          Username: input.username,
          TemporaryPassword: temporaryPassword,
          // The admin passes the password on; nothing is emailed.
          MessageAction: 'SUPPRESS',
          UserAttributes: [
            { Name: 'name', Value: input.name },
            ...(input.email
              ? [
                  { Name: 'email', Value: input.email },
                  { Name: 'email_verified', Value: 'true' },
                ]
              : []),
          ],
        }),
      );
      try {
        await addToGroups(input.username, groupsFromAccess(input.access));
      } catch (error) {
        // Nobody saw the password yet: undo it, so trying again works.
        await cognito().send(
          new AdminDeleteUserCommand({ UserPoolId: pool(), Username: input.username }),
        );
        throw error;
      }
      return toMember(User ?? { Username: input.username }, input.access, false);
    } catch (error) {
      if (error instanceof UsernameExistsException) {
        throw new ConflictError('USERNAME_TAKEN', 'This username is already in use');
      }
      throw error;
    }
  },

  async setAccess(username, access) {
    const wanted = groupsFromAccess(access);
    const current = await groupsOf(username);
    // Add first, then remove: the person never ends up without any access halfway.
    await addToGroups(
      username,
      wanted.filter((group) => !current.includes(group)),
    );
    const obsolete = current.filter((g) => ACCESS_GROUPS.includes(g) && !wanted.includes(g));
    for (const group of obsolete) {
      await cognito().send(
        new AdminRemoveUserFromGroupCommand({
          UserPoolId: pool(),
          Username: username,
          GroupName: group,
        }),
      );
    }
  },

  async setEnabled(username, enabled) {
    if (enabled) {
      await cognito().send(new AdminEnableUserCommand({ UserPoolId: pool(), Username: username }));
      return;
    }
    await cognito().send(new AdminDisableUserCommand({ UserPoolId: pool(), Username: username }));
    // Also end sessions that are already open.
    await cognito().send(
      new AdminUserGlobalSignOutCommand({ UserPoolId: pool(), Username: username }),
    );
  },

  async setTemporaryPassword(username, password) {
    await cognito().send(
      new AdminSetUserPasswordCommand({
        UserPoolId: pool(),
        Username: username,
        Password: password,
        Permanent: false,
      }),
    );
  },

  async resetMfa(username) {
    await cognito().send(
      new AdminSetUserMFAPreferenceCommand({
        UserPoolId: pool(),
        Username: username,
        SoftwareTokenMfaSettings: { Enabled: false, PreferredMfa: false },
      }),
    );
  },
};
