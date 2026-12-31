'use client';

import { useId, useState, useSyncExternalStore, type ComponentProps, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  Bell,
  ChevronDown,
  Clock,
  EyeOff,
  Info,
  KeyRound,
  Languages,
  Mic,
  Palette,
  ShieldCheck,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import {
  isLightenCovered,
  navFeature,
  reciterOf,
  setLightenCovered,
} from '@thekra/practice-core';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { Link } from '@/i18n/navigation';
import { DirectionalArrow } from '@/components/shared/DirectionalArrow';
import { LocaleSwitcher } from '@/components/shared/LocaleSwitcher';
import { ThemeToggle } from '@/components/shared/ThemeToggle';
import { buttonVariants } from '@/components/shared/kit/button/variants';
import { Switch } from '@/components/shared/kit/switch';
import { ReciterChoices } from '@/components/shared/quote/RecitationButton';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useAccountSecurity } from '@/features/auth/hooks/useAccountSecurity';
import { useSession } from '@/features/auth/hooks/useSession';
import { useSignInHrefs } from '@/features/practice/hooks/useSignInHref';
import { VaultPanel } from '@/features/practice/components/VaultPanel';
import { usePracticeStore } from '@/features/practice/hooks/usePracticeStore';
import { cityDisplayName } from '@/lib/practice/city-names';
import { updateStore } from '@/lib/practice/local-store';
import { usePrayerSettings } from '@/lib/practice/screen-stores';
import { cn } from '@/lib/utils';
import { AccountDataPanel, DeleteAccount } from './AccountDataPanel';
import { AccountSection } from './AccountSection';
import { FreeTimeRow } from './FreeTimeRow';
import { GenderRow } from './GenderRow';

const noSubscribe = () => () => {};

/** A page's web route from the shared navigation map (practice-core `nav-map.ts`), so a move there moves the link here. */
function webRoute(key: string): string {
  const route = navFeature(key)?.web;
  if (!route) throw new RangeError(`No web route for ${key}`);
  return route;
}

/**
 * «الإعدادات» (owner round 6, C-03a: the reference's two columns, our visuals and content). On a wide screen the groups
 * side by side — «التجربة» (التنبيهات، القارئ، اللغة، المظهر), «العادات والفرائض» (أوقات الصلاة، وقتك الحرّ، الجنس; owner,
 * round 10) and «الحساب والبيانات» (الحساب، تصدير
 * البيانات، «تخفّف» المشفّر، إخفاء برامج التخفّف، عن ذكرى) — and one column on a phone. Rows are parted by hairlines only
 * (no ornamental divider between rows). «منطقة الحذف» is the last group, folded (W-27). «خصّص الرئيسية» is gone: the
 * home is fixed (owner 2026-12-11, as in the app). «أوقات الصلاة» is kept in this browser, so a guest has it too; the
 * city shows in Arabic when its name is known.
 */
export function SettingsView() {
  const t = useTranslations('settings');
  const tLocale = useTranslations('localeSwitcher');
  const tTheme = useTranslations('theme');
  const tNav = useTranslations('nav');
  const tCrumbs = useTranslations('breadcrumbs');

  const { user, isAuthenticated } = useSession();
  const hrefs = useSignInHrefs();
  // Same as the server render until mounted: the session can resolve before this page hydrates (React error 418).
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const member = mounted && isAuthenticated && user;
  const snapshot = usePracticeStore();

  return (
    <div className="page-width inner-page">
      <Breadcrumbs ariaLabel={tNav('breadcrumbs')} items={[{ label: tCrumbs('home'), href: '/' }, { label: t('pageTitle') }]} />
      <header className="page-heading">
        <h1 id="page-title" tabIndex={-1}>
          {t('pageTitle')}
        </h1>
      </header>

      <div className="settings-grid">
        <Group id="experience" title={t('groups.experience')}>
          {member ? (
            <LinkRow icon={Bell} label={t('rows.notifications')} hint={t('rows.notificationsHint')} href={webRoute('notifications')} />
          ) : null}
          {snapshot ? <ReciterRow /> : null}
          <li>
            <Row icon={Languages} label={t('language')}>
              <LocaleSwitcher label={tLocale('label')} />
            </Row>
          </li>
          <li>
            <Row icon={Palette} label={t('theme')}>
              <ThemeToggle
                labels={{
                  toggle: tTheme('toggle'),
                  light: tTheme('light'),
                  dark: tTheme('dark'),
                  system: tTheme('system'),
                }}
              />
            </Row>
          </li>
        </Group>

        {mounted ? (
          <Group id="habits" title={t('groups.habits')}>
            <PrayerRow />
            {snapshot ? <FreeTimeRow /> : null}
            {snapshot ? <GenderRow /> : null}
          </Group>
        ) : null}

        <Group id="account" title={t('groups.account')}>
          {member ? (
            <>
              <li>
                <AccountSection user={user} />
              </li>
              <SecurityRow />
              <li>
                <AccountDataPanel />
              </li>
              <li>
                <SettingsVault />
              </li>
              {snapshot ? <LightenCoverRow /> : null}
            </>
          ) : mounted ? (
            <LinkRow icon={UserRound} label={t('rows.account')} value={t('rows.signIn')} hint={t('rows.signInHint')} href={hrefs.login} />
          ) : null}
          <LinkRow icon={Info} label={t('rows.about')} href={webRoute('about')} />
        </Group>

        {/* «منطقة الحذف» last and folded (W-27): out of the way and still behind a confirmation. */}
        {member ? (
          <div className="settings-danger">
            <DangerZone />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** One group: its heading and its rows, parted by hairlines. */
function Group({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`settings-${id}`} className="flex min-w-0 scroll-mt-6 flex-col gap-2">
      <h2 id={`settings-${id}`} className="text-2xl font-medium">
        {title}
      </h2>
      <ul className="flex flex-col divide-y divide-border border-b border-border">{children}</ul>
    </section>
  );
}

/** The row shape: icon, name (and value or hint), and the row's control on the end. */
function Row({ icon: Icon, label, value, hint, children }: { icon: LucideIcon; label: string; value?: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-16 items-center gap-3 py-2">
      <Icon aria-hidden className="size-5 shrink-0 text-primary-text" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base">{label}</span>
        {value ? <span className="truncate text-sm text-muted-foreground">{value}</span> : null}
        {hint ? <span className="text-sm leading-6 text-muted-foreground">{hint}</span> : null}
      </span>
      {children ? <div className="flex shrink-0 items-center">{children}</div> : null}
    </div>
  );
}

/** A row that opens a page: the whole line is the link, an arrow on its end. */
function LinkRow({ icon: Icon, label, value, hint, href }: { icon: LucideIcon; label: string; value?: string; hint?: string; href: ComponentProps<typeof Link>['href'] }) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-16 items-center gap-3 py-2 text-foreground transition-colors hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <Icon aria-hidden className="size-5 shrink-0 text-primary-text" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base">{label}</span>
          {hint ? <span className="text-sm leading-6 text-muted-foreground">{hint}</span> : null}
        </span>
        {value ? <span className="max-w-[45%] truncate text-sm text-muted-foreground">{value}</span> : null}
        <DirectionalArrow className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

/** «الأمان وكلمة المرور»: says quietly when the address is not confirmed yet (and can be). */
function SecurityRow() {
  const t = useTranslations('account.security');
  const { data } = useAccountSecurity();
  const isUnverified = data?.emailEnabled === true && !data.emailVerified;
  return <LinkRow icon={KeyRound} label={t('title')} hint={isUnverified ? t('hintUnverified') : t('hint')} href="/settings/security" />;
}

/** «أوقات الصلاة» with the city it uses (this browser's choice, in Arabic when its name is known), or that none is set. */
function PrayerRow() {
  const t = useTranslations('settings.rows');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const settings = usePrayerSettings();
  const city = settings?.city ? cityDisplayName(settings.city, locale) : null;
  return <LinkRow icon={Clock} label={t('prayerTimes')} value={city ?? t('cityNotSet')} href={webRoute('prayer-times')} />;
}

/**
 * «القارئ» (owner round 6 §8 «Audio»): the reciter every verse card plays, synced with the settings (practice-core
 * `reciters.ts`). A tap opens the list; each reciter has a short preview beside its name.
 */
function ReciterRow() {
  const t = useTranslations('settings.reciter');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const snapshot = usePracticeStore();
  const [open, setOpen] = useState(false);
  const chosen = reciterOf(snapshot?.store.settings.reciter);
  const name = locale === 'en' ? chosen.en : chosen.ar;
  return (
    <li>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`${t('label')}: ${name}`}
            className="flex min-h-16 w-full items-center gap-3 py-2 text-start transition-colors hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <Mic aria-hidden className="size-5 shrink-0 text-primary-text" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-base">{t('label')}</span>
              <span className="truncate text-sm text-muted-foreground">{name}</span>
            </span>
            <ChevronDown aria-hidden className={cn('size-4 text-muted-foreground transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(22rem,calc(100vw-2rem))] p-2">
          <ReciterChoices />
        </PopoverContent>
      </Popover>
    </li>
  );
}

/**
 * «إخفاء برامج التخفّف» (round 6, C-02e): «تخفّف» programs show in «العادات» as covered rows (no sin name) until the
 * privacy code opens them. On by default; synced (practice-core `setLightenCovered`).
 */
function LightenCoverRow() {
  const t = useTranslations('settings.lightenCover');
  const snapshot = usePracticeStore();
  const labelId = useId();
  const hintId = useId();
  if (!snapshot) return null;
  return (
    <li className="flex min-h-16 items-center gap-3 py-2">
      <EyeOff aria-hidden className="size-5 shrink-0 text-primary-text" />
      <span className="flex min-w-0 flex-1 flex-col">
        <span id={labelId} className="text-base">
          {t('label')}
        </span>
        <span id={hintId} className="text-sm leading-6 text-muted-foreground">
          {t('hint')}
        </span>
      </span>
      <Switch
        aria-labelledby={labelId}
        aria-describedby={hintId}
        checked={isLightenCovered(snapshot.store)}
        onCheckedChange={(on) => updateStore((store) => setLightenCovered(store, on))}
      />
    </li>
  );
}

function DangerZone() {
  const t = useTranslations('settings.data');
  return (
    <details className="group flex flex-col">
      {/* An outlined button (round 8, F7), in the destructive tone of what it opens. */}
      <summary
        className={cn(
          buttonVariants({ variant: 'outline', tone: 'destructive' }),
          'list-none self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden',
        )}
      >
        {t('dangerZone')}
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="pt-3">
        <DeleteAccount />
      </div>
    </details>
  );
}

/**
 * «تخفَّف» المشفّر: lock / unlock and change the privacy code (owner, 2026-11-01: always encrypted in the account), as a
 * folded row of «الحساب». The panel stays mounted while folded: it runs the vault autosave outside the practice pages.
 */
function SettingsVault() {
  const t = useTranslations('leaveSin.vault');
  const snapshot = usePracticeStore();
  if (!snapshot) return null;
  return (
    <details className="group">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <ShieldCheck aria-hidden className="size-5 shrink-0 text-primary-text" />
        <span className="min-w-0 flex-1 text-base">{t('title')}</span>
        <ChevronDown aria-hidden className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <div className="pb-3">
        <VaultPanel programs={snapshot.store.programs} />
      </div>
    </details>
  );
}
