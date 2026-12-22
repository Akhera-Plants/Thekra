import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Breadcrumbs } from '@/components/shared/Breadcrumbs';
import { TitleRow } from '@/components/shared/kit/title-row';
import { GuestSignInReminder } from '@/features/practice/components/GuestSignInReminder';
import { SelfMessagesButton } from '@/features/practice/components/messages/SelfMessages';
import { HabitsTabBar, ReviewEntryLink } from '@/features/practice/components/tabs/HabitsTabBar';

/**
 * «عاداتي» (owner 2026-12-11): one title with the pills «محاسبة النفس» (beta notes 2026-12) and «رسائلي» («رسائلي إلى نفسي»)
 * opposite it on every tab, then the
 * underline tabs «الكل · عاداتي · فرائضي · توباتي · الأعمال الدورية · السجل» over six routes (`/practice`,
 * `/practice/habits`, `/practice/prayers`, `/practice/tawba`, `/practice/periodic`, `/practice/record`; «محاسبة النفس» at
 * `/practice/review` sits under «السجل»). Each tab is a page of its own, so a link, a reload or a notification opens it
 * directly; the bar stays while the next tab loads. Under the tabs, a guest with data in this browser sees the calm
 * sign-in reminder at most once a week (GuestSignInReminder).
 */
export default async function HabitsLayout({ children, params }: LayoutProps<'/[locale]/practice'>) {
  // Static like every practice shell: the locale comes from the route, never from the request headers.
  setRequestLocale((await params).locale);
  const tNav = await getTranslations('nav');
  const tCrumbs = await getTranslations('breadcrumbs');
  return (
    <div className="page-width inner-page">
      <Breadcrumbs ariaLabel={tNav('breadcrumbs')} items={[{ label: tCrumbs('home'), href: '/' }, { label: tNav('menuItems.habits') }]} />
      <header className="page-heading !mb-6 flex flex-col gap-5">
        {/* Two pills beside the title squeeze it on a phone: under 480px they go under it (round 9, و24). */}
        <TitleRow
          className="max-[30rem]:flex-col max-[30rem]:gap-2"
          action={
            <div className="flex flex-wrap items-center justify-end gap-2 max-[30rem]:justify-start">
              <ReviewEntryLink />
              <SelfMessagesButton />
            </div>
          }
        >
          <h1 id="page-title" tabIndex={-1}>
            {tNav('menuItems.habits')}
          </h1>
        </TitleRow>
        <HabitsTabBar />
      </header>
      <GuestSignInReminder />
      {children}
    </div>
  );
}
