'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createBetaNote, deleteBetaNote, getMyBetaNotes, updateBetaNote } from '@/lib/api/beta-notes';
import { betaNotesDeviceKey } from '@/lib/beta-notes/store';
import type { IBetaNote, IBetaNoteAnchor, IBetaNoteDraft } from '@/lib/beta-notes/types';
import { queryKeys } from '@/lib/query-keys';

const NO_NOTES: IBetaNote[] = [];

/** This tester's notes on one page (this browser's, and his account's when signed in), oldest first. */
export function useBetaNotesData(path: string) {
  const query = useQuery({
    queryKey: queryKeys.betaNotes.mine(path),
    queryFn: () => getMyBetaNotes(betaNotesDeviceKey(), path),
    staleTime: 60_000,
  });
  return { ...query, notes: query.data ?? NO_NOTES };
}

export function useBetaNotesMutations(path: string) {
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: queryKeys.betaNotes.mine(path) });

  const addNote = useMutation({
    mutationFn: ({ draft, anchors }: { draft: IBetaNoteDraft; anchors: IBetaNoteAnchor[] }) =>
      createBetaNote({
        ...draft,
        anchors,
        path,
        platform: 'web',
        deviceKey: betaNotesDeviceKey(),
        viewport: { width: window.innerWidth, height: window.innerHeight },
      }),
    onSuccess,
  });
  const updateNote = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: IBetaNoteDraft }) =>
      updateBetaNote(id, { ...draft, deviceKey: betaNotesDeviceKey() }),
    onSuccess,
  });
  const removeNote = useMutation({
    mutationFn: (id: string) => deleteBetaNote(id, betaNotesDeviceKey()),
    onSuccess,
  });

  return { addNote, updateNote, removeNote };
}
