'use client';

/**
 * UsersView — «المستخدمون»: every account, newest first, read-only. The API answers ADMIN accounts only.
 * Shows what the account holds (name, email, role) and when it signed up and last signed in; never the password hash.
 */

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { formatDateTime } from '@/lib/practice/format';
import type { AdminUserDto } from '@/lib/types/admin';
import { useAdminUsers } from '../../hooks/useAdminUsers';
import { useUrlState } from '../../hooks/useUrlState';
import { DataTable, TablePager, type DataColumn } from '../kit/DataTable';
import { PageHeader } from '../kit/PageHeader';
import { StatusBadge } from '../kit/StatusBadge';

const PAGE_SIZE = 50;
const URL_KEYS = ['page'] as const;

export function UsersView() {
  const t = useTranslations('admin.users');
  const tTable = useTranslations('admin.table');
  const locale = useLocale() === 'en' ? 'en' : 'ar';
  const [url, setUrl] = useUrlState(URL_KEYS);
  const page = Math.max(1, Number(url.page ?? '1') || 1);
  const list = useAdminUsers({ page, limit: PAGE_SIZE });
  const meta = list.data?.meta;

  const columns = useMemo<DataColumn<AdminUserDto>[]>(
    () => [
      {
        id: 'account',
        header: t('account'),
        cell: (user) => (
          <div className="flex min-w-0 flex-col gap-0.5">
            <span dir="auto" className={user.displayName ? 'font-medium' : 'text-muted-foreground'}>
              {user.displayName || t('noName')}
            </span>
            <span dir="ltr" className="self-start text-xs break-words text-muted-foreground">
              {user.email}
            </span>
          </div>
        ),
      },
      {
        id: 'role',
        header: t('role'),
        className: 'whitespace-nowrap',
        cell: (user) => (
          <StatusBadge tone={user.role === 'USER' ? 'quiet' : 'positive'} label={t(`roles.${user.role}`)} />
        ),
      },
      {
        id: 'createdAt',
        header: t('createdAt'),
        className: 'whitespace-nowrap tabular-nums text-muted-foreground',
        cell: (user) => formatDateTime(user.createdAt, locale),
      },
      {
        id: 'lastLoginAt',
        header: t('lastLoginAt'),
        className: 'whitespace-nowrap tabular-nums text-muted-foreground',
        cell: (user) => (user.lastLoginAt ? formatDateTime(user.lastLoginAt, locale) : t('neverSignedIn')),
      },
    ],
    [t, locale],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('title')} description={t('description')} />
      <DataTable
        caption={t('title')}
        columns={columns}
        rows={list.data?.data ?? []}
        rowKey={(user) => user.id}
        isLoading={list.isLoading}
        isError={list.isError}
        onRetry={() => void list.refetch()}
        labels={{
          expand: tTable('expand'),
          collapse: tTable('collapse'),
          empty: t('empty'),
          error: t('loadError'),
          retry: tTable('retry'),
        }}
        footer={
          meta ? (
            <TablePager
              page={page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPageChange={(next) => setUrl({ page: next === 1 ? null : String(next) })}
              labels={{
                prev: tTable('prev'),
                next: tTable('next'),
                page: (p, total) => tTable('page', { page: p, total }),
                rows: (count) => t('total', { count }),
              }}
            />
          ) : null
        }
      />
    </div>
  );
}
