import { BRANDING_PATH, type Branding, type PublicModules } from '@klasbak/shared';
import { useQuery } from '@tanstack/react-query';

/**
 * Runtime settings: /config.json is written at deploy time (scripts/deploy-web.sh), so the
 * same build runs in every environment; the library's own name and logo come from the
 * branding file an administrator maintains in the app (Instellingen → Bibliotheek).
 */
export type AppConfig = {
  libraryName: string;
  /** Path of the library's logo, if one was uploaded. */
  logoKey?: string;
  /** Modules with a public page that the school switched on (from the branding file). */
  modules: PublicModules;
  region?: string;
  userPoolId?: string;
  userPoolClientId?: string;
  /** The school's instellingsnummer, the start of the codes the app makes (decision 038). */
  institutionNumber?: string;
  /** Only true on the local dev server: pick a role instead of signing in with Cognito. */
  devAuth?: boolean;
  /** False until the configuration has been fetched (or failed). */
  loaded: boolean;
};

export const configKey = ['config'];

const fallback: AppConfig = { libraryName: 'Bibliotheek', modules: {}, loaded: false };

async function readJson<T>(path: string): Promise<Partial<T>> {
  try {
    // Always ask the server (a 304 if unchanged): the local dev server sends no Cache-Control,
    // and browsers would otherwise show the old name right after saving.
    const response = await fetch(path, { cache: 'no-cache' });
    return response.ok ? ((await response.json()) as Partial<T>) : {};
  } catch {
    // Offline or not set up yet: defaults (public catalogue, no sign-in).
    return {};
  }
}

export function useConfig(): AppConfig {
  const { data } = useQuery({
    queryKey: configKey,
    queryFn: async (): Promise<AppConfig> => {
      const [config, branding] = await Promise.all([
        readJson<AppConfig>('/config.json'),
        readJson<Branding>(`/${BRANDING_PATH}`),
      ]);
      return {
        ...fallback,
        ...config,
        libraryName: branding.libraryName ?? fallback.libraryName,
        logoKey: branding.logoKey,
        modules: branding.modules ?? {},
        loaded: true,
      };
    },
    staleTime: Infinity,
  });
  return data ?? fallback;
}
