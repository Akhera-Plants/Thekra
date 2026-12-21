/**
 * The icons of the rows inside «عاداتي» and «فرائضي» (owner 2026-12-11): one family from
 * lucide-react-native, drawn at the rows' usual 24 / 1.3. The prayers follow the sky through the day; each catalog
 * habit (backend/prisma/taxonomy/deed-schedules.yaml `habits`, by `plan.habitKey`) has its own sign. A habit the member
 * wrote, or a catalog key not listed here, keeps the sprout (the tree once it is established).
 */

import {
  BookOpen,
  CloudSun,
  FaceSlightlySmiling,
  GraduationCap,
  Handshake,
  HeartHandshake,
  MessageCircleHeart,
  Moon,
  MoonStar,
  Star,
  Sun,
  SunMedium,
  SunMoon,
  Sunrise,
  Sunset,
  type LucideIcon,
} from 'lucide-react-native';
import type { FardPrayer } from '@thekra/practice-core';

export const PRAYER_ICONS: Readonly<Record<FardPrayer, LucideIcon>> = {
  fajr: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
};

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
