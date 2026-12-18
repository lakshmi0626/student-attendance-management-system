/**
 * Reusable pagination, sorting, search normalization, and envelope helpers.
 */

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

/**
 * Parse and validate page, pageSize, sortBy, sortDir, and search query parameters.
 */
function parsePaginationQuery(query = {}, { allowedSorts = {}, defaultSort = 'id', defaultDir = 'DESC' } = {}) {
  const pageRaw = query.page === undefined || query.page === '' ? DEFAULT_PAGE : Number(query.page);
  const sizeRaw = query.pageSize === undefined || query.pageSize === '' ? DEFAULT_PAGE_SIZE : Number(query.pageSize);

  if (!Number.isInteger(pageRaw) || pageRaw < 1 || pageRaw > 10000) {
    return { error: 'Page must be a positive integer.' };
  }
  if (!Number.isInteger(sizeRaw) || sizeRaw < 1 || sizeRaw > MAX_PAGE_SIZE) {
    return { error: `pageSize must be an integer between 1 and ${MAX_PAGE_SIZE}.` };
  }

  const sortKey = query.sortBy ? String(query.sortBy).trim() : defaultSort;
  const sortColumn = allowedSorts[sortKey] || allowedSorts[defaultSort] || null;
  if (query.sortBy && !allowedSorts[sortKey]) {
    return { error: `Unsupported sort field "${sortKey}".` };
  }

  const rawDir = String(query.sortDir || defaultDir).trim().toUpperCase();
  if (rawDir !== 'ASC' && rawDir !== 'DESC') {
    return { error: 'sortDir must be ASC or DESC.' };
  }

  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';

  return {
    value: {
      page: pageRaw,
      pageSize: sizeRaw,
      offset: (pageRaw - 1) * sizeRaw,
      sortKey,
      sortColumn,
      sortDir: rawDir,
      search
    }
  };
}

/**
 * Build a standardized paginated response object.
 */
function buildPaginatedResponse(items, totalItems, { page, pageSize, sortKey, sortDir }, extra = {}) {
  const total = Math.max(0, Number(totalItems) || 0);
  const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
      sortBy: sortKey,
      sortDir
    },
    ...extra
  };
}

module.exports = {
  DEFAULT_PAGE,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  parsePaginationQuery,
  buildPaginatedResponse
};
