import {
  addDaysToKey,
  computeBudgetSnapshot,
  createDefaultState,
  formatMoney,
  formatShortDate,
  getSharedLabel,
  normalizeState,
  parseQuickInput,
  PERSON_PALETTE,
  roundMoney,
  simulateWhatIf,
  toLocalDateKey,
} from './engine.js';
import { iconCheck, iconForBill, iconTrash } from './icons.js';
import { createLandscapeSvg, resolveLandscapeMood } from './landscape.js';

const STORAGE_KEY = 'survive_budget_v1';

let state = loadState();
let selectedWho = state.settings.defaultWho || 'gf';
let selectedCat = 'meal';
let manualWhoChosen = false;
let manualCatChosen = false;
let lastAnimatedHeroAmount = null;
let lastNewEntryId = null;
let pendingWhatIfExpense = null;
let undoSnapshot = null;
let undoTimer = null;

const els = {
  cycleBadge: document.getElementById('cycle-badge'),
  modeSwitch: document.querySelector('.mode-switch'),
  modeSmoothBtn: document.getElementById('mode-smooth-btn'),
  modeStrictBtn: document.getElementById('mode-strict-btn'),
  bottomNav: document.querySelector('.bottom-nav'),

  heroLandscapeHost: document.getElementById('hero-landscape-host'),
  heroStatusText: document.getElementById('hero-status-text'),
  heroAmount: document.getElementById('hero-amount'),
  heroSubtext: document.getElementById('hero-subtext'),
  metricCash: document.getElementById('metric-cash'),
  metricBills: document.getElementById('metric-bills'),
  metricVault: document.getElementById('metric-vault'),
  extraBanner: document.getElementById('extra-banner'),
  floorPersonLabel: document.getElementById('floor-person-label'),
  gfFloorLeft: document.getElementById('gf-floor-left'),
  trueExtraVal: document.getElementById('true-extra-val'),
  shortfallBanner: document.getElementById('shortfall-banner'),
  sweepBtn: document.getElementById('sweep-btn'),
  sweepBtnText: document.getElementById('sweep-btn-text'),

  paydayRecapCard: document.getElementById('payday-recap-card'),
  recapDatesBadge: document.getElementById('recap-dates-badge'),
  recapSpent: document.getElementById('recap-spent'),
  recapLeftover: document.getElementById('recap-leftover'),
  recapVault: document.getElementById('recap-vault'),
  recapSplitLine: document.getElementById('recap-split-line'),
  recapRolloverBtn: document.getElementById('recap-rollover-btn'),

  quickForm: document.getElementById('quick-form'),
  whoPills: document.getElementById('who-pills'),
  quickInput: document.getElementById('quick-input'),
  whatifBtn: document.getElementById('whatif-btn'),
  addExpenseBtn: document.getElementById('add-expense-btn'),
  addBtnLabel: document.getElementById('add-btn-label'),
  formError: document.getElementById('form-error'),
  vaultSpendRow: document.getElementById('vault-spend-row'),
  useVaultCheck: document.getElementById('use-vault-check'),
  vaultAvailInline: document.getElementById('vault-avail-inline'),

  todayList: document.getElementById('today-list'),
  todayEmpty: document.getElementById('today-empty'),
  todaySpentBadge: document.getElementById('today-spent-badge'),
  historyDetails: document.getElementById('history-details'),
  historyCount: document.getElementById('history-count'),
  historyList: document.getElementById('history-list'),

  weeksList: document.getElementById('weeks-list'),
  billsList: document.getElementById('bills-list'),
  billsEmpty: document.getElementById('bills-empty'),
  addBillBtn: document.getElementById('add-bill-btn'),
  openCycleBtn: document.getElementById('open-cycle-btn'),

  splitTotalBadge: document.getElementById('split-total-badge'),
  editPeopleBtn: document.getElementById('edit-people-btn'),
  splitBar: document.getElementById('split-bar'),
  splitLegend: document.getElementById('split-legend'),

  vaultCard: document.getElementById('vault-card'),
  vaultLandscapeSlot: document.getElementById('vault-landscape-slot'),
  vaultBigVal: document.getElementById('vault-big-val'),
  vaultDepositBtn: document.getElementById('vault-deposit-btn'),
  vaultReleaseBtn: document.getElementById('vault-release-btn'),

  settingsForm: document.getElementById('settings-form'),
  protectedPersonSelect: document.getElementById('protected-person-select'),
  gfFloorInput: document.getElementById('gf-floor-input'),
  modeExplainText: document.getElementById('mode-explain-text'),
  skyMoodSelect: document.getElementById('sky-mood-select'),
  startCycleBtn: document.getElementById('start-cycle-btn'),
  finishCycleBtn: document.getElementById('finish-cycle-btn'),
  exportBtn: document.getElementById('export-btn'),
  importFile: document.getElementById('import-file'),
  offlineStatusText: document.getElementById('offline-status-text'),

  undoToast: document.getElementById('undo-toast'),
  undoToastText: document.getElementById('undo-toast-text'),
  undoToastBtn: document.getElementById('undo-toast-btn'),

  editEntryDialog: document.getElementById('edit-entry-dialog'),
  editEntryForm: document.getElementById('edit-entry-form'),
  editEntryId: document.getElementById('edit-entry-id'),
  editEntryKind: document.getElementById('edit-entry-kind'),
  editEntryAmount: document.getElementById('edit-entry-amount'),
  editEntryNote: document.getElementById('edit-entry-note'),
  editExpenseFields: document.getElementById('edit-expense-fields'),
  editIncomeFields: document.getElementById('edit-income-fields'),
  editEntryWho: document.getElementById('edit-entry-who'),
  editEntryCat: document.getElementById('edit-entry-cat'),
  editEntryDest: document.getElementById('edit-entry-dest'),
  editEntryDeleteBtn: document.getElementById('edit-entry-delete-btn'),

  peopleDialog: document.getElementById('people-dialog'),
  peopleEditorList: document.getElementById('people-editor-list'),
  addPersonForm: document.getElementById('add-person-form'),
  newPersonName: document.getElementById('new-person-name'),

  whatifDialog: document.getElementById('whatif-dialog'),
  whatifHeadline: document.getElementById('whatif-headline'),
  whatifTodayAfter: document.getElementById('whatif-today-after'),
  whatifTomorrowShift: document.getElementById('whatif-tomorrow-shift'),
  whatifWarning: document.getElementById('whatif-warning'),
  whatifCommitBtn: document.getElementById('whatif-commit-btn'),

  billDialog: document.getElementById('bill-dialog'),
  billDialogTitle: document.getElementById('bill-dialog-title'),
  billForm: document.getElementById('bill-form'),
  billId: document.getElementById('bill-id'),
  billName: document.getElementById('bill-name'),
  billAmount: document.getElementById('bill-amount'),
  billWeek: document.getElementById('bill-week'),
  billPaid: document.getElementById('bill-paid'),
  billDeleteBtn: document.getElementById('bill-delete-btn'),

  incomeDialog: document.getElementById('income-dialog'),
  incomeSummary: document.getElementById('income-summary'),
  incomeAmount: document.getElementById('income-amount'),
  incomeNote: document.getElementById('income-note'),
  incomeToDailyBtn: document.getElementById('income-to-daily-btn'),
  incomeToVaultBtn: document.getElementById('income-to-vault-btn'),

  cycleDialog: document.getElementById('cycle-dialog'),
  cycleForm: document.getElementById('cycle-form'),
  cycleCash: document.getElementById('cycle-cash'),
  cycleDays: document.getElementById('cycle-days'),
  cycleRolloverRow: document.getElementById('cycle-rollover-row'),
  cycleRolloverVault: document.getElementById('cycle-rollover-vault'),
  cycleLeftoverInline: document.getElementById('cycle-leftover-inline'),
  cycleClearLogs: document.getElementById('cycle-clear-logs'),

  vaultMoveDialog: document.getElementById('vault-move-dialog'),
  vaultMoveForm: document.getElementById('vault-move-form'),
  vaultMoveAmount: document.getElementById('vault-move-amount'),
};

// Mount signature Living Landscape SVGs once into hero & vault hosts
els.heroLandscapeHost.prepend(createLandscapeSvg('hero'));
els.vaultLandscapeSlot.appendChild(createLandscapeSvg('vault'));

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function parsePositiveAmount(str) {
  const num = roundMoney(parseFloat(String(str).replace(/[^0-9.-]/g, '')));
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function haptic(ms = 10) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore on platforms without Vibration API
  }
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Smooth 400ms balance counting animation.
 */
function animateBalance(el, targetValue, currency) {
  const from = lastAnimatedHeroAmount;
  lastAnimatedHeroAmount = targetValue;

  if (from === null || from === targetValue || prefersReducedMotion()) {
    el.textContent = formatMoney(targetValue, currency);
    return;
  }

  const duration = 400;
  const startTime = performance.now();

  const frame = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const current = from + (targetValue - from) * eased;
    el.textContent = formatMoney(current, currency);
    if (t < 1) {
      requestAnimationFrame(frame);
    } else {
      el.textContent = formatMoney(targetValue, currency);
    }
  };
  requestAnimationFrame(frame);
}

/**
 * 300ms Add Expense -> Checkmark button feedback.
 */
function flashAddedButton() {
  els.addExpenseBtn.classList.add('is-added');
  const check = iconCheck();
  check.classList.add('btn-icon-inline');
  const label = document.createElement('span');
  label.textContent = 'Added';
  els.addExpenseBtn.replaceChildren(check, label);

  setTimeout(() => {
    els.addExpenseBtn.classList.remove('is-added');
    const span = document.createElement('span');
    span.id = 'add-btn-label';
    span.textContent = '+ Add expense';
    els.addBtnLabel = span;
    els.addExpenseBtn.replaceChildren(span);
  }, 650);
}

/**
 * 450ms Vault glow when depositing.
 */
function flashVaultGlow() {
  els.vaultBigVal.classList.remove('is-glowing');
  void els.vaultBigVal.offsetWidth;
  els.vaultBigVal.classList.add('is-glowing');
}

// Top-layer dialog exit fallback (per Modern Web Guidance)
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
}

async function closeTopLayer(dialog) {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 500)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

function setTab(tabName, index = 0) {
  haptic(8);
  els.bottomNav.style.setProperty('--active-tab', String(index));
  for (const panel of document.querySelectorAll('.tab-panel')) {
    panel.hidden = panel.id !== `panel-${tabName}`;
  }
  for (const btn of document.querySelectorAll('.nav-btn')) {
    if (btn.dataset.tab === tabName) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  }
}

function getWhoOptions() {
  const people = state.settings.people || [];
  const opts = people.map((p) => ({ id: p.id, name: p.name }));
  if (people.length >= 2) {
    opts.push({ id: 'both', name: getSharedLabel(people.length) });
  }
  return opts;
}

function getWhoLabel(whoId) {
  const people = state.settings.people || [];
  const found = people.find((p) => p.id === whoId);
  if (found) return found.name;
  return getSharedLabel(people.length);
}

function renderWhoPills() {
  const opts = getWhoOptions();
  if (!opts.some((o) => o.id === selectedWho)) {
    selectedWho = opts[0]?.id || 'both';
  }
  const buttons = opts.map((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pill who-pill';
    btn.dataset.who = opt.id;
    btn.setAttribute('aria-pressed', String(opt.id === selectedWho));
    btn.textContent = opt.name;
    btn.addEventListener('click', () => {
      haptic(6);
      selectedWho = opt.id;
      manualWhoChosen = true;
      state.settings.defaultWho = selectedWho;
      saveState();
      syncQuickPills();
    });
    return btn;
  });
  els.whoPills.replaceChildren(...buttons);
}

function syncQuickPills() {
  for (const btn of document.querySelectorAll('.who-pill')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.who === selectedWho));
  }
  for (const btn of document.querySelectorAll('.cat-pill')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.cat === selectedCat));
  }
}

function render() {
  const todayKey = toLocalDateKey();
  const snap = computeBudgetSnapshot(state, todayKey);
  const c = state.currency;

  // Header
  els.cycleBadge.textContent = snap.cycleEnded ? 'Payday!' : `${snap.daysLeft} days left`;
  els.modeSwitch.dataset.mode = snap.overspendMode;
  els.modeSmoothBtn.setAttribute('aria-pressed', String(snap.overspendMode === 'smooth'));
  els.modeStrictBtn.setAttribute('aria-pressed', String(snap.overspendMode === 'strict'));

  // Living Landscape Mood
  const mood = resolveLandscapeMood(snap, state.settings.landscapeMood);
  els.heroLandscapeHost.dataset.mood = mood;
  els.vaultCard.dataset.mood = mood;

  let statusText = 'On track';
  if (mood === 'overspending') {
    statusText = snap.shortfall > 0 ? 'Bills short' : `Over ${formatMoney(snap.overToday, c)}`;
  } else if (mood === 'low-balance') {
    statusText = 'Low balance';
  } else if (mood === 'approaching') {
    statusText = 'Approaching limit';
  } else if (mood === 'night') {
    statusText = 'Calm night';
  }

  els.heroStatusText.textContent = statusText;
  animateBalance(els.heroAmount, snap.remainingToday, c);

  const daysText = snap.cycleEnded ? 'Payday reached' : `${snap.daysLeft} days left`;
  const tomorrowText = snap.daysRemainingAfterToday > 0
    ? `Tomorrow ${formatMoney(snap.tomorrowLimit, c)}`
    : 'Last day of cycle';
  els.heroSubtext.textContent = `${daysText} · ${tomorrowText}`;

  els.metricCash.textContent = formatMoney(snap.cashInHand, c);
  els.metricBills.textContent = formatMoney(snap.unpaidBillsTotal, c);
  els.metricVault.textContent = formatMoney(snap.vaultBalance, c);

  if (snap.gfMealFloor > 0) {
    els.extraBanner.hidden = false;
    els.floorPersonLabel.textContent = snap.protectedPersonName;
    els.gfFloorLeft.textContent = formatMoney(snap.protectedGfFoodRemaining, c);
    els.trueExtraVal.textContent = formatMoney(snap.trueExtraMoney, c);
  } else {
    els.extraBanner.hidden = true;
  }

  if (snap.shortfall > 0) {
    els.shortfallBanner.hidden = false;
    els.shortfallBanner.textContent = `Warning: Cash is ${formatMoney(snap.shortfall, c)} short of covering unpaid bills.`;
  } else {
    els.shortfallBanner.hidden = true;
  }

  // Option 2: Sweep today's leftover savings to Vault
  if (!snap.cycleEnded && snap.sweepableToday >= 0.25) {
    els.sweepBtn.hidden = false;
    els.sweepBtnText.textContent = `Sweep ${formatMoney(snap.sweepableToday, c)} saved today → Vault`;
  } else {
    els.sweepBtn.hidden = true;
  }

  // Option 5: Payday Recap banner when cycle reaches payday
  if (snap.cycleEnded) {
    els.paydayRecapCard.hidden = false;
    els.recapDatesBadge.textContent = `${formatShortDate(state.cycle.startDate)} – ${formatShortDate(state.cycle.paydayDate)}`;
    els.recapSpent.textContent = formatMoney(snap.totalAllExpenses, c);
    els.recapLeftover.textContent = formatMoney(Math.max(0, snap.cashInHand), c);
    els.recapVault.textContent = formatMoney(snap.vaultBalance, c);
    const splitSummary = snap.splitBreakdown.map((s) => `${s.name} ${formatMoney(s.amount, c)}`).join(' · ');
    els.recapSplitLine.textContent = `${splitSummary} · Paid bills ${formatMoney(snap.paidBillsTotal, c)}`;
  } else {
    els.paydayRecapCard.hidden = true;
  }

  if (snap.vaultBalance > 0 && selectedCat === 'emergency') {
    els.vaultSpendRow.hidden = false;
    els.vaultAvailInline.textContent = formatMoney(snap.vaultBalance, c);
  } else {
    els.vaultSpendRow.hidden = true;
    els.useVaultCheck.checked = false;
  }

  renderWhoPills();
  syncQuickPills();
  renderLogs(snap, todayKey, c);
  renderWeeks(snap, c);
  renderBills(c);
  renderSplitAndVault(snap, c);
}

function showUndoToast(label, snapshotState) {
  undoSnapshot = snapshotState;
  els.undoToastText.textContent = label;
  els.undoToast.hidden = false;
  if (undoTimer) clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    els.undoToast.hidden = true;
    undoSnapshot = null;
  }, 3500);
}

function deleteEntryWithUndo(item, kind) {
  const previous = structuredClone(state);
  if (kind === 'income') {
    if (item.destination === 'vault') {
      state.vaultBalance = Math.max(0, roundMoney(state.vaultBalance - item.amount));
    }
    state.incomes = state.incomes.filter((i) => i.id !== item.id);
  } else if (kind === 'sweep') {
    state.vaultBalance = Math.max(0, roundMoney(state.vaultBalance - item.amount));
    state.sweeps = (state.sweeps || []).filter((s) => s.id !== item.id);
  } else {
    if (item.fromVault) {
      state.vaultBalance = roundMoney(state.vaultBalance + item.amount);
    }
    state.expenses = state.expenses.filter((e) => e.id !== item.id);
  }
  saveState();
  render();
  showUndoToast(`Removed "${item.note}"`, previous);
}

function openEditEntryDialog(item, kind) {
  els.editEntryId.value = item.id;
  els.editEntryKind.value = kind;
  els.editEntryAmount.value = item.amount.toFixed(2);
  els.editEntryNote.value = item.note;

  if (kind === 'expense') {
    els.editExpenseFields.hidden = false;
    els.editIncomeFields.hidden = true;
    const opts = getWhoOptions().map((o) => {
      const optEl = document.createElement('option');
      optEl.value = o.id;
      optEl.textContent = o.name;
      return optEl;
    });
    els.editEntryWho.replaceChildren(...opts);
    els.editEntryWho.value = getWhoOptions().some((o) => o.id === item.who) ? item.who : (getWhoOptions()[0]?.id || 'both');
    els.editEntryCat.value = item.category;
  } else {
    els.editExpenseFields.hidden = true;
    els.editIncomeFields.hidden = false;
    els.editEntryDest.value = item.destination;
  }

  els.editEntryDialog.showModal();
}

function createEntryRow(item, kind, currency) {
  const li = document.createElement('li');
  li.className = 'entry-item';
  if (item.id === lastNewEntryId) {
    li.classList.add('is-new');
  }

  const main = document.createElement('div');
  main.className = kind === 'sweep' ? 'entry-main' : 'entry-main is-editable';

  if (kind !== 'sweep') {
    main.setAttribute('role', 'button');
    main.setAttribute('tabindex', '0');
    main.setAttribute('aria-label', `Edit ${item.note}`);
    main.addEventListener('click', () => openEditEntryDialog(item, kind));
    main.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openEditEntryDialog(item, kind);
      }
    });
  }

  const title = document.createElement('span');
  title.className = 'entry-title';
  title.textContent = item.note;

  const meta = document.createElement('span');
  meta.className = 'entry-meta';
  if (kind === 'income') {
    const destLabel = item.destination === 'vault' ? 'Vault' : 'Daily';
    meta.textContent = `${formatShortDate(item.date)} · Extra income · ${destLabel}`;
  } else if (kind === 'sweep') {
    meta.textContent = `${formatShortDate(item.date)} · Daily savings → Vault`;
  } else {
    const whoLabel = getWhoLabel(item.who);
    const vaultTag = item.fromVault ? ' · Paid from Vault' : '';
    meta.textContent = `${formatShortDate(item.date)} · ${item.category} · ${whoLabel}${vaultTag}`;
  }

  main.append(title, meta);

  const right = document.createElement('div');
  right.className = 'entry-right';

  const amt = document.createElement('span');
  amt.className = kind === 'income' ? 'entry-amt income' : 'entry-amt';
  amt.textContent = kind === 'income' ? `+${formatMoney(item.amount, currency)}` : `-${formatMoney(item.amount, currency)}`;

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'btn-icon';
  delBtn.setAttribute('aria-label', `Delete ${item.note}`);
  delBtn.appendChild(iconTrash());
  delBtn.addEventListener('click', () => {
    haptic(8);
    deleteEntryWithUndo(item, kind);
  });

  right.append(amt, delBtn);
  li.append(main, right);
  return li;
}

function renderLogs(snap, todayKey, c) {
  els.todaySpentBadge.textContent = `${formatMoney(snap.cashSpentToday, c)} spent`;

  const allCombined = [
    ...state.expenses.map((e) => ({ kind: 'expense', item: e })),
    ...state.incomes.map((i) => ({ kind: 'income', item: i })),
    ...(state.sweeps || []).map((s) => ({ kind: 'sweep', item: s })),
  ].toSorted((a, b) => b.item.createdAt - a.item.createdAt);

  const todayRows = allCombined.filter((r) => r.item.date === todayKey);
  const earlierRows = allCombined.filter((r) => r.item.date !== todayKey);

  els.todayList.replaceChildren(...todayRows.map((r) => createEntryRow(r.item, r.kind, c)));
  els.todayEmpty.hidden = todayRows.length > 0;

  els.historyCount.textContent = String(earlierRows.length);
  els.historyList.replaceChildren(...earlierRows.map((r) => createEntryRow(r.item, r.kind, c)));
  els.historyDetails.hidden = earlierRows.length === 0;
  lastNewEntryId = null;
}

function renderWeeks(snap, c) {
  const cards = snap.weeks.map((w) => {
    const card = document.createElement('div');
    card.className = 'week-card';
    card.dataset.status = w.status;

    const info = document.createElement('div');
    info.className = 'week-info';

    const title = document.createElement('span');
    title.className = 'week-title';
    title.textContent = w.status === 'current' ? `${w.label} – Now` : w.label;

    const sub = document.createElement('span');
    sub.className = 'week-sub';
    sub.textContent = w.billsTotal > 0
      ? `${w.rangeLabel} · Bills ${formatMoney(w.billsTotal, c)} + Living ${formatMoney(w.livingAmount, c)}`
      : w.rangeLabel;

    info.append(title, sub);

    const total = document.createElement('div');
    total.className = 'week-total';
    total.textContent = formatMoney(w.totalNeeded, c);

    card.append(info, total);
    return card;
  });

  els.weeksList.replaceChildren(...cards);
}

function renderBills(c) {
  els.billsEmpty.hidden = state.bills.length > 0;

  const rows = state.bills.map((bill) => {
    const li = document.createElement('li');
    li.className = bill.paid ? 'bill-item is-paid' : 'bill-item';

    const left = document.createElement('div');
    left.className = 'bill-left';
    left.setAttribute('role', 'button');
    left.setAttribute('tabindex', '0');
    left.setAttribute('aria-label', `Edit ${bill.name} bill`);
    left.addEventListener('click', () => openBillDialog(bill));
    left.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openBillDialog(bill);
      }
    });

    const badge = document.createElement('span');
    badge.className = 'bill-badge';
    badge.appendChild(iconForBill(bill.name));

    const main = document.createElement('div');
    main.className = 'entry-main';

    const title = document.createElement('span');
    title.className = 'entry-title';
    title.textContent = bill.name;

    const meta = document.createElement('span');
    meta.className = 'entry-meta';
    meta.textContent = `Week ${bill.weekIndex + 1} · ${bill.paid ? 'Paid & locked' : 'Reserved estimate'}`;

    main.append(title, meta);
    left.append(badge, main);

    const right = document.createElement('div');
    right.className = 'bill-actions';

    const amt = document.createElement('span');
    amt.className = 'entry-amt';
    amt.textContent = formatMoney(bill.amount, c);

    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    lockBtn.className = 'bill-lock-btn';
    lockBtn.setAttribute('aria-pressed', String(bill.paid));
    if (bill.paid) {
      const ck = iconCheck();
      ck.classList.add('btn-icon-inline');
      const txt = document.createElement('span');
      txt.textContent = 'Paid';
      lockBtn.replaceChildren(ck, txt);
    } else {
      lockBtn.textContent = 'Mark paid';
    }
    lockBtn.addEventListener('click', () => {
      haptic(12);
      bill.paid = !bill.paid;
      bill.locked = bill.paid;
      saveState();
      render();
    });

    right.append(amt, lockBtn);
    li.append(left, right);
    return li;
  });

  els.billsList.replaceChildren(...rows);
}

function renderSplitAndVault(snap, c) {
  const total = snap.totalAllExpenses;
  els.splitTotalBadge.textContent = `${formatMoney(total, c)} total`;

  const segs = snap.splitBreakdown.map((item) => {
    const seg = document.createElement('div');
    seg.className = 'split-seg';
    seg.style.backgroundColor = item.color;
    seg.style.width = total > 0 ? `${((item.amount / total) * 100).toFixed(1)}%` : '0%';
    return seg;
  });
  els.splitBar.replaceChildren(...segs);

  const legendItems = snap.splitBreakdown.map((item) => {
    const wrap = document.createElement('div');
    wrap.className = 'legend-item';

    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.backgroundColor = item.color;

    const name = document.createElement('span');
    name.className = 'legend-name';
    name.textContent = item.name;

    const val = document.createElement('strong');
    val.textContent = formatMoney(item.amount, c);

    wrap.append(dot, name, val);
    return wrap;
  });
  els.splitLegend.replaceChildren(...legendItems);

  const personOptions = snap.people.map((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    return opt;
  });
  els.protectedPersonSelect.replaceChildren(...personOptions);
  els.protectedPersonSelect.value = state.settings.protectedPersonId;

  els.vaultBigVal.textContent = formatMoney(snap.vaultBalance, c);
  els.vaultReleaseBtn.disabled = snap.vaultBalance <= 0;

  els.gfFloorInput.value = `${c}${snap.gfMealFloor.toFixed(2)}`;
  els.skyMoodSelect.value = state.settings.landscapeMood || 'auto';
  els.modeExplainText.textContent = snap.overspendMode === 'smooth'
    ? 'Smooth mode: Overspending spreads gently across all remaining days until payday.'
    : 'Strict mode: Overspending comes out of tomorrow first so later days stay protected.';
}

function renderPeopleEditor() {
  const people = state.settings.people || [];
  const rows = people.map((person) => {
    const li = document.createElement('li');
    li.className = 'people-editor-row';

    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.backgroundColor = person.color;

    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 18;
    input.value = person.name;
    input.setAttribute('aria-label', `Name for ${person.name}`);
    input.addEventListener('change', () => {
      const nextName = input.value.trim();
      if (!nextName) {
        input.value = person.name;
        return;
      }
      person.name = nextName;
      saveState();
      render();
    });

    li.append(dot, input);

    if (people.length > 1) {
      const remBtn = document.createElement('button');
      remBtn.type = 'button';
      remBtn.className = 'btn-icon';
      remBtn.setAttribute('aria-label', `Remove ${person.name}`);
      remBtn.appendChild(iconTrash());
      remBtn.addEventListener('click', () => {
        if (state.settings.people.length <= 1) return;
        state.settings.people = state.settings.people.filter((p) => p.id !== person.id);
        if (state.settings.protectedPersonId === person.id) {
          state.settings.protectedPersonId = state.settings.people[0].id;
        }
        if (state.settings.defaultWho === person.id) {
          state.settings.defaultWho = state.settings.people[0].id;
          selectedWho = state.settings.defaultWho;
        }
        saveState();
        renderPeopleEditor();
        render();
      });
      li.appendChild(remBtn);
    }

    return li;
  });

  els.peopleEditorList.replaceChildren(...rows);
  els.newPersonName.disabled = people.length >= 6;
}

function openBillDialog(bill = null) {
  if (bill) {
    els.billDialogTitle.textContent = 'Edit Bill';
    els.billId.value = bill.id;
    els.billName.value = bill.name;
    els.billAmount.value = bill.amount.toFixed(2);
    els.billWeek.value = String(bill.weekIndex);
    els.billPaid.checked = bill.paid;
    els.billDeleteBtn.hidden = false;
  } else {
    els.billDialogTitle.textContent = 'Add Bill';
    els.billId.value = '';
    els.billName.value = '';
    els.billAmount.value = '';
    els.billWeek.value = '0';
    els.billPaid.checked = false;
    els.billDeleteBtn.hidden = true;
  }
  els.billDialog.showModal();
}

function openIncomeDialog(amount = '', note = 'Extra income') {
  els.incomeAmount.value = amount ? Number(amount).toFixed(2) : '';
  els.incomeNote.value = note;
  els.incomeSummary.textContent = 'Choose whether to boost your daily survival cash or hide this in your Secret Vault.';
  els.incomeDialog.showModal();
}

function openCycleDialog(rolloverMode = false) {
  const todayKey = toLocalDateKey();
  const snap = computeBudgetSnapshot(state, todayKey);
  els.cycleCash.value = rolloverMode ? '300.00' : state.cycle.startingCash.toFixed(2);
  els.cycleDays.value = rolloverMode ? String(snap.totalDays || 30) : String(snap.daysLeft);
  els.cycleClearLogs.checked = rolloverMode;

  const leftover = Math.max(0, roundMoney(snap.cashInHand));
  if (rolloverMode && leftover > 0) {
    els.cycleRolloverRow.hidden = false;
    els.cycleLeftoverInline.textContent = formatMoney(leftover, state.currency);
    els.cycleRolloverVault.checked = true;
  } else {
    els.cycleRolloverRow.hidden = true;
    els.cycleRolloverVault.checked = false;
  }

  els.cycleDialog.showModal();
}

function commitExpense(parsed) {
  const todayKey = toLocalDateKey();
  const useVault = els.useVaultCheck.checked && state.vaultBalance > 0;
  const newId = uid('exp');

  if (useVault && parsed.amount > state.vaultBalance) {
    const fromVaultAmt = roundMoney(state.vaultBalance);
    const fromCashAmt = roundMoney(parsed.amount - fromVaultAmt);
    state.vaultBalance = 0;
    state.expenses.push({
      id: newId,
      date: todayKey,
      amount: fromVaultAmt,
      note: `${parsed.note} (Vault)`,
      category: selectedCat,
      who: selectedWho,
      fromVault: true,
      createdAt: Date.now(),
    });
    state.expenses.push({
      id: uid('exp'),
      date: todayKey,
      amount: fromCashAmt,
      note: `${parsed.note} (Cash remainder)`,
      category: selectedCat,
      who: selectedWho,
      fromVault: false,
      createdAt: Date.now() + 1,
    });
  } else {
    if (useVault) {
      state.vaultBalance = roundMoney(state.vaultBalance - parsed.amount);
    }
    state.expenses.push({
      id: newId,
      date: todayKey,
      amount: parsed.amount,
      note: parsed.note,
      category: selectedCat,
      who: selectedWho,
      fromVault: useVault,
      createdAt: Date.now(),
    });
  }

  lastNewEntryId = newId;
  els.quickInput.value = '';
  els.useVaultCheck.checked = false;
  manualCatChosen = false;
  manualWhoChosen = false;
  saveState();
  haptic(14);
  flashAddedButton();
  render();
}

// Navigation
for (const btn of document.querySelectorAll('.nav-btn')) {
  btn.addEventListener('click', () => setTab(btn.dataset.tab, Number(btn.dataset.index || 0)));
}

// Smooth / Strict Toggle
els.modeSmoothBtn.addEventListener('click', () => {
  haptic(8);
  state.settings.overspendMode = 'smooth';
  saveState();
  render();
});

els.modeStrictBtn.addEventListener('click', () => {
  haptic(8);
  state.settings.overspendMode = 'strict';
  saveState();
  render();
});

// Live Quick Note Parsing
els.quickInput.addEventListener('input', () => {
  els.formError.hidden = true;
  const parsed = parseQuickInput(els.quickInput.value, state.settings.people);

  if (els.addBtnLabel) {
    els.addBtnLabel.textContent = parsed?.type === 'income' ? '+ Add income' : '+ Add expense';
  }

  if (!parsed) return;

  if (!manualCatChosen && parsed.type === 'expense') {
    selectedCat = parsed.category;
  }
  if (!manualWhoChosen && parsed.who) {
    selectedWho = parsed.who;
  }
  syncQuickPills();
  if (state.vaultBalance > 0 && selectedCat === 'emergency') {
    els.vaultSpendRow.hidden = false;
    els.vaultAvailInline.textContent = formatMoney(state.vaultBalance, state.currency);
  } else {
    els.vaultSpendRow.hidden = true;
  }
});

els.quickForm.addEventListener('submit', (e) => {
  e.preventDefault();
  els.formError.hidden = true;

  const parsed = parseQuickInput(els.quickInput.value, state.settings.people);
  if (!parsed) {
    els.formError.hidden = false;
    els.formError.textContent = 'Include an amount, e.g. "1.5 meal" or "+10 secret".';
    els.quickInput.focus();
    return;
  }

  if (parsed.type === 'income') {
    openIncomeDialog(parsed.amount, parsed.note);
    return;
  }

  commitExpense(parsed);
});

// What if? Bottom Sheet
els.whatifBtn.addEventListener('click', () => {
  els.formError.hidden = true;
  const parsed = parseQuickInput(els.quickInput.value, state.settings.people);
  if (!parsed || parsed.type !== 'expense') {
    els.formError.hidden = false;
    els.formError.textContent = 'Type an amount first (like "12 eat out") then tap What if?.';
    return;
  }

  const sim = simulateWhatIf(state, parsed.amount);
  if (!sim) return;

  pendingWhatIfExpense = parsed;
  const c = state.currency;

  els.whatifHeadline.textContent = sim.after.remainingToday >= 0
    ? `Spending ${formatMoney(parsed.amount, c)} stays within today's safe limit.`
    : `Spending ${formatMoney(parsed.amount, c)} pushes you ${formatMoney(Math.abs(sim.after.remainingToday), c)} over today's limit.`;

  els.whatifTodayAfter.textContent = formatMoney(sim.after.remainingToday, c);
  els.whatifTomorrowShift.textContent = sim.before.daysRemainingAfterToday > 0
    ? `${formatMoney(sim.before.tomorrowLimit, c)} → ${formatMoney(sim.after.tomorrowLimit, c)}/day`
    : 'Last day of cycle';

  if (sim.before.gfMealFloor > 0 && sim.after.trueExtraMoney <= 0 && sim.before.trueExtraMoney > 0) {
    els.whatifWarning.hidden = false;
    els.whatifWarning.textContent = `Warning: This eats into your protected ${sim.before.protectedPersonName} daily meal floor.`;
  } else if (sim.after.shortfall > 0) {
    els.whatifWarning.hidden = false;
    els.whatifWarning.textContent = `Warning: Leaves you ${formatMoney(sim.after.shortfall, c)} short for unpaid bills.`;
  } else {
    els.whatifWarning.hidden = true;
  }

  haptic(10);
  els.whatifDialog.showModal();
});

els.whatifCommitBtn.addEventListener('click', async () => {
  const parsed = pendingWhatIfExpense;
  pendingWhatIfExpense = null;
  await closeTopLayer(els.whatifDialog);
  if (parsed) commitExpense(parsed);
});

// Bills Modal
els.addBillBtn.addEventListener('click', () => openBillDialog(null));

els.billForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const amount = parsePositiveAmount(els.billAmount.value);
  const name = els.billName.value.trim();
  if (!name || amount === null) return;

  const id = els.billId.value;
  const weekIndex = Math.max(0, Math.min(4, parseInt(els.billWeek.value, 10) || 0));
  const paid = els.billPaid.checked;

  if (id) {
    const existing = state.bills.find((b) => b.id === id);
    if (existing) {
      existing.name = name;
      existing.amount = amount;
      existing.weekIndex = weekIndex;
      existing.paid = paid;
      existing.locked = paid;
    }
  } else {
    state.bills.push({
      id: uid('bill'),
      name,
      amount,
      weekIndex,
      paid,
      locked: paid,
    });
  }

  saveState();
  haptic(10);
  await closeTopLayer(els.billDialog);
  render();
});

els.billDeleteBtn.addEventListener('click', async () => {
  const id = els.billId.value;
  if (!id) return;
  state.bills = state.bills.filter((b) => b.id !== id);
  saveState();
  await closeTopLayer(els.billDialog);
  render();
});

// Income & Vault
async function commitIncome(destination) {
  const amount = parsePositiveAmount(els.incomeAmount.value);
  if (!amount || amount <= 0) return;

  const note = els.incomeNote.value.trim() || 'Extra income';
  const todayKey = toLocalDateKey();
  const newId = uid('inc');

  state.incomes.push({
    id: newId,
    date: todayKey,
    amount,
    note,
    destination,
    createdAt: Date.now(),
  });

  if (destination === 'vault') {
    state.vaultBalance = roundMoney(state.vaultBalance + amount);
  }

  lastNewEntryId = newId;
  els.quickInput.value = '';
  saveState();
  haptic(14);
  await closeTopLayer(els.incomeDialog);
  render();
  if (destination === 'vault') {
    flashVaultGlow();
  }
}

els.incomeToDailyBtn.addEventListener('click', () => commitIncome('daily'));
els.incomeToVaultBtn.addEventListener('click', () => commitIncome('vault'));

els.vaultDepositBtn.addEventListener('click', () => openIncomeDialog('', 'Secret stash'));

els.vaultReleaseBtn.addEventListener('click', () => {
  els.vaultMoveAmount.value = state.vaultBalance.toFixed(2);
  els.vaultMoveDialog.showModal();
});

els.vaultMoveForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const amt = parsePositiveAmount(els.vaultMoveAmount.value);
  if (!amt || amt <= 0) return;
  const moveAmt = Math.min(state.vaultBalance, amt);
  if (moveAmt <= 0) return;

  state.vaultBalance = roundMoney(state.vaultBalance - moveAmt);
  const newId = uid('inc');
  state.incomes.push({
    id: newId,
    date: toLocalDateKey(),
    amount: moveAmt,
    note: 'Moved from Vault',
    destination: 'daily',
    createdAt: Date.now(),
  });

  lastNewEntryId = newId;
  saveState();
  haptic(12);
  await closeTopLayer(els.vaultMoveDialog);
  render();
});

// Sweep today's savings to Vault
els.sweepBtn.addEventListener('click', () => {
  const todayKey = toLocalDateKey();
  const snap = computeBudgetSnapshot(state, todayKey);
  if (snap.sweepableToday < 0.25) return;

  const newId = uid('sw');
  if (!Array.isArray(state.sweeps)) state.sweeps = [];
  state.sweeps.push({
    id: newId,
    date: todayKey,
    amount: snap.sweepableToday,
    note: 'Swept today savings → Vault',
    createdAt: Date.now(),
  });
  state.vaultBalance = roundMoney(state.vaultBalance + snap.sweepableToday);
  lastNewEntryId = newId;
  saveState();
  haptic(15);
  render();
  flashVaultGlow();
});

// Undo toast button
els.undoToastBtn.addEventListener('click', () => {
  if (!undoSnapshot) return;
  state = undoSnapshot;
  undoSnapshot = null;
  if (undoTimer) clearTimeout(undoTimer);
  els.undoToast.hidden = true;
  saveState();
  haptic(10);
  render();
});

// Edit Entry Dialog
els.editEntryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = els.editEntryId.value;
  const kind = els.editEntryKind.value;
  const amt = parsePositiveAmount(els.editEntryAmount.value);
  const note = els.editEntryNote.value.trim();
  if (!id || amt === null || amt <= 0 || !note) return;

  if (kind === 'expense') {
    const exp = state.expenses.find((x) => x.id === id);
    if (exp) {
      if (exp.fromVault) {
        const diff = roundMoney(amt - exp.amount);
        state.vaultBalance = Math.max(0, roundMoney(state.vaultBalance - diff));
      }
      exp.amount = amt;
      exp.note = note;
      exp.who = els.editEntryWho.value;
      exp.category = els.editEntryCat.value;
    }
  } else if (kind === 'income') {
    const inc = state.incomes.find((x) => x.id === id);
    if (inc) {
      const nextDest = els.editEntryDest.value;
      if (inc.destination === 'vault') {
        state.vaultBalance = Math.max(0, roundMoney(state.vaultBalance - inc.amount));
      }
      if (nextDest === 'vault') {
        state.vaultBalance = roundMoney(state.vaultBalance + amt);
      }
      inc.amount = amt;
      inc.note = note;
      inc.destination = nextDest;
    }
  }

  saveState();
  haptic(10);
  await closeTopLayer(els.editEntryDialog);
  render();
});

els.editEntryDeleteBtn.addEventListener('click', async () => {
  const id = els.editEntryId.value;
  const kind = els.editEntryKind.value;
  const list = kind === 'income' ? state.incomes : state.expenses;
  const item = list.find((x) => x.id === id);
  await closeTopLayer(els.editEntryDialog);
  if (item) deleteEntryWithUndo(item, kind);
});

// Cycle Setup & Payday Rollover
els.openCycleBtn.addEventListener('click', () => openCycleDialog(false));
els.startCycleBtn.addEventListener('click', () => openCycleDialog(false));
els.finishCycleBtn.addEventListener('click', () => openCycleDialog(true));
els.recapRolloverBtn.addEventListener('click', () => openCycleDialog(true));

els.cycleForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const cash = parsePositiveAmount(els.cycleCash.value);
  const days = parseInt(els.cycleDays.value.replace(/\D/g, ''), 10);
  if (cash === null || !Number.isFinite(days) || days < 1) return;

  const todayKey = toLocalDateKey();
  if (els.cycleRolloverVault.checked) {
    const snap = computeBudgetSnapshot(state, todayKey);
    const leftover = Math.max(0, roundMoney(snap.cashInHand));
    if (leftover > 0) {
      state.vaultBalance = roundMoney(state.vaultBalance + leftover);
    }
  }

  state.cycle = {
    startDate: todayKey,
    paydayDate: addDaysToKey(todayKey, Math.min(90, days)),
    startingCash: cash,
  };

  if (els.cycleClearLogs.checked) {
    state.expenses = [];
    state.incomes = [];
    state.sweeps = [];
    for (const bill of state.bills) {
      bill.paid = false;
      bill.locked = false;
    }
  }

  saveState();
  haptic(12);
  await closeTopLayer(els.cycleDialog);
  render();
});

// Category Pills (with 180ms soft spring bounce)
for (const btn of document.querySelectorAll('.cat-pill')) {
  btn.addEventListener('click', () => {
    haptic(8);
    selectedCat = btn.dataset.cat;
    manualCatChosen = true;
    btn.classList.remove('is-bouncing');
    void btn.offsetWidth;
    btn.classList.add('is-bouncing');
    render();
  });
}

// People & Custom Names Modal
els.editPeopleBtn.addEventListener('click', () => {
  renderPeopleEditor();
  els.peopleDialog.showModal();
});

els.addPersonForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = els.newPersonName.value.trim();
  if (!name || state.settings.people.length >= 6) return;

  const color = PERSON_PALETTE[state.settings.people.length % PERSON_PALETTE.length];
  state.settings.people.push({
    id: uid('p'),
    name: name.slice(0, 18),
    color,
  });
  els.newPersonName.value = '';
  saveState();
  haptic(8);
  renderPeopleEditor();
  render();
});

// Settings
els.settingsForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const floor = parsePositiveAmount(els.gfFloorInput.value);
  if (floor === null) return;
  state.settings.gfMealFloor = floor;
  state.settings.protectedPersonId = els.protectedPersonSelect.value || state.settings.people[0].id;
  saveState();
  haptic(8);
  render();
});

els.skyMoodSelect.addEventListener('change', () => {
  state.settings.landscapeMood = els.skyMoodSelect.value;
  saveState();
  render();
});

// Export / Import Backup
els.exportBtn.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `survive-budget-${toLocalDateKey()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

els.importFile.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    state = normalizeState(JSON.parse(text));
    saveState();
    render();
  } catch {
    // Ignore invalid JSON file
  } finally {
    els.importFile.value = '';
  }
});

// Close buttons & animated cancel / Safari closedby fallback
for (const btn of document.querySelectorAll('[data-close-dialog]')) {
  btn.addEventListener('click', () => {
    const target = document.getElementById(btn.dataset.closeDialog);
    if (target) closeTopLayer(target);
  });
}

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeTopLayer(dialog);
  });
}

if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, dialog)) closeTopLayer(dialog);
    });
  }
}

// Service Worker for offline iPhone PWA (register immediately + live status indicator)
function updateOfflineIndicator(reg) {
  if (!els.offlineStatusText) return;
  if (navigator.serviceWorker?.controller || reg?.active?.state === 'activated') {
    els.offlineStatusText.textContent = 'Offline status: Ready for Airplane Mode ✓';
  } else {
    els.offlineStatusText.textContent = 'Offline status: Caching files... stay online a moment';
  }
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    updateOfflineIndicator(reg);
    const worker = reg.installing || reg.waiting;
    if (worker) {
      worker.addEventListener('statechange', () => updateOfflineIndicator(reg));
    }
    navigator.serviceWorker.ready.then((readyReg) => updateOfflineIndicator(readyReg));
  }).catch(() => {
    if (els.offlineStatusText) {
      els.offlineStatusText.textContent = 'Offline status: Requires HTTPS or native IPA';
    }
  });
} else if (els.offlineStatusText) {
  els.offlineStatusText.textContent = 'Offline status: Browser offline cache unavailable';
}

render();
