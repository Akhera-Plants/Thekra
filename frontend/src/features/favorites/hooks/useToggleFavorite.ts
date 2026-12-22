/**
 * useToggleFavorite — optimistic add/remove with full rollback.
 *
 * When the user is NOT authenticated:
 *   - Does not call the API
 *   - Calls the provided `onRequireAuth` callback (to show a SignInPrompt)
 *
 * When authenticated:
 *   1. Optimistically flips `ids` in `favorites.quoteIds` cache
 *   2. On error, rolls back the snapshot and shows an error toast («already saved» is not an error: lib/api/favorites)
 *   3. On settle, invalidates `favorites.all` + `favorites.quoteIds`
 *   4. Shows a success toast
 */
'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { addFavorite, removeFavorite } from '@/lib/api/favorites';
import { queryKeys } from '@/lib/query-keys';
import { useRouter } from '@/i18n/navigation';
import { useSession } from '@/features/auth/hooks/useSession';
import { createSingleFlight } from '@/lib/utils';

interface UseToggleFavoriteOptions {
  /** Called instead of the API when the user is not authenticated. */
  onRequireAuth?: () => void;
}

export function useToggleFavorite(options?: UseToggleFavoriteOptions) {
  const { isAuthenticated } = useSession();
  const router = useRouter();
  const tAuth = useTranslations('auth');
  const tFav = useTranslations('favorites');
  const queryClient = useQueryClient();
  // One request per text at a time: a double click before the button is disabled sent «add» twice (و7).
  const [toggleOnce] = useState(createSingleFlight);

  const mutation = useMutation({
    mutationFn: async ({
      quoteId,
      wasFavorited,
    }: {
      quoteId: string;
      wasFavorited: boolean;
    }) => {
      if (wasFavorited) {
        await removeFavorite(quoteId);
      } else {
        await addFavorite(quoteId);
      }
      return { quoteId, wasFavorited };
    },

    onMutate: async ({ quoteId, wasFavorited }) => {
      // Cancel in-flight refetches so they don't stomp our optimistic update
      await queryClient.cancelQueries({ queryKey: queryKeys.favorites.quoteIds });

      // Snapshot current ids for rollback
      const previousIds = queryClient.getQueryData<string[]>(
        queryKeys.favorites.quoteIds,
      );

      // Optimistically update
      queryClient.setQueryData<string[]>(
        queryKeys.favorites.quoteIds,
        (old) => {
          const current = old ?? [];
          if (wasFavorited) {
            return current.filter((id) => id !== quoteId);
          } else {
            return [...current, quoteId];
          }
        },
      );

      return { previousIds };
    },

    onError: (_err, _vars, context) => {
      // Roll back
      if (context?.previousIds !== undefined) {
        queryClient.setQueryData(queryKeys.favorites.quoteIds, context.previousIds);
      }
      toast.error(tFav('error'));
    },

    onSuccess: (_data, { wasFavorited }) => {
      toast.success(wasFavorited ? tFav('removed') : tFav('added'));
    },

    onSettled: () => {
      // Always sync the server truth
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites.quoteIds });
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites.all });
    },
  });

  /**
   * Safe toggle — handles auth gate transparently.
   */
  function toggle(quoteId: string, currentlyFavorited: boolean) {
    if (!isAuthenticated) {
      if (options?.onRequireAuth) {
        options.onRequireAuth();
      } else {
        // A notice with its way out: «سجّل الدخول» (owner round 8, item 1), coming back to this page afterwards.
        const here = `${window.location.pathname}${window.location.search}`;
        // One id: a second tap replaces the notice instead of stacking a twin (round 9, ر11).
        toast.info(tFav('authRequired'), {
          id: 'favorite-auth-required',
          action: {
            label: tAuth('signInNow'),
            onClick: () => router.push({ pathname: '/login', query: { why: 'bookmark', next: stripLocale(here) } }),
          },
        });
      }
      return;
    }
    // The failure is already shown (onError); nothing else waits for it.
    void toggleOnce(() => mutation.mutateAsync({ quoteId, wasFavorited: currentlyFavorited }), quoteId).catch(() => undefined);
  }

  return {
    toggle,
    isPending: mutation.isPending,
  };
}

/** The path without its locale prefix (`/en/quotes/1` → `/quotes/1`), the form `?next=` and the router use. */
function stripLocale(path: string): string {
  return path.replace(/^\/en(?=\/|$)/, '') || '/';
}
