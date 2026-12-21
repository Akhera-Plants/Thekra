/**
 * Popover (kit): a small panel that floats right under the control that opened it, over the page, so nothing on the
 * page moves (owner round 8, Q2: «ما الأثر؟» was opening inside the card and pushing the text down). It lines up with
 * the control's inline-start edge, stays inside the screen, and opens above the control when there is no room below.
 * A press outside it, Android back or the control again closes it. The page behind is not dimmed.
 */

import React, { useCallback, useEffect, useState, type ReactNode, type RefObject } from 'react';
import { I18nManager, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { GUTTER, radius, space, useStyles, useTheme, type Theme } from '@/theme';

/** The widest the panel gets; on a phone it is the screen less the page's margins. */
const MAX_WIDTH = 360;
/** Between the control and the panel. */
const GAP = space.xs;
/** Below the control while at least this much room is left there (the rest scrolls); less, and it opens above. */
const MIN_ROOM_BELOW = 240;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const makeStyles = (t: Theme) => ({
  backdrop: { position: 'absolute' as const, top: 0, bottom: 0, left: 0, right: 0 },
  panel: {
    position: 'absolute' as const,
    backgroundColor: t.colors.card,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: t.colors.border,
    shadowColor: '#000000',
    shadowOpacity: t.dark ? 0.45 : 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  content: { padding: space.md, gap: space.sm },
});

/**
 * Where the panel goes, in screen points: under the anchor, scrolling what does not fit (owner round 8, Q6: «تحتها
 * مباشرة»); above it only when the room below is short and the room above larger. Its edge is on the anchor's
 * inline-start edge, clamped to the screen's margins.
 */
function placement(anchor: Rect, panelHeight: number, screen: { width: number; height: number; top: number; bottom: number }, rtl: boolean) {
  const width = Math.min(MAX_WIDTH, screen.width - 2 * GUTTER);
  const startEdge = rtl ? anchor.x + anchor.width - width : anchor.x;
  const left = Math.min(Math.max(startEdge, GUTTER), screen.width - GUTTER - width);
  const below = anchor.y + anchor.height + GAP;
  const roomBelow = screen.height - screen.bottom - GUTTER - below;
  const roomAbove = anchor.y - GAP - screen.top - GUTTER;
  const opensAbove = panelHeight > roomBelow && roomBelow < MIN_ROOM_BELOW && roomAbove > roomBelow;
  const maxHeight = Math.max(opensAbove ? roomAbove : roomBelow, 0);
  const top = opensAbove ? anchor.y - GAP - Math.min(panelHeight, maxHeight) : below;
  return { width, left, top, maxHeight };
}

export function Popover({
  visible,
  anchor,
  label,
  onClose,
  children,
}: {
  visible: boolean;
  /** The control that opens it: the panel is placed against its frame on screen. */
  anchor: RefObject<View | null>;
  /** What the panel is, for screen readers. */
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const styles = useStyles(makeStyles);
  const { rtl } = useTheme();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [rect, setRect] = useState<Rect | null>(null);
  /** The content's full height (not the panel's, which a short screen cuts): it decides above or below. */
  const [panelHeight, setPanelHeight] = useState(0);

  useEffect(() => {
    if (!visible) {
      setRect(null);
      setPanelHeight(0);
      return;
    }
    anchor.current?.measureInWindow((x, y, width, height) => setRect({ x, y, width, height }));
  }, [visible, anchor, window.width, window.height]);

  // The panel's 1pt border on each side.
  const handleContentSize = useCallback((_width: number, height: number) => setPanelHeight(height + 2), []);

  const place = rect
    ? placement(rect, panelHeight, { width: window.width, height: window.height, top: insets.top, bottom: insets.bottom }, rtl)
    : null;
  // Measured coordinates are physical; on a native RTL layout `left` and `right` swap, so the side is set to match.
  const sideKey = I18nManager.isRTL && I18nManager.doLeftAndRightSwapInRTL ? 'right' : 'left';

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
      {place ? (
        <View
          accessibilityViewIsModal
          accessibilityLabel={label}
          style={[
            styles.panel,
            { width: place.width, top: place.top, maxHeight: place.maxHeight, [sideKey]: place.left },
            // Hidden for the one frame before its height is known, so it never shows in the wrong place.
            panelHeight === 0 && { opacity: 0 },
          ]}
        >
          <ScrollView contentContainerStyle={styles.content} bounces={false} onContentSizeChange={handleContentSize}>
            {children}
          </ScrollView>
        </View>
      ) : null}
    </Modal>
  );
}
