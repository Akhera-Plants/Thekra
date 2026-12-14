/** Every account for the desk's «المستخدمون», newest first. Backend: GET /admin/users (ADMIN only, read-only). */
import { apiGet } from '@/lib/api-client';
import type { AdminUserDto } from '@/lib/types/admin';

export async function getAdminUsers(query: { page: number; limit: number }) {
  return apiGet<AdminUserDto[]>('/admin/users', { params: query, skipLang: true } as object);
}
