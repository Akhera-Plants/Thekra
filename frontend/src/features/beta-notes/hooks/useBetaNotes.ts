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
  const key = queryKeys.betaNotes.mine(path);
  // The list is patched at once and refreshed in the background, so the sheet closes after one request, not two.
  const patchNotes = (change: (notes: IBetaNote[]) => IBetaNote[]) => {
    queryClient.setQueryData<IBetaNote[]>(key, (notes) => change(notes ?? NO_NOTES));
    void queryClient.invalidateQueries({ queryKey: key });
  };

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
    onSuccess: (note) => patchNotes((notes) => [...notes, note]),
  });
  const updateNote = useMutation({
    mutationFn: ({ id, draft }: { id: string; draft: IBetaNoteDraft }) =>
      updateBetaNote(id, { ...draft, deviceKey: betaNotesDeviceKey() }),
    onSuccess: (note) => patchNotes((notes) => notes.map((n) => (n.id === note.id ? note : n))),
  });
  const removeNote = useMutation({
    mutationFn: (id: string) => deleteBetaNote(id, betaNotesDeviceKey()),
    onSuccess: (_, id) => patchNotes((notes) => notes.filter((n) => n.id !== id)),
  });

  return { addNote, updateNote, removeNote };
}
