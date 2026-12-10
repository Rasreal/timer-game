const mockInvoke = jest.fn();
const mockSignOut = jest.fn(async () => ({ error: null }));

jest.mock('../src/lib/supabase', () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => mockInvoke(...args) },
    auth: { signOut: (...args: unknown[]) => (mockSignOut as jest.Mock)(...args) },
  },
}));

import { deleteMyAccount } from '../src/lib/account';

describe('deleteMyAccount', () => {
  it('calls delete-account, then signs this device out', async () => {
    mockInvoke.mockResolvedValueOnce({ data: { deleted: true }, error: null });
    await expect(deleteMyAccount()).resolves.toBeNull();
    expect(mockInvoke).toHaveBeenCalledWith('delete-account', { body: {} });
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it("returns the function's own error message and stays signed in", async () => {
    mockInvoke.mockResolvedValueOnce({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: { json: async () => ({ error: 'Stripe is not configured.' }) },
      },
    });
    await expect(deleteMyAccount()).resolves.toBe('Stripe is not configured.');
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('falls back to the transport error', async () => {
    mockInvoke.mockResolvedValueOnce({ data: null, error: { message: 'Network down' } });
    await expect(deleteMyAccount()).resolves.toBe('Network down');
  });

  it('treats a reply without deleted:true as a failure', async () => {
    mockInvoke.mockResolvedValueOnce({ data: {}, error: null });
    await expect(deleteMyAccount()).resolves.toBe('The account could not be deleted.');
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});
