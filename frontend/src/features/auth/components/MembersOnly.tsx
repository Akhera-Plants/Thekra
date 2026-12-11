'use client';

import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { PracticeLoading } from '@/features/practice/components/PracticeLoading';
import { usePracticeAccess } from '@/features/practice/hooks/usePracticeStore';
import { useSession } from '../hooks/useSession';

const noSubscribe = () => () => {};

interface IMembersOnlyProps {
  children: ReactNode;
  /**
   * A local-first page (the practice pages, «المقروء»): a guest uses it while this browser's practice store belongs to no
   * account; a store linked to an account is shown only to a signed-in visitor (`usePracticeAccess`).
   */
  localFirst?: boolean;
}

/**
 * A page that needs the account (owner 2026-12-11: «تخفَّف» and «التنبيهات»; the other practice pages are local-first,
 * `localFirst`). A guest is sent to «تسجيل الدخول» and comes back to the same page after signing in or up (`?next=`). The
 * session is restored on the client (httpOnly cookie, `/api/auth/refresh`), so the loader shows until it is known.
 */
export function MembersOnly({ children, localFirst = false }: IMembersOnlyProps) {
  const { isAuthenticated, isLoading } = useSession();
  const access = usePracticeAccess();
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const router = useRouter();
  const pathname = usePathname();
  const isOpenToGuest = localFirst && access === 'open';
  const guest = mounted && !isLoading && !isAuthenticated && !isOpenToGuest;

  useEffect(() => {
    // The query comes along («ابدأ بها» on a good-deed page opens `/practice?add=1&habit=…`).
    if (guest) router.replace({ pathname: '/login', query: { next: `${pathname}${window.location.search}` } });
  }, [guest, router, pathname]);

  if (isOpenToGuest) return children;
  if (!mounted || isLoading || !isAuthenticated) return <PracticeLoading />;
  return children;
}
