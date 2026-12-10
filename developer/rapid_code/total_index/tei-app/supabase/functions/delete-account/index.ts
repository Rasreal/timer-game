import { adminClient, json, options, requireUser, stripeDelete } from '../_shared/billing.ts';

/**
 * Delete the signed-in member's account (App Store guideline 5.1.1(v): an app
 * that lets people create an account must let them delete it in the app).
 *
 * 1. Cancel any live Stripe subscription immediately, so nothing renews.
 *    Stripe keeps its own invoice records, as billing law requires.
 * 2. Remove the member's Premium waitlist entry (an email address).
 * 3. Delete the auth user. Profiles, sessions (with their notes), plans and
 *    the subscription projection all cascade from auth.users.
 *
 * The Stripe webhook that follows the cancellation finds no account and
 * acknowledges the event instead of retrying (see syncStripeSubscription).
 */
Deno.serve(async (req) => {
  const preflight = options(req);
  if (preflight) return preflight;
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  try {
    const user = await requireUser(req);
    const admin = adminClient();

    const { data: subscription, error: subscriptionError } = await admin
      .from('subscriptions')
      .select('stripe_subscription_id, status')
      .eq('user_id', user.id)
      .maybeSingle();
    if (subscriptionError) throw subscriptionError;

    const live = subscription &&
      ['active', 'trialing', 'past_due', 'unpaid', 'incomplete', 'paused'].includes(subscription.status);
    if (live) {
      try {
        await stripeDelete(`subscriptions/${subscription.stripe_subscription_id}`);
      } catch (error) {
        // Already cancelled in Stripe is fine; anything else stops the
        // deletion so the member is never left paying for a deleted account.
        const message = error instanceof Error ? error.message : '';
        if (!/No such subscription|canceled/i.test(message)) throw error;
      }
    }

    // The waitlist row may predate the account (joined while signed out), so
    // match the address too, case-insensitively and exactly.
    const { data: waitlist, error: waitlistError } = await admin
      .from('premium_waitlist')
      .select('id, email, user_id');
    if (waitlistError) throw waitlistError;
    const email = user.email?.toLowerCase();
    const mine = (waitlist ?? [])
      .filter((row) => row.user_id === user.id || (email && row.email.toLowerCase() === email))
      .map((row) => row.id);
    if (mine.length > 0) {
      const { error } = await admin.from('premium_waitlist').delete().in('id', mine);
      if (error) throw error;
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) throw deleteError;

    return json({ deleted: true });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Could not delete the account.' }, 400);
  }
});
