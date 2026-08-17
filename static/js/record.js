// ── Strip stale filter params from URL immediately on load ─────
const _hadStaleFilter = (function () {
  const params = new URLSearchParams(window.location.search);
  const had = params.has('date') || params.has('voice_page') || params.has('url_page');
  params.delete('date');
  params.delete('voice_page');
  params.delete('url_page');
  const clean = params.toString();
  window.history.replaceState({}, '', window.location.pathname + (clean ? '?' + clean : ''));
  return had;
})();

// ── Tab switching ──────────────────────────────────────────────
const tabIndicator = document.getElementById('tabIndicator');
const tabBtns      = document.querySelectorAll('.tab-btn');
const tabContents  = document.querySelectorAll('.tab-content');

function setIndicator(btn) {
  if (!tabIndicator) return;
  tabIndicator.style.width = `${btn.offsetWidth}px`;
  tabIndicator.style.left  = `${btn.offsetLeft}px`;
}

if (tabBtns.length > 0) {
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      const target = document.getElementById(`tab-${btn.dataset.tab}`);
      if (target) target.classList.add('active');
      setIndicator(btn);

      // ── Always reset date filter and pagination on tab switch ──
      const df        = document.getElementById('dateFilter');
      const cf        = document.getElementById('clearFilter');
      const activeTab = btn.dataset.tab;
      const listEl    = document.getElementById(activeTab === 'voice' ? 'voiceList' : 'linkList');

      // Clear the date input UI
      if (df) df.value = '';
      if (cf) cf.style.display = 'none';

      // Always clean the URL
      const params = new URLSearchParams(window.location.search);
      params.delete('date');
      params.delete('voice_page');
      params.delete('url_page');
      window.history.replaceState({}, '', window.location.pathname + (params.toString() ? '?' + params.toString() : ''));

      // Fetch fresh unfiltered data for the switched tab
      if (listEl) {
        fetch(window.location.pathname + (params.toString() ? '?' + params.toString() : ''), {
          headers: { 'X-Tab': activeTab, 'X-Requested-With': 'XMLHttpRequest' }
        })
          .then(r => r.text())
          .then(html => {
            listEl.innerHTML = html;
            revealInjected(listEl);
            syncEmptyAndPagination(activeTab);
          })
          .catch(err => console.error('Tab reset error:', err));
      }
    });
  });

  window.addEventListener('load', () => {
    const activeBtn = document.querySelector('.tab-btn.active');
    if (activeBtn) setIndicator(activeBtn);

    // ── Reveal ALL fade-up elements on the page on initial load ──
    document.querySelectorAll('.fade-up').forEach((el, i) => {
      setTimeout(() => el.classList.add('visible'), i * 60);
    });

    // ── If page was rendered with stale filter params, re-fetch unfiltered data ──
    if (_hadStaleFilter) {
      ['voice', 'link'].forEach(tab => {
        const listEl = document.getElementById(tab === 'voice' ? 'voiceList' : 'linkList');
        if (!listEl) return;
        fetch(window.location.pathname, {
          headers: { 'X-Tab': tab, 'X-Requested-With': 'XMLHttpRequest' }
        })
          .then(r => r.text())
          .then(html => {
            listEl.innerHTML = html;
            revealInjected(listEl);
            syncEmptyAndPagination(tab);
          })
          .catch(err => console.error('Stale filter reset error:', err));
      });
    } else {
      syncEmptyAndPagination('voice');
      syncEmptyAndPagination('link');
    }
  });
}

// ── Sync count, pagination, and empty states ───────────────────
function syncEmptyAndPagination(tab) {
  const listEl      = document.getElementById(tab === 'voice' ? 'voiceList' : 'linkList');
  const filterEmpty = document.getElementById(tab === 'voice' ? 'voiceFilterEmpty' : 'linkFilterEmpty');
  const staticEmpty = document.getElementById(tab === 'voice' ? 'voiceEmpty' : 'linkEmpty');
  const tabContent  = document.getElementById(`tab-${tab}`);
  const countId     = tab === 'voice' ? 'voiceCount' : 'linkCount';

  if (!listEl || !tabContent) return;

  const df         = document.getElementById('dateFilter');
  const isFiltered = df && df.value;

  // Read total from the data-total wrapper injected by Django
  const wrapper    = listEl.querySelector('[data-total]');
  const total      = wrapper ? parseInt(wrapper.dataset.total, 10) : 0;
  const items      = listEl.querySelectorAll('.record-item');
  const hasItems   = items.length > 0;

  // ── Update count ──
  const countWrapper = tabContent.querySelector('.record-count');
  if (countWrapper) {
    if (total > 0) {
      const plural = total === 1 ? '' : 's';
      const suffix = isFiltered ? ' on this date' : '';
      countWrapper.innerHTML     = `<span id="${countId}">${total}</span> scan${plural} found${suffix}`;
      countWrapper.style.display = '';
    } else {
      countWrapper.style.display = 'none';
    }
  }

  // ── Pagination ──
  const pagination = listEl.querySelector('.pagination-bar');
  if (pagination) {
    pagination.style.display = hasItems ? '' : 'none';
  }

  // ── Empty states ──
  if (filterEmpty) {
    filterEmpty.style.display = (isFiltered && !hasItems) ? 'flex' : 'none';
  }
  if (staticEmpty) {
    staticEmpty.style.display = (!isFiltered && !hasItems) ? 'flex' : 'none';
  }
}

// ── Date filter ────────────────────────────────────────────────
const dateFilter  = document.getElementById('dateFilter');
const clearFilter = document.getElementById('clearFilter');

if (dateFilter) {
  dateFilter.addEventListener('change', () => {
    const date      = dateFilter.value;
    const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab || 'voice';
    const listEl    = document.getElementById(activeTab === 'voice' ? 'voiceList' : 'linkList');

    clearFilter.style.display = date ? 'inline-flex' : 'none';

    const params = new URLSearchParams(window.location.search);
    if (date) params.set('date', date);
    else       params.delete('date');
    params.delete('voice_page');
    params.delete('url_page');

    if (listEl) {
      fetch(window.location.pathname + '?' + params.toString(), {
        headers: { 'X-Tab': activeTab, 'X-Requested-With': 'XMLHttpRequest' }
      })
        .then(r => r.text())
        .then(html => {
          listEl.innerHTML = html;
          revealInjected(listEl);
          window.history.replaceState({}, '', window.location.pathname + '?' + params.toString());
          syncEmptyAndPagination(activeTab);
        })
        .catch(err => console.error('Filter error:', err));
    }
  });
}

if (clearFilter) {
  clearFilter.addEventListener('click', () => {
    dateFilter.value = '';
    clearFilter.style.display = 'none';
    dateFilter.dispatchEvent(new Event('change'));
  });
}

// ── Reveal injected fade-up elements ──────────────────────────
function revealInjected(container) {
  container.querySelectorAll('.fade-up').forEach((el, i) => {
    setTimeout(() => el.classList.add('visible'), i * 80);
  });
}

// ── AJAX Pagination ────────────────────────────────────────────
document.addEventListener('click', function (e) {
  const btn = e.target.closest('.page-btn');
  if (!btn) return;

  e.preventDefault();
  e.stopPropagation();

  if (btn.hasAttribute('disabled') || !btn.dataset.page) return;

  const bar    = btn.closest('.pagination-bar');
  if (!bar) return;

  const tab      = bar.dataset.tab;
  const paramKey = tab === 'voice' ? 'voice_page' : 'url_page';
  const listEl   = document.getElementById(tab === 'voice' ? 'voiceList' : 'linkList');
  if (!listEl) return;

  const params = new URLSearchParams(window.location.search);
  params.set(paramKey, btn.dataset.page);
  const currentDate = dateFilter ? dateFilter.value : '';
  if (currentDate) params.set('date', currentDate);
  else             params.delete('date');

  fetch(window.location.pathname + '?' + params.toString(), {
    headers: { 'X-Tab': tab, 'X-Requested-With': 'XMLHttpRequest' }
  })
    .then(r => {
      if (!r.ok) throw new Error(`Server error: ${r.status}`);
      return r.text();
    })
    .then(html => {
      listEl.innerHTML = html;
      revealInjected(listEl);
      syncEmptyAndPagination(tab);
    })
    .catch(err => console.error('Pagination error:', err));
});