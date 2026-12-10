import {
  accessFromGroups,
  can,
  groupsFromAccess,
  isStaff,
  type Access,
  type Level,
  type Module,
} from '@klasbak/shared';
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { apiRequest } from './api';
import { useConfig, type AppConfig } from './config';
import type * as AmplifyAuth from 'aws-amplify/auth';

/*
 * Sign-in for the web app. Two modes, chosen by /config.json:
 *  - cognito: our own sign-in screen talking to Cognito via Amplify (decision 006).
 *    Amplify is loaded on demand so the public catalogue doesn't download it.
 *  - dev: only on the local server; pick an access, sent as "Authorization: Dev <groups>".
 */

export type Session = {
  username: string;
  access: Access;
  /** Whether an authenticator app is linked; staff must have one (the API enforces it). */
  mfaEnabled: boolean;
};

/** What Cognito wants next during sign-in. */
export type SignInStep = 'done' | 'newPassword' | 'totp' | 'unsupported';

type AuthContextValue = {
  mode: 'dev' | 'cognito';
  /** undefined while we're still checking for an existing session. */
  session: Session | null | undefined;
  signIn: (username: string, password: string) => Promise<SignInStep>;
  confirmSignIn: (response: string) => Promise<SignInStep>;
  signInAsDev: (access: Access) => void;
  signOut: () => Promise<void>;
  /** Starts linking an authenticator app: returns what to put in a QR code. */
  startTotpSetup: () => Promise<{ uri: string; secret: string }>;
  /** Confirms the link with a code from the app and turns two-step verification on. */
  finishTotpSetup: (code: string) => Promise<void>;
  /** Value for the Authorization header, refreshed tokens included. */
  authorization: () => Promise<string | undefined>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const DEV_STORAGE_KEY = 'dev-access';

let amplify: Promise<typeof AmplifyAuth> | undefined;
function loadAmplify(config: AppConfig): Promise<typeof AmplifyAuth> {
  amplify ??= (async () => {
    const [{ Amplify }, auth] = await Promise.all([
      import('aws-amplify'),
      import('aws-amplify/auth'),
    ]);
    Amplify.configure({
      Auth: {
        Cognito: {
          userPoolId: config.userPoolId ?? '',
          userPoolClientId: config.userPoolClientId ?? '',
        },
      },
    });
    return auth;
  })();
  return amplify;
}

function toStep(signInStep: string, isSignedIn: boolean): SignInStep {
  if (isSignedIn || signInStep === 'DONE') return 'done';
  if (signInStep === 'CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED') return 'newPassword';
  if (signInStep === 'CONFIRM_SIGN_IN_WITH_TOTP_CODE') return 'totp';
  return 'unsupported';
}

async function readCognitoSession(auth: typeof AmplifyAuth): Promise<Session | null> {
  try {
    const { tokens } = await auth.fetchAuthSession();
    const payload = tokens?.accessToken.payload;
    if (!payload) return null;
    const groups = Array.isArray(payload['cognito:groups']) ? payload['cognito:groups'] : [];
    const mfa = await auth.fetchMFAPreference();
    return {
      username: String(payload.username ?? ''),
      access: accessFromGroups(groups),
      mfaEnabled: Boolean(mfa.enabled?.includes('TOTP')),
    };
  } catch {
    return null;
  }
}

// Local development has no Cognito, so two-step verification counts as done.
// `groups` is comma-separated, as the local server reads it: "library:manage,photos:upload".
function devSessionFor(groups: string): Session {
  return {
    username: `dev-${groups}`,
    access: accessFromGroups(groups.split(',')),
    mfaEnabled: true,
  };
}

function readDevSession(): Session | null {
  try {
    const groups = sessionStorage.getItem(DEV_STORAGE_KEY);
    return groups ? devSessionFor(groups) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const config = useConfig();
  const mode = config.devAuth ? 'dev' : 'cognito';
  const [devSession, setDevSession] = useState(readDevSession);
  const [cognitoSession, setCognitoSession] = useState<Session | null>();
  const hasCognito = Boolean(config.userPoolId);

  // Restore an existing Cognito session (Amplify keeps tokens between visits).
  useEffect(() => {
    if (config.loaded && mode === 'cognito' && hasCognito) {
      void loadAmplify(config).then(readCognitoSession).then(setCognitoSession);
    }
  }, [config, mode, hasCognito]);

  const session: Session | null | undefined = !config.loaded
    ? undefined
    : mode === 'dev'
      ? devSession
      : hasCognito
        ? cognitoSession
        : null;
  const setSession = mode === 'dev' ? setDevSession : setCognitoSession;

  // What one person loaded is never shown to the next on a shared computer: answers differ per
  // access, and saving a reader without the details a colleague may not see would erase them.
  const queryClient = useQueryClient();
  const lastUser = useRef<string>(undefined);
  const user = session?.username;
  useEffect(() => {
    if (lastUser.current && lastUser.current !== user) queryClient.clear();
    lastUser.current = user;
  }, [queryClient, user]);

  const signIn = useCallback(
    async (username: string, password: string) => {
      const auth = await loadAmplify(config);
      const result = await auth.signIn({ username, password });
      const step = toStep(result.nextStep.signInStep, result.isSignedIn);
      if (step === 'done') setCognitoSession(await readCognitoSession(auth));
      return step;
    },
    [config],
  );

  const confirmSignIn = useCallback(
    async (response: string) => {
      const auth = await loadAmplify(config);
      const result = await auth.confirmSignIn({ challengeResponse: response });
      const step = toStep(result.nextStep.signInStep, result.isSignedIn);
      if (step === 'done') setCognitoSession(await readCognitoSession(auth));
      return step;
    },
    [config],
  );

  const signInAsDev = useCallback((access: Access) => {
    const groups = groupsFromAccess(access).join(',');
    try {
      sessionStorage.setItem(DEV_STORAGE_KEY, groups);
    } catch {
      // Without storage the dev session lasts until reload; fine for local use.
    }
    setDevSession(devSessionFor(groups));
  }, []);

  const signOut = useCallback(async () => {
    if (mode === 'dev') {
      try {
        sessionStorage.removeItem(DEV_STORAGE_KEY);
      } catch {
        // ignore
      }
    } else {
      await (await loadAmplify(config)).signOut();
    }
    setSession(null);
  }, [config, mode, setSession]);

  const startTotpSetup = useCallback(async () => {
    const details = await (await loadAmplify(config)).setUpTOTP();
    const account = cognitoSession?.username ?? '';
    return {
      uri: details.getSetupUri(config.libraryName, account).toString(),
      secret: details.sharedSecret,
    };
  }, [config, cognitoSession]);

  const finishTotpSetup = useCallback(
    async (code: string) => {
      const auth = await loadAmplify(config);
      await auth.verifyTOTPSetup({ code });
      await auth.updateMFAPreference({ totp: 'PREFERRED' });
      setCognitoSession(await readCognitoSession(auth));
    },
    [config],
  );

  const authorization = useCallback(async () => {
    if (mode === 'dev') {
      const access = readDevSession()?.access;
      return access && `Dev ${groupsFromAccess(access).join(',')}`;
    }
    const { tokens } = await (await loadAmplify(config)).fetchAuthSession();
    return tokens?.accessToken ? `Bearer ${tokens.accessToken.toString()}` : undefined;
  }, [config, mode]);

  const value = useMemo(
    () => ({
      mode,
      session,
      signIn,
      confirmSignIn,
      signInAsDev,
      signOut,
      startTotpSetup,
      finishTotpSetup,
      authorization,
    }),
    [
      mode,
      session,
      signIn,
      confirmSignIn,
      signInAsDev,
      signOut,
      startTotpSetup,
      finishTotpSetup,
      authorization,
    ],
  ) satisfies AuthContextValue;

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

export function useIsStaff(): boolean {
  const { session } = useAuth();
  return Boolean(session && isStaff(session.access));
}

/** What to show: the API checks the same on every request. */
export function useCan<M extends Module>(module: M, level: Level<M>): boolean {
  const { session } = useAuth();
  return Boolean(session && can(session.access, module, level));
}

export function useIsAdmin(): boolean {
  const { session } = useAuth();
  return Boolean(session?.access.admin);
}

/** API calls on behalf of the signed-in user. */
export function useAuthorizedApi() {
  const { authorization } = useAuth();
  return useCallback(
    async <T,>(
      path: string,
      options: { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown } = {},
    ) => apiRequest<T>(path, { ...options, authorization: await authorization() }),
    [authorization],
  );
}
