import { MembersOnly } from '@/features/auth/components/MembersOnly';
import { VaultAutosave } from '@/features/practice/components/VaultAutosave';

/**
 * The practice pages («عاداتي» and its tabs, the habit page, «لحظة مجاهدة», the strategies) are local-first (owner
 * 2026-12-11, as in the app): a guest uses them with the data kept in this browser, and a first sign-in moves that data
 * into the account (sync `ownerRelation` «guest»). Only a store that belongs to no account is a guest's: one linked to an
 * account is shown to nobody until a sign-in (`MembersOnly localFirst`). What truly needs the account asks for it itself:
 * «تخفَّف» (the encrypted vault, its own page), saving texts, and push reminders. «تخفَّف» changes made on any page (a
 * check-in, «لحظة مجاهدة», «صلّحها») are sealed and saved to the account by one autosave (nothing for a guest).
 */
export default function PracticeLayout({ children }: LayoutProps<'/[locale]/practice'>) {
  return (
    <>
      <VaultAutosave />
      <MembersOnly localFirst>{children}</MembersOnly>
    </>
  );
}
