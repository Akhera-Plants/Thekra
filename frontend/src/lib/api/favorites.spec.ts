import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/types/api';

const client = vi.hoisted(() => ({ apiGet: vi.fn(), apiPost: vi.fn(), apiDelete: vi.fn() }));
vi.mock('@/lib/api-client', () => client);

const { addFavorite, removeFavorite } = await import('./favorites');

beforeEach(() => {
  client.apiPost.mockReset();
  client.apiDelete.mockReset();
});

describe('saving a text (و7)', () => {
  it('reads «already saved» as saved, not as an error', async () => {
    client.apiPost.mockRejectedValue(new ApiError({ code: 'ALREADY_FAVORITED', message: 'dup', status: 409 }));
    await expect(addFavorite('q1')).resolves.toBeUndefined();
  });

  it('still fails on any other error', async () => {
    client.apiPost.mockRejectedValue(new ApiError({ code: 'INTERNAL', message: 'down', status: 500 }));
    await expect(addFavorite('q1')).rejects.toBeInstanceOf(ApiError);
  });

  it('reads «not saved» as removed', async () => {
    client.apiDelete.mockRejectedValue(new ApiError({ code: 'RESOURCE_NOT_FOUND', message: 'gone', status: 404 }));
    await expect(removeFavorite('q1')).resolves.toBeUndefined();
  });
});
