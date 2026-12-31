/**
 * HelpTip (kit): a small «؟» next to a word that needs its meaning (owner 2026-12-19: only where a concept stands bare).
 * A tap opens the meaning in a bottom sheet; its label names the question («ما المداومة؟») for screen readers.
 */

import React, { useCallback, useState } from 'react';
import { CircleHelp } from 'lucide-react-native';
import { IconButton } from './Button';
import { BottomSheet } from './Sheet';
import { Text } from './Text';

export function HelpTip({ label, title, children }: { label: string; title: string; children: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const handleOpen = useCallback(() => setIsOpen(true), []);
  const handleClose = useCallback(() => setIsOpen(false), []);
  return (
    <>
      <IconButton icon={CircleHelp} label={label} onPress={handleOpen} bordered={false} />
      <BottomSheet visible={isOpen} title={title} onClose={handleClose}>
        <Text variant="body">{children}</Text>
      </BottomSheet>
    </>
  );
}
