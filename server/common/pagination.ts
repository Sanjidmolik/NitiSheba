export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function paginateArray<T>(
  items: T[],
  query: Record<string, unknown>,
  defaultLimit = 50
): { items: T[]; pagination: PaginationMeta } {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit > 0 && rawLimit <= 100 ? rawLimit : defaultLimit;
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * limit;

  return {
    items: items.slice(offset, offset + limit),
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
    },
  };
}
