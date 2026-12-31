/**
 * Selection and input controls after the website:
 * - SegmentTabs: the content filter («الكل · الآيات · الأحاديث»): muted track, full radius, the active tab a
 *   background-coloured pill, counts in muted digits;
 * - Chip: rounded outline chip, selected = primary border and ink on a primary tint;
 * - CheckRow: the habit picker's option card (14 radius, 16 padding, a square check at the start);
 * - SwitchRow (a native-sized toggle: 52×32 track, brand green when on), Field (input: hairline, 7 radius, 44 high,
 *   card fill), ErrorText.
 */

import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Check, Eye, EyeOff, X, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { radius, space, useStyles, useTheme, type Theme } from '@/theme';
import { MIN_TARGET } from './Button';
import { Icon } from './Icon';
import { Text, textStyle } from './Text';

/** The toggle: an iOS-sized track (52×32) on every platform, the thumb 28 inside a 2 inset. */
const TOGGLE_W = 52;
const TOGGLE_H = 32;
const TOGGLE_PAD = 2;
const THUMB = TOGGLE_H - TOGGLE_PAD * 2;
const TRAVEL = TOGGLE_W - TOGGLE_PAD * 2 - THUMB;

const makeStyles = (t: Theme) => ({
  track: {
    flexDirection: 'row' as const,
    backgroundColor: t.colors.muted,
    borderRadius: radius.full,
    padding: 4,
    gap: 2,
    alignSelf: 'flex-start' as const,
  },
  tab: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    minHeight: MIN_TARGET,
    paddingHorizontal: 14,
    borderRadius: radius.full,
  },
  tabActive: { backgroundColor: t.colors.background },
  chip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 6,
    minHeight: MIN_TARGET,
    maxWidth: '100%' as const,
    flexShrink: 1,
    paddingHorizontal: space.lg,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: t.colors.controlBorder,
    backgroundColor: t.colors.card,
  },
  chipLabel: { flexShrink: 1 },
  /** The site's chosen option: primary border and ink (`link`: primary in light, the readable ring in dark) on a primary tint. */
  chipSelected: { backgroundColor: t.colors.primarySoft, borderColor: t.colors.link },
  checkRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.card,
  },
  checkRowOn: { borderColor: t.colors.ring },
  box: {
    width: 20,
    height: 20,
    marginTop: 5,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: t.colors.mutedForeground,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  boxOn: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  radio: { borderRadius: radius.full },
  flex: { flex: 1, gap: 2 },
  switchRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: space.md, minHeight: 52 },
  toggle: {
    width: TOGGLE_W,
    height: TOGGLE_H,
    borderRadius: radius.full,
    padding: TOGGLE_PAD,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: radius.full,
    backgroundColor: t.colors.primaryForeground,
    shadowColor: t.colors.foreground,
    shadowOpacity: 0.18,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  field: { gap: 6 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: t.colors.controlBorder,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    backgroundColor: t.colors.card,
  },
  inputFocused: { borderColor: t.colors.ring },
  /** Room for the clear button at the inline end. */
  inputClearable: { paddingEnd: MIN_TARGET },
  /** The «×» of a clearable field: framed like the password eye beside it (owner: every button has a frame). */
  clear: {
    position: 'absolute' as const,
    end: 0,
    top: 0,
    bottom: 0,
    width: MIN_TARGET,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
    borderColor: t.colors.controlBorder,
    borderTopEndRadius: radius.control,
    borderBottomEndRadius: radius.control,
  },
  inputError: { borderColor: t.colors.destructive },
  /** The eye button of a password field: a bordered 44×44 square at the inline end, inside the field. */
  reveal: {
    position: 'absolute' as const,
    end: 0,
    top: 0,
    bottom: 0,
    width: MIN_TARGET,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
    borderColor: t.colors.controlBorder,
    borderTopEndRadius: radius.control,
    borderBottomEndRadius: radius.control,
    backgroundColor: t.colors.card,
  },
});

export interface SegmentItem<K extends string> {
  key: K;
  label: string;
  count?: number;
  /** A leading icon (`UnderlineTabs` only: the tabs of «عاداتي», owner round 8, R5). */
  icon?: LucideIcon;
}

export function SegmentTabs<K extends string>({
  items,
  value,
  onChange,
}: {
  items: SegmentItem<K>[];
  value: K;
  onChange: (key: K) => void;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 0 }}>
      <View style={styles.track} accessibilityRole="tablist">
        {items.map((item) => {
          const active = item.key === value;
          return (
            <Pressable
              key={item.key}
              onPress={() => onChange(item.key)}
              hitSlop={6}
              android_ripple={{ color: colors.accent, borderless: false }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text variant="body" tone={active ? 'default' : 'muted'}>
                {item.label}
              </Text>
              {item.count !== undefined ? (
                <Text variant="caption" tone="muted">
                  {String(item.count)}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

export function Chip({ label, selected, onPress, count }: { label: string; selected?: boolean; onPress: () => void; count?: number }) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      android_ripple={{ color: colors.accent }}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && { opacity: 0.75 }]}
    >
      {selected ? <Icon icon={Check} size={14} tone="link" strokeWidth={2.2} /> : null}
      <Text variant="small" weight={selected ? 'medium' : 'regular'} tone={selected ? 'link' : 'default'} numberOfLines={2} style={styles.chipLabel}>
        {label}
      </Text>
      {count !== undefined ? (
        <Text variant="caption" tone="muted">
          {String(count)}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** An option card with a check (or a radio when `radio`). */
export function CheckRow({
  title,
  hint,
  checked,
  onPress,
  radio,
  children,
}: {
  title: string;
  hint?: string;
  checked: boolean;
  onPress: () => void;
  radio?: boolean;
  children?: React.ReactNode;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: colors.accent }}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={{ checked }}
      style={({ pressed }) => [styles.checkRow, checked && styles.checkRowOn, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.box, radio && styles.radio, checked && styles.boxOn]}>
        {checked ? <Icon icon={Check} size={14} tone="inverse" strokeWidth={2.2} /> : null}
      </View>
      <View style={styles.flex}>
        <Text variant="heading">{title}</Text>
        {hint ? (
          <Text variant="small" tone="muted">
            {hint}
          </Text>
        ) : null}
        {children}
      </View>
    </Pressable>
  );
}

export function SwitchRow({
  label,
  hint,
  value,
  onValueChange,
  disabled,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const styles = useStyles(makeStyles);
  return (
    <View style={styles.switchRow}>
      {/* The words toggle it too (owner round 8, item 7); the switch beside them stays the one accessible control. */}
      <Pressable
        style={styles.flex}
        onPress={() => {
          if (!disabled) onValueChange(!value);
        }}
        accessible={false}
        importantForAccessibility="no"
      >
        <Text variant="body">{label}</Text>
        {hint ? (
          <Text variant="caption" tone="muted">
            {hint}
          </Text>
        ) : null}
      </Pressable>
      <Toggle value={value} onValueChange={onValueChange} disabled={disabled} label={label} />
    </View>
  );
}

/**
 * The switch itself, drawn the same on iOS, Android and the web (the platform Switch is small on Android and the web):
 * brand green track when on, a hairline grey when off, a white thumb that slides to the reading end; still when the
 * system asks to reduce motion.
 */
export function Toggle({
  value,
  onValueChange,
  disabled,
  label,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  const styles = useStyles(makeStyles);
  const { colors } = useTheme();
  const pos = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduced) => {
        if (cancelled) return;
        Animated.timing(pos, { toValue: value ? 1 : 0, duration: reduced ? 0 : 180, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
      });
    return () => {
      cancelled = true;
    };
  }, [value, pos]);
  // A margin on the reading start (not a transform), so the thumb follows the layout direction wherever it is set.
  const marginStart = pos.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] });
  // Off: the interactive edge colour (≥3:1, A-18), so an off switch does not read as disabled.
  const backgroundColor = pos.interpolate({ inputRange: [0, 1], outputRange: [colors.controlBorder, colors.primary] });
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: Boolean(disabled) }}
      // The track is 52×32; the pressable itself is 44 high (round 7, QA: touch height) without changing the look.
      style={[{ minHeight: MIN_TARGET, minWidth: MIN_TARGET, justifyContent: 'center' as const, alignItems: 'center' as const }, disabled ? { opacity: 0.45 } : null]}
    >
      <Animated.View style={[styles.toggle, { backgroundColor }]}>
        <Animated.View style={[styles.thumb, { marginStart }]} />
      </Animated.View>
    </Pressable>
  );
}

export interface FieldProps extends TextInputProps {
  /**
   * Writing direction of what is typed. Default: the UI language (Arabic: right-aligned, rtl; A-26). `ltr` for
   * emails, passwords, codes and URLs (also chosen automatically for email/URL keyboards and secure entry).
   */
  dir?: 'ui' | 'ltr';
  label?: string;
  hint?: string;
  error?: string | null;
  containerStyle?: StyleProp<ViewStyle>;
  /**
   * A search field: an × at the inline end, while there is text, that calls this (Android has no native clear
   * button, and iOS shows one only while editing). `clearLabel` is its accessible name.
   */
  onClear?: () => void;
  clearLabel?: string;
  /**
   * A secure field with an eye button at the inline end that shows or hides what was typed; the value names the
   * button for screen readers («أظهر كلمة المرور» or «أظهر الرمز»).
   */
  reveal?: 'password' | 'code';
}

/** Forwards the input ref (focus chaining with `returnKeyType="next"`). */
export const Field = React.forwardRef<TextInput, FieldProps>(function Field(
  { label, hint, error, style, containerStyle, onFocus, onBlur, dir, onClear, clearLabel, reveal, ...rest },
  ref,
) {
  const styles = useStyles(makeStyles);
  const theme = useTheme();
  const { t } = useTranslation();
  const [focused, setFocused] = React.useState(false);
  const [isRevealed, setIsRevealed] = React.useState(false);
  const isRevealable = Boolean(reveal) && Boolean(rest.secureTextEntry);
  const revealLabel =
    reveal === 'code'
      ? t(isRevealed ? 'common.hideCode' : 'common.showCode')
      : t(isRevealed ? 'common.hidePassword' : 'common.showPassword');
  const ltr =
    dir === 'ltr' ||
    Boolean(rest.secureTextEntry) ||
    rest.keyboardType === 'email-address' ||
    rest.keyboardType === 'url' ||
    rest.inputMode === 'email' ||
    rest.inputMode === 'url';
  const arabic = !theme.english && !ltr;
  const clearable = Boolean(onClear) && Boolean(rest.value);
  // Placeholder and text start on the reading side: Arabic on the right, emails and codes left to right.
  const direction = arabic
    ? ({ textAlign: 'right', writingDirection: 'rtl' } as const)
    : ({ textAlign: 'left', writingDirection: 'ltr' } as const);
  return (
    <View style={[styles.field, containerStyle]}>
      {label ? <Text variant="label">{label}</Text> : null}
      <View>
        <TextInput
          ref={ref}
          placeholderTextColor={theme.colors.mutedForeground}
          selectionColor={theme.colors.ring}
          {...rest}
          secureTextEntry={rest.secureTextEntry && !isRevealed}
          clearButtonMode={onClear ? 'never' : rest.clearButtonMode}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[
            textStyle(theme, 'body'),
            direction,
            styles.input,
            focused && styles.inputFocused,
            error ? styles.inputError : null,
            (clearable || isRevealable) && styles.inputClearable,
            style,
          ]}
        />
        {clearable ? (
          <Pressable
            onPress={onClear}
            accessibilityRole="button"
            accessibilityLabel={clearLabel}
            hitSlop={4}
            style={({ pressed }) => [styles.clear, pressed && { opacity: 0.6 }]}
          >
            <Icon icon={X} size={18} tone="muted" />
          </Pressable>
        ) : null}
        {isRevealable ? (
          <Pressable
            onPress={() => setIsRevealed((revealed) => !revealed)}
            disabled={rest.editable === false}
            accessibilityRole="button"
            accessibilityLabel={revealLabel}
            style={({ pressed }) => [styles.reveal, pressed && { opacity: 0.6 }]}
          >
            <Icon icon={isRevealed ? EyeOff : Eye} size={18} tone="muted" />
          </Pressable>
        ) : null}
      </View>
      {error ? <ErrorText>{error}</ErrorText> : hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

export function ErrorText({ children }: { children: React.ReactNode }) {
  return (
    <Text variant="small" tone="destructive" accessibilityRole="alert">
      {children}
    </Text>
  );
}
