export class AuthInputError extends Error {}

type Result = Promise<{ error: Error | null }>;
export type AuthClient = {
  auth: {
    signInWithOtp(a: { email: string; options: { emailRedirectTo: string } }): Result;
    signInWithOAuth(a: { provider: "google"; options: { redirectTo: string } }): Result;
  };
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function signInWithEmail(client: AuthClient, email: string, redirectTo: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  if (!EMAIL.test(clean)) throw new AuthInputError("invalid_email");
  const { error } = await client.auth.signInWithOtp({ email: clean, options: { emailRedirectTo: redirectTo } });
  if (error) throw error;
}

export async function signInWithGoogle(client: AuthClient, redirectTo: string): Promise<void> {
  const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
  if (error) throw error;
}
