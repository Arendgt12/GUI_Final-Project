// ============================================================================
// ui.js — View Layer (Observer)
// ============================================================================

export function createUI(eventBus, dataService, rootEl) {
  const els = {
    tbody:           null,
    search:          null,
    filterDistrict:  null,
    filterPurpose:   null,
    filterYear:      null,
    resetBtn:        null,
    status:          null,
    statusText:      null,
    pageFirst:       null,
    pagePrev:        null,
    pageNext:        null,
    pageLast:        null,
    pageInfo:        null,
    sortHeaders:     null,

    detail:          null,
    detailClose:     null,
    detailYear:      null,
    detailMonth:     null,
    detailCountry:   null,
    detailDistrict:  null,
    detailPurpose:   null,
    detailArrivals:  null,
    detailStay:      null,
    detailId:        null,
  };

  const subscriptions = [];

  function formatNumber(n) {
    return Number(n).toLocaleString('en-US');
  }

  // -------------------------------------------------------------------------
  // RENDERERS
  // -------------------------------------------------------------------------

  function buildRowElement(row) {
    const tr = document.createElement('tr');
    tr.dataset.rowId = row.id;

    const cells = [
      { value: row.year },
      { value: row.month },
      { value: row.country },
      { value: row.district },
      { value: row.purpose, badge: true },
      { value: formatNumber(row.arrivals), num: true },
      { value: row.avgStayNights, num: true },
    ];

    for (const cell of cells) {
      const td = document.createElement('td');
      if (cell.num) td.className = 'num';
      if (cell.badge) {
        const span = document.createElement('span');
        span.className = 'purpose-badge';
        span.textContent = cell.value;
        td.appendChild(span);
      } else {
        td.textContent = cell.value;
      }
      tr.appendChild(td);
    }

    return tr;
  }

  function renderTable(visibleRows) {
    els.tbody.replaceChildren();

    if (visibleRows.length === 0) {
      const tr = document.createElement('tr');
      tr.className = 'empty-row';
      const td = document.createElement('td');
      td.colSpan = 7;
      td.textContent = 'No results match your search and filters.';
      tr.appendChild(td);
      els.tbody.appendChild(tr);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const row of visibleRows) {
      fragment.appendChild(buildRowElement(row));
    }
    els.tbody.appendChild(fragment);
  }

  function renderSortIndicators(sortColumn, sortDirection) {
    for (const th of els.sortHeaders) {
      th.classList.remove('is-sort-asc', 'is-sort-desc');
    }
    if (!sortColumn) return;
    for (const th of els.sortHeaders) {
      if (th.dataset.sortColumn === sortColumn) {
        th.classList.add(sortDirection === 'asc' ? 'is-sort-asc' : 'is-sort-desc');
        break;
      }
    }
  }

  function renderPagination(page, pageCount) {
    els.pageInfo.textContent = `Page ${page} of ${pageCount}`;
    els.pageFirst.disabled = page <= 1;
    els.pagePrev.disabled  = page <= 1;
    els.pageNext.disabled  = page >= pageCount;
    els.pageLast.disabled  = page >= pageCount;
  }

  function renderStatus(totalFiltered, totalAll, visibleCount) {
    els.status.classList.remove('is-error');
    let message;
    if (totalFiltered === totalAll) {
      message = `Showing ${formatNumber(visibleCount)} of ${formatNumber(totalAll)} rows`;
    } else {
      message = `Showing ${formatNumber(visibleCount)} of ${formatNumber(totalFiltered)} rows (filtered from ${formatNumber(totalAll)} total)`;
    }
    els.statusText.textContent = message;
  }

  function showStatus(message, opts = {}) {
    els.statusText.textContent = message;
    els.status.classList.toggle('is-error', Boolean(opts.error));
  }

  // ==========================================================================
  //  EXTRA CREDIT: Row Detail Modal
  // ==========================================================================

  function showDetail(row) {
    els.detailYear.textContent     = row.year;
    els.detailMonth.textContent    = row.month;
    els.detailCountry.textContent  = row.country;
    els.detailDistrict.textContent = row.district;
    els.detailPurpose.textContent  = row.purpose;
    els.detailArrivals.textContent = formatNumber(row.arrivals);
    els.detailStay.textContent     = `${row.avgStayNights} nights`;
    els.detailId.textContent       = row.id;

    els.detail.classList.add('is-visible');
    els.detail.setAttribute('aria-hidden', 'false');

    // Highlight matching row in table
    const selectedTr = els.tbody.querySelector(`[data-row-id="${row.id}"]`);
    if (selectedTr) selectedTr.classList.add('is-selected');
  }

  function hideDetail() {
    els.detail.classList.remove('is-visible');
    els.detail.setAttribute('aria-hidden', 'true');

    const selected = els.tbody.querySelector('.is-selected');
    if (selected) selected.classList.remove('is-selected');
  }

  // -------------------------------------------------------------------------
  // DOM EVENT HANDLERS
  // -------------------------------------------------------------------------

  function onSearchInput(domEvent) {
    dataService.setSearch(domEvent.target.value);
  }

  function onFilterChange(domEvent) {
    const role = domEvent.target.dataset.role;
    const keyMap = {
      'filter-district': 'district',
      'filter-purpose':  'purpose',
      'filter-year':     'year',
    };
    const key = keyMap[role];
    if (key) dataService.setFilter(key, domEvent.target.value);
  }

  function onSortHeaderClick(domEvent) {
    const th = domEvent.target.closest('[data-sort-column]');
    if (!th) return;
    dataService.setSort(th.dataset.sortColumn);
  }

  function onResetClick() {
    els.search.value         = '';
    els.filterDistrict.value = '';
    els.filterPurpose.value  = '';
    els.filterYear.value     = '';
    dataService.resetView();
  }

  let currentPage      = 1;
  let currentPageCount = 1;

  function onPageFirst() { dataService.setPage(1); }
  function onPagePrev()  { dataService.setPage(Math.max(1, currentPage - 1)); }
  function onPageNext()  { dataService.setPage(Math.min(currentPageCount, currentPage + 1)); }
  function onPageLast()  { dataService.setPage(currentPageCount); }

  // EXTRA CREDIT handlers
  function onRowClick(domEvent) {
    const tr = domEvent.target.closest('tr');
    if (!tr || tr.classList.contains('empty-row')) return;
    const id = Number(tr.dataset.rowId);
    dataService.selectRow(id);
  }

  function onDetailClose() {
    dataService.clearSelection();
  }

  function onDetailBackdropClick(domEvent) {
    if (domEvent.target === els.detail) {
      dataService.clearSelection();
    }
  }

  function onEscapeKey(domEvent) {
    if (domEvent.key === 'Escape' && els.detail.classList.contains('is-visible')) {
      dataService.clearSelection();
    }
  }

  // -------------------------------------------------------------------------
  // SUBSCRIPTION WIRING
  // -------------------------------------------------------------------------

  function subscribe(eventName, handler) {
    eventBus.on(eventName, handler);
    subscriptions.push({ event: eventName, handler });
  }

  function wireSubscriptions() {
    subscribe('data:loading', () => {
      showStatus('Loading tourism data…');
    });

    subscribe('data:loadFailed', ({ message }) => {
      showStatus(`Failed to load data: ${message}`, { error: true });
    });

    subscribe('view:changed', (payload) => {
      const { visibleRows, totalFiltered, totalAll, page, pageCount, sortColumn, sortDirection } = payload;
      renderTable(visibleRows);
      renderSortIndicators(sortColumn, sortDirection);
      renderPagination(page, pageCount);
      renderStatus(totalFiltered, totalAll, visibleRows.length);
      currentPage      = page;
      currentPageCount = pageCount;
    });

    // EXTRA CREDIT
    subscribe('row:selected',   ({ row }) => showDetail(row));
    subscribe('row:deselected', ()        => hideDetail());
  }

  // -------------------------------------------------------------------------
  // LIFECYCLE
  // -------------------------------------------------------------------------

  function mount() {
    els.tbody          = rootEl.querySelector('[data-role="tbody"]');
    els.search         = rootEl.querySelector('[data-role="search"]');
    els.filterDistrict = rootEl.querySelector('[data-role="filter-district"]');
    els.filterPurpose  = rootEl.querySelector('[data-role="filter-purpose"]');
    els.filterYear     = rootEl.querySelector('[data-role="filter-year"]');
    els.resetBtn       = rootEl.querySelector('[data-role="reset"]');
    els.status         = rootEl.querySelector('[data-role="status"]');
    els.statusText     = rootEl.querySelector('[data-role="status-text"]');
    els.pageFirst      = rootEl.querySelector('[data-role="page-first"]');
    els.pagePrev       = rootEl.querySelector('[data-role="page-prev"]');
    els.pageNext       = rootEl.querySelector('[data-role="page-next"]');
    els.pageLast       = rootEl.querySelector('[data-role="page-last"]');
    els.pageInfo       = rootEl.querySelector('[data-role="page-info"]');
    els.sortHeaders    = rootEl.querySelectorAll('[data-role="sort-header"]');

    els.detail         = rootEl.querySelector('[data-role="row-detail"]');
    els.detailClose    = rootEl.querySelector('[data-role="detail-close"]');
    els.detailYear     = rootEl.querySelector('[data-role="detail-year"]');
    els.detailMonth    = rootEl.querySelector('[data-role="detail-month"]');
    els.detailCountry  = rootEl.querySelector('[data-role="detail-country"]');
    els.detailDistrict = rootEl.querySelector('[data-role="detail-district"]');
    els.detailPurpose  = rootEl.querySelector('[data-role="detail-purpose"]');
    els.detailArrivals = rootEl.querySelector('[data-role="detail-arrivals"]');
    els.detailStay     = rootEl.querySelector('[data-role="detail-stay"]');
    els.detailId       = rootEl.querySelector('[data-role="detail-id"]');

    els.search.addEventListener('input',   onSearchInput);
    els.filterDistrict.addEventListener('change', onFilterChange);
    els.filterPurpose.addEventListener('change',  onFilterChange);
    els.filterYear.addEventListener('change',     onFilterChange);
    els.resetBtn.addEventListener('click', onResetClick);

    const thead = rootEl.querySelector('.data-table thead');
    thead.addEventListener('click', onSortHeaderClick);

    els.tbody.addEventListener('click', onRowClick);

    els.pageFirst.addEventListener('click', onPageFirst);
    els.pagePrev.addEventListener('click',  onPagePrev);
    els.pageNext.addEventListener('click',  onPageNext);
    els.pageLast.addEventListener('click',  onPageLast);

    els.detailClose.addEventListener('click', onDetailClose);
    els.detail.addEventListener('click',      onDetailBackdropClick);
    document.addEventListener('keydown',      onEscapeKey);

    wireSubscriptions();
  }

  function unmount() {
    els.search.removeEventListener('input',   onSearchInput);
    els.filterDistrict.removeEventListener('change', onFilterChange);
    els.filterPurpose.removeEventListener('change',  onFilterChange);
    els.filterYear.removeEventListener('change',     onFilterChange);
    els.resetBtn.removeEventListener('click', onResetClick);

    const thead = rootEl.querySelector('.data-table thead');
    thead.removeEventListener('click', onSortHeaderClick);

    els.tbody.removeEventListener('click', onRowClick);

    els.pageFirst.removeEventListener('click', onPageFirst);
    els.pagePrev.removeEventListener('click',  onPagePrev);
    els.pageNext.removeEventListener('click',  onPageNext);
    els.pageLast.removeEventListener('click',  onPageLast);

    els.detailClose.removeEventListener('click', onDetailClose);
    els.detail.removeEventListener('click',      onDetailBackdropClick);
    document.removeEventListener('keydown',      onEscapeKey);

    subscriptions.forEach(({ event, handler }) => eventBus.off(event, handler));
    subscriptions.length = 0;
  }

  return Object.freeze({ mount, unmount });
}
