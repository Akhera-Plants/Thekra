/** Account safety: the reason shown for a refused request, and the session after the password changes. */

jest.mock('react-native', () => ({ AppState: {} }));
jest.mock('expo-router', () => ({ useFocusEffect: jest.fn(), router: {} }));
jest.mock('@/lib/api/auth', () => ({ changePassword: jest.fn() }));
jest.mock('@/lib/api-client', () => ({ setAccessToken: jest.fn(), saveRefreshToken: jest.fn(), clearRefreshToken: jest.fn(), loadRefreshToken: jest.fn() }));

import ar from '@/lib/i18n/ar.json';
import en from '@/lib/i18n/en.json';
import { saveRefreshToken, setAccessToken } from '@/lib/api-client';
import { changePassword } from '@/lib/api/auth';
import { accountFailureKey, looksLikeEmail } from '@/lib/auth/account-security';
import { useAuthStore } from '@/lib/stores/auth-store';
import { ApiError } from '@/lib/types/api';

const failure = (code: string, status: number) => new ApiError({ code, status, message: '' });
const read = (messages: unknown, key: string) => key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], messages);

describe('account security', () => {
  it.each([
    ['INVALID_CREDENTIALS', 401, 'account.error.wrongPassword'],
    ['EMAIL_UNCHANGED', 400, 'account.error.sameEmail'],
    ['EMAIL_DISABLED', 503, 'account.error.emailOff'],
    ['EMAIL_NOT_SENT', 503, 'account.error.notSent'],
    ['RATE_LIMIT_EXCEEDED', 429, 'account.error.rateLimited'],
    ['NETWORK_ERROR', 0, 'errors.network'],
    ['INTERNAL', 500, 'errors.unknown'],
  ])('says why %s was refused, in both languages', (code, status, key) => {
    expect(accountFailureKey(failure(code, status))).toBe(key);
    expect(typeof read(ar, key)).toBe('string');
    expect(typeof read(en, key)).toBe('string');
  });

  it('checks an address before it is sent', () => {
    expect(looksLikeEmail(' a@example.test ')).toBe(true);
    expect(looksLikeEmail('a@example')).toBe(false);
  });

  it('keeps this device signed in with the new tokens after the password changes', async () => {
    jest.mocked(changePassword).mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' });
    await useAuthStore.getState().changePassword('old', 'new');
    expect(setAccessToken).toHaveBeenCalledWith('access');
    expect(saveRefreshToken).toHaveBeenCalledWith('refresh');
  });

  it('shows the address the API has now', () => {
    useAuthStore.setState({ user: { id: 'u', email: 'old@example.test', role: 'USER', createdAt: '' } });
    useAuthStore.getState().setEmail('new@example.test');
    expect(useAuthStore.getState().user?.email).toBe('new@example.test');
  });
});
