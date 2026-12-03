import { PaginationOptions } from './BaseService';

export type PaginationQuery = {
  page?: string | string[];
  limit?: string | string[];
  searchParam?: string | string[];
};

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const UNSAFE_SEARCH_CHARACTERS = /[<>%'"`;]/g;

export function sanitizeSearchParam(
  searchParam: string | undefined,
): string | undefined {
  if (searchParam == null) {
    return undefined;
  }

  return searchParam.replace(UNSAFE_SEARCH_CHARACTERS, '').trim();
}

export function extractPaginationFromQuery(
  query: PaginationQuery,
  additionalOptions: Record<string, unknown> = {},
): PaginationOptions {
  const page = Number(firstValue(query.page));
  const limit = Number(firstValue(query.limit));

  return {
    page: Number.isFinite(page) && page > 0 ? page : DEFAULT_PAGE,
    limit: Number.isFinite(limit) && limit > 0 ? limit : DEFAULT_LIMIT,
    searchParam: sanitizeSearchParam(firstValue(query.searchParam)),
    ...additionalOptions,
  };
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
