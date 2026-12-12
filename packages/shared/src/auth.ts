import { z } from 'zod';

/*
 * Who may do what (decision 045): an administrator may do everything; anyone else has a level per
 * module. A new module is one line in MODULE_LEVELS, one in AccessSchema and its groups in
 * infra/template.yaml.
 */

/** The levels of each module, from least to most: a level includes the ones before it. */
export const MODULE_LEVELS = {
  /** The library, with its readers. */
  library: ['view', 'manage'],
  equipment: ['view', 'manage'],
  /** `upload` is for the photographer, often a hired one: never sees a download code. */
  photos: ['upload', 'manage'],
  lostFound: ['view', 'manage'],
  /** Safety and prevention: evacuation, for now. */
  safety: ['view', 'manage'],
} as const;

export type Module = keyof typeof MODULE_LEVELS;
export type Level<M extends Module = Module> = (typeof MODULE_LEVELS)[M][number];
export const MODULES = Object.keys(MODULE_LEVELS) as Module[];

export type Access = { admin: boolean; modules: { [M in Module]?: Level<M> } };

export const ADMIN_ACCESS: Access = { admin: true, modules: {} };

const ModuleAccessSchema = z
  .object({
    library: z.enum(MODULE_LEVELS.library).optional(),
    equipment: z.enum(MODULE_LEVELS.equipment).optional(),
    photos: z.enum(MODULE_LEVELS.photos).optional(),
    lostFound: z.enum(MODULE_LEVELS.lostFound).optional(),
    safety: z.enum(MODULE_LEVELS.safety).optional(),
  } satisfies Record<Module, z.ZodType>)
  .strict();

/** Access to nothing is refused: that is what deactivating an account is for. */
export const AccessSchema = z
  .object({ admin: z.boolean(), modules: ModuleAccessSchema })
  .strict()
  .refine((access) => isStaff(access), 'Choose at least one module')
  .transform((access): Access => (access.admin ? ADMIN_ACCESS : access));

export function can<M extends Module>(access: Access, module: M, level: Level<M>): boolean {
  if (access.admin) return true;
  const levels: readonly string[] = MODULE_LEVELS[module];
  const granted = access.modules[module];
  return granted !== undefined && levels.indexOf(granted) >= levels.indexOf(level);
}

/** Anyone with a management screen: they see pupils' data, so they need two-step verification. */
export function isStaff(access: Access): boolean {
  return access.admin || MODULES.some((module) => access.modules[module] !== undefined);
}

/*
 * In Cognito, access is a set of groups: `admin`, or one `<module>:<level>` per module. They
 * travel in the signed token, so the API needs no lookup.
 */

export const ADMIN_GROUP = 'admin';

/**
 * The roles from before decision 045. Accounts that still have one keep the access it gave; the
 * first change to their access in the app replaces it.
 */
export const LEGACY_GROUPS: Record<string, readonly string[]> = {
  librarian: ['library:manage', 'equipment:manage', 'lostFound:manage'],
  equipment: ['equipment:manage'],
  photographer: ['photos:upload'],
  lostfound: ['lostFound:manage'],
};

/** Every group that gives access, old ones included. */
export const ACCESS_GROUPS: readonly string[] = [
  ADMIN_GROUP,
  ...MODULES.flatMap((module) => MODULE_LEVELS[module].map((level) => `${module}:${level}`)),
  ...Object.keys(LEGACY_GROUPS),
];

export function groupsFromAccess(access: Access): string[] {
  if (access.admin) return [ADMIN_GROUP];
  return MODULES.flatMap((module) => {
    const level = access.modules[module];
    return level ? [`${module}:${level}`] : [];
  });
}

/** Unknown groups give nothing; with two levels of one module, the highest counts. */
export function accessFromGroups(groups: readonly unknown[]): Access {
  if (groups.includes(ADMIN_GROUP)) return ADMIN_ACCESS;
  const known = groups.filter((group) => typeof group === 'string');
  const granted = new Set(
    known.flatMap((group) => (Object.hasOwn(LEGACY_GROUPS, group) ? LEGACY_GROUPS[group] : group)),
  );
  const highest = <M extends Module>(module: M): Level<M> | undefined =>
    ([...MODULE_LEVELS[module]] as Level<M>[])
      .reverse()
      .find((level) => granted.has(`${module}:${level}`));
  return {
    admin: false,
    modules: Object.fromEntries(
      MODULES.flatMap((module) => {
        const level = highest(module);
        return level ? [[module, level]] : [];
      }),
    ),
  };
}
