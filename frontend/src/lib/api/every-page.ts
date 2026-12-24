import type { AxiosResponse } from 'axios';
import type { ApiResponse } from '@/types';

/** The most the API returns at once. */
const PAGE_SIZE = 100;

/** Loads a whole list, for screens that count or show everything. */
export async function everyPage<T extends { id: string }>(
  fetchPage: (paging: { page: number; limit: number }) => Promise<AxiosResponse<ApiResponse<T[]>>>,
): Promise<ApiResponse<T[]>> {
  const { data: first } = await fetchPage({ page: 1, limit: PAGE_SIZE });
  const pages = Math.ceil((first.meta?.total ?? 0) / PAGE_SIZE);
  if (pages <= 1) return first;

  const rest = await Promise.all(
    Array.from({ length: pages - 1 }, (_, i) => fetchPage({ page: i + 2, limit: PAGE_SIZE })),
  );
  const all = [first, ...rest.map((r) => r.data)].flatMap((r) => r.data ?? []);
  // Something added meanwhile shifts the pages, so one item can arrive twice
  return { ...first, data: [...new Map(all.map((item) => [item.id, item])).values()] };
}
