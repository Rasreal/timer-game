import { supabase } from './supabase';

/**
 * Permanently delete the signed-in account (App Store guideline 5.1.1(v)).
 *
 * The `delete-account` Edge Function cancels any subscription, removes the
 * account and everything saved with it, then this signs the device out so
 * AuthGate returns to the launch screen. Resolves to an error message, or
 * null once the account is gone.
 */
export async function deleteMyAccount(): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke<{ deleted?: boolean; error?: string }>(
    'delete-account',
    { body: {} },
  );

  if (error) {
    // A non-2xx reply carries the function's own message in its body.
    const context = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context;
    try {
      const body = await context?.json?.();
      if (body?.error) return body.error;
    } catch {
      // Fall through to the generic message.
    }
    return error.message;
  }
  if (!data?.deleted) return data?.error ?? 'The account could not be deleted.';

  // The account no longer exists on the server, so only clear this device.
  await supabase.auth.signOut({ scope: 'local' });
  return null;
}
