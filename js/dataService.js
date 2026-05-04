// ============================================================================
// dataService.js — Data / Logic Layer (Subject)
// ============================================================================

const PAGE_SIZE = 20;

export function createDataService(eventBus, dataUrl) {
  if (!eventBus || typeof eventBus.emit !== 'function') {
    throw new TypeError('createDataService requires an event bus.');
  }
  if (typeof dataUrl !== 'string') {
    throw new TypeError('createDataService requires a dataUrl string.');
  }

  let state = createInitialState();

  function createInitialState() {
    return {
      status: 'idle',
      allRows: [],
      view: {
        searchTerm: '',
        filters: {
          district: '',
          purpose: '',
          year: '',
        },
        sortColumn: null,
        sortDirection: 'asc',
        page: 1,
        pageSize: PAGE_SIZE,
      },
      selectedRowId: null,
    };
  }

  // -------------------------------------------------------------------------
  // Pure helpers
  // -------------------------------------------------------------------------

  function applySearch(rows, searchTerm) {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter(row => row.country.toLowerCase().includes(term));
  }

  function applyFilters(rows, filters) {
    return rows.filter(row => {
      if (filters.district && row.district !== filters.district) return false;
      if (filters.purpose  && row.purpose  !== filters.purpose)  return false;
      if (filters.year     && String(row.year) !== filters.year)  return false;
      return true;
    });
  }

  const MONTH_ORDER = {
    January: 1, February: 2, March: 3, April: 4, May: 5, June: 6,
    July: 7, August: 8, September: 9, October: 10, November: 11, December: 12,
  };

  function applySort(rows, sortColumn, sortDirection) {
    if (!sortColumn) return rows;
    const clone = rows.slice();
    clone.sort((a, b) => {
      let aVal = a[sortColumn];
      let bVal = b[sortColumn];
      let cmp;
      if (sortColumn === 'month') {
        cmp = MONTH_ORDER[aVal] - MONTH_ORDER[bVal];
      } else if (typeof aVal === 'number' && typeof bVal === 'number') {
        cmp = aVal - bVal;
      } else {
        cmp = String(aVal).localeCompare(String(bVal));
      }
      return sortDirection === 'desc' ? -cmp : cmp;
    });
    return clone;
  }

  function applyPagination(rows, page, pageSize) {
    const startIndex = (page - 1) * pageSize;
    return rows.slice(startIndex, startIndex + pageSize);
  }

  function computePageCount(rowCount, pageSize) {
    return Math.max(1, Math.ceil(rowCount / pageSize));
  }

  function clampPage(page, pageCount) {
    return Math.min(pageCount, Math.max(1, page));
  }

  // -------------------------------------------------------------------------
  // Core computation
  // -------------------------------------------------------------------------

  function recomputeAndEmit() {
    if (state.status !== 'ready') return;

    const searched      = applySearch(state.allRows, state.view.searchTerm);
    const filtered      = applyFilters(searched, state.view.filters);
    const totalFiltered = filtered.length;
    const pageCount     = computePageCount(totalFiltered, state.view.pageSize);
    state.view.page     = clampPage(state.view.page, pageCount);
    const sorted        = applySort(filtered, state.view.sortColumn, state.view.sortDirection);
    const paginated     = applyPagination(sorted, state.view.page, state.view.pageSize);

    eventBus.emit('view:changed', {
      visibleRows:   paginated,
      totalAll:      state.allRows.length,
      totalFiltered,
      page:          state.view.page,
      pageCount,
      pageSize:      state.view.pageSize,
      sortColumn:    state.view.sortColumn,
      sortDirection: state.view.sortDirection,
    });
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  async function load() {
    state.status = 'loading';
    eventBus.emit('data:loading', null);
    try {
      const response = await fetch(dataUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      state.allRows = data;
      state.status  = 'ready';
      eventBus.emit('data:loaded', { totalAll: state.allRows.length });
      recomputeAndEmit();
    } catch (err) {
      state.status = 'error';
      eventBus.emit('data:loadFailed', { message: err.message });
    }
  }

  function setSearch(term) {
    state.view.searchTerm = String(term);
    state.view.page = 1;
    recomputeAndEmit();
  }

  function setFilter(key, value) {
    if (!['district', 'purpose', 'year'].includes(key)) {
      throw new TypeError(`Unknown filter key: ${key}`);
    }
    state.view.filters[key] = String(value);
    state.view.page = 1;
    recomputeAndEmit();
  }

  function setSort(column) {
    if (state.view.sortColumn === column) {
      state.view.sortDirection = state.view.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      state.view.sortColumn    = column;
      state.view.sortDirection = 'asc';
    }
    recomputeAndEmit();
  }

  function setPage(page) {
    state.view.page = Number(page) || 1;
    recomputeAndEmit();
  }

  function resetView() {
    state.view = {
      searchTerm: '',
      filters: { district: '', purpose: '', year: '' },
      sortColumn: null,
      sortDirection: 'asc',
      page: 1,
      pageSize: PAGE_SIZE,
    };
    recomputeAndEmit();
  }

  // ==========================================================================
  //  EXTRA CREDIT: Row Selection
  // ==========================================================================

  function selectRow(id) {
    const numId = Number(id);
    const row = state.allRows.find(r => r.id === numId);
    if (!row) return;
    state.selectedRowId = numId;
    eventBus.emit('row:selected', { row });
  }

  function clearSelection() {
    if (state.selectedRowId === null) return;
    state.selectedRowId = null;
    eventBus.emit('row:deselected', null);
  }

  return Object.freeze({
    load,
    setSearch,
    setFilter,
    setSort,
    setPage,
    resetView,
    selectRow,
    clearSelection,
  });
}
