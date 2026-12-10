import {
  accessFromGroups,
  can,
  isStaff,
  type Access,
  type Level,
  type Module,
} from '@klasbak/shared';
import { ForbiddenError, UnauthorizedError } from './errors';

/** `username` is what Cognito's admin APIs need; `userId` (sub) never changes. */
export type Actor = { userId: string; username?: string; access: Access };

/**
 * Builds the actor from JWT claims that the API Gateway authorizer already verified.
 * HTTP APIs flatten array claims into a string like "[admin librarian]", so both forms are accepted.
 */
export function actorFromClaims(claims: Record<string, unknown> | undefined): Actor | undefined {
  const userId = claims?.sub;
  if (typeof userId !== 'string') return undefined;
  const username = claims?.username ?? claims?.['cognito:username'];
  return {
    userId,
    username: typeof username === 'string' ? username : undefined,
    access: accessFromGroups(parseGroups(claims?.['cognito:groups'])),
  };
}

/**
 * As a rule, reading needs a module's lowest level and changing something `manage`. Exceptions are
 * explained at the route.
 */
export function requireAccess<M extends Module>(
  actor: Actor | undefined,
  module: M,
  level: Level<M>,
): Actor {
  return allowIf(actor, (access) => can(access, module, level));
}

/** For what every management screen needs, like which modules are on. */
export function requireStaff(actor: Actor | undefined): Actor {
  return allowIf(actor, isStaff);
}

/**
 * Tasks with wide impact: settings (loan rules, retention, modules), bulk imports, deleting a
 * reader with their history, the full export and staff accounts. No module level includes them.
 */
export function requireAdmin(actor: Actor | undefined): Actor {
  return allowIf(actor, (access) => access.admin);
}

function allowIf(actor: Actor | undefined, allowed: (access: Access) => boolean): Actor {
  if (!actor) throw new UnauthorizedError();
  if (!allowed(actor.access)) throw new ForbiddenError();
  return actor;
}

function parseGroups(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  return typeof raw === 'string' ? raw.replace(/^\[|\]$/g, '').split(/[\s,]+/) : [];
}
