import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi, type OtpChallenge, type ProfileInput, type User } from "./api";
import { LogoutDialog } from "./components/LogoutDialog";
import { navigate } from "./router";

export type AuthMode = "signup" | "signin";

interface AuthContextValue {
  user: User | null;
  /** True until we know whether a session cookie is valid. */
  loading: boolean;
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
  /** Switch the account section to a mode and move the reader there. */
  openAccount: (mode: AuthMode) => void;
  /** Step 1: checks the details and emails a code. Resolves with what the code step needs. */
  signUp: (email: string, password: string) => Promise<OtpChallenge>;
  signIn: (email: string, password: string) => Promise<OtpChallenge>;
  /** Step 2: the emailed code signs the user in. */
  verifyOtp: (challenge: OtpChallenge, code: string) => Promise<void>;
  resendOtp: (challenge: OtpChallenge) => Promise<OtpChallenge>;
  signOut: () => Promise<void>;
  /** Ask the user to confirm, then log out. Use this for Log out buttons. */
  requestSignOut: () => void;
  /** Save personal details (an empty string clears one). Rejects with ApiError on a bad value. */
  updateProfile: (profile: ProfileInput) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<AuthMode>("signup");
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  useEffect(() => {
    authApi
      .me()
      .then(({ user }) => setUser(user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const openAccount = useCallback((next: AuthMode) => {
    setMode(next);
    const section = document.getElementById("account");
    section?.scrollIntoView({ block: "start" });
    // Wait a frame so the form for the new mode is rendered before focusing it.
    requestAnimationFrame(() => document.getElementById("account-email")?.focus({ preventScroll: true }));
  }, []);

  const signOut = useCallback(async () => {
    await authApi.signOut();
    setUser(null);
    setMode("signin");
    navigate("/");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      mode,
      setMode,
      openAccount,
      signUp: async (email, password) => (await authApi.signUp(email, password)).otp,
      signIn: async (email, password) => (await authApi.signIn(email, password)).otp,
      verifyOtp: async ({ email, purpose }, code) => {
        setUser((await authApi.verifyOtp(email, purpose, code)).user);
        navigate("/dashboard");
      },
      resendOtp: async ({ email, purpose }) => (await authApi.resendOtp(email, purpose)).otp,
      signOut,
      requestSignOut: () => setConfirmingLogout(true),
      updateProfile: async (profile) => {
        setUser((await authApi.updateProfile(profile)).user);
      },
    }),
    [user, loading, mode, openAccount, signOut]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <LogoutDialog
        open={confirmingLogout}
        email={user?.email}
        onCancel={() => setConfirmingLogout(false)}
        onConfirm={async () => {
          await signOut();
          setConfirmingLogout(false);
        }}
      />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
