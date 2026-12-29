const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;

const parsePositiveInteger = (value, fallback) => {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
};

export const getListOptions = (query) => {
  const page = parsePositiveInteger(query.page, DEFAULT_PAGE);
  if (page === null) return { error: 'page must be a positive integer' };

  const requestedLimit = parsePositiveInteger(query.limit, DEFAULT_LIMIT);
  if (requestedLimit === null) return { error: 'limit must be a positive integer' };

  if (query.search !== undefined && typeof query.search !== 'string') {
    return { error: 'search must be a string' };
  }

  const search = query.search?.trim() ?? '';
  if (search.length > MAX_SEARCH_LENGTH) {
    return { error: `search must be at most ${MAX_SEARCH_LENGTH} characters` };
  }

  const limit = Math.min(requestedLimit, MAX_LIMIT);
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip)) return { error: 'page is too large' };

  return { page, limit, skip, search };
};

export const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const getPaginationMetadata = (page, limit, totalItems) => {
  const totalPages = Math.ceil(totalItems / limit);
  return {
    page,
    limit,
    totalItems,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
};
