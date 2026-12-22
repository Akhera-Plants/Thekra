'use client';

import type { QuoteCardProps } from '@/components/shared/quote/QuoteCard';
import type { QuoteDto } from '@/lib/types/api';
import { useFavoriteQuoteIds } from './useFavoriteQuoteIds';
import { useToggleFavorite } from './useToggleFavorite';

type FavoriteProps = Pick<QuoteCardProps, 'showFavoriteButton' | 'isFavorite' | 'onToggleFavorite' | 'isFavoritePending'>;

/**
 * The save mark for reader QuoteCards (topic pages, surah, browse), so «اضغط علامة الحفظ بجانب أي نص» holds.
 * Returns the props per quote. A guest pressing it is asked to sign in.
 */
export function useQuoteFavoriteProps(): (quote: QuoteDto) => FavoriteProps {
  const { ids } = useFavoriteQuoteIds();
  const { toggle, isPending } = useToggleFavorite();
  return (quote) => ({
    showFavoriteButton: true,
    isFavorite: ids.has(quote.id) || Boolean(quote.isFavorite),
    onToggleFavorite: toggle,
    isFavoritePending: isPending,
  });
}
