/**
 * The icons of the rows inside «عاداتي» and «فرائضي» (owner 2026-12-11), the same mapping as the app
 * (`mobile/src/lib/practice/row-icons.ts`) from lucide-react. The prayers follow the sky through the day; each catalog
 * habit (by `plan.habitKey`) has its own sign. A habit the member wrote, or a catalog key not listed here, keeps the
 * sprout.
 */
import {
  BookOpen,
  CloudSun,
  FaceSlightlySmiling,
  GraduationCap,
  Handshake,
  HeartHandshake,
  Landmark,
  MessageCircleHeart,
  Moon,
  MoonStar,
  Sprout,
  Star,
  Sun,
  SunMedium,
  SunMoon,
  Sunrise,
  Sunset,
  type LucideIcon,
} from 'lucide-react';
import type { FardPrayer } from '@thekra/practice-core';

export const PRAYER_ICONS: Readonly<Record<FardPrayer, LucideIcon>> = {
  fajr: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
};

/** «صلاة الجمعة» in «فرائض دورية». */
export const JUMUA_ICON: LucideIcon = Landmark;

export const HABIT_ICONS: Readonly<Partial<Record<string, LucideIcon>>> = {
  duha: SunMedium,
  witr: Star,
  'qiyam-last-third': MoonStar,
  'adhkar-sabah-masa': SunMoon,
  'tasbih-after-salah': MessageCircleHeart,
  'quran-wird': BookOpen,
  'talab-ilm-reading': GraduationCap,
  smile: FaceSlightlySmiling,
  salam: Handshake,
  'birr-call': HeartHandshake,
};

/** The habit's own icon, or the sprout for a habit the member wrote. */
export const DEFAULT_HABIT_ICON: LucideIcon = Sprout;
