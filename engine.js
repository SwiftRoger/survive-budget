/**
 * Core calculation, date, note-parsing, and state-normalization engine
 * for the Minimal Survival Budget PWA.
 *
 * Pure ES module with zero DOM dependencies so it can be tested directly.
 */

export const CATEGORIES = ['meal', 'gas', 'emergency', 'other'];
export const SPLIT_TARGETS = ['gf', 'me', 'both'];

/**
 * Formats a Date object as local YYYY-MM-DD without UTC timezone drift.
 */
export function toLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses YYYY-MM-DD into a local Date at noon (avoids DST midnight edges).
 */
export function parseLocalDateKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

/**
 * Adds N calendar days to a YYYY-MM-DD key and returns YYYY-MM-DD.
 */
export function addDaysToKey(key, days) {
  const dt = parseLocalDateKey(key);
  dt.setDate(dt.getDate() + days);
  return toLocalDateKey(dt);
}

/**
 * Returns whole calendar day difference (bKey - aKey).
 */
export function diffDaysKeys(aKey, bKey) {
  const a = parseLocalDateKey(aKey);
  const b = parseLocalDateKey(bKey);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/**
 * Formats YYYY-MM-DD as short readable label like "Dec 31".
 */
export function formatShortDate(key) {
  const dt = parseLocalDateKey(key);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function formatMoney(value, currency = '$') {
  const num = roundMoney(value || 0);
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  return `${sign}${currency}${abs.toFixed(2)}`;
}

/**
 * Parses natural note input like:
 *   "1.5 meal"
 *   "dinner 3.50"
 *   "+10 secret"
 *   "15 emergency medicine"
 */
export function parseQuickInput(rawText) {
  const text = String(rawText ?? '').trim();
  if (!text) return null;

  const isIncome = /^\s*\+/.test(text);
  const cleaned = text.replace(/[$€£¥,]/g, '');
  const match = cleaned.match(/([+-]?\d+(?:\.\d{1,2})?)/);
  if (!match) return null;

  const amount = Math.abs(parseFloat(match[1]));
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const remainder = cleaned
    .replace(match[0], '')
    .replace(/^\s*\+\s*/, '')
    .trim();

  const lower = remainder.toLowerCase();

  let category = 'other';
  if (/\b(meal|food|breakfast|lunch|dinner|snack|coffee|drink|eat|ate|restaurant|noodle|rice|bread|tea)\b/.test(lower)) {
    category = 'meal';
  } else if (/\b(gas|fuel|petrol|diesel|bike|grab|bus|taxi|ride)\b/.test(lower)) {
    category = 'gas';
  } else if (/\b(emerg|emergency|med|medicine|doctor|clinic|hospital|pharmacy|repair|fix|urgent)\b/.test(lower)) {
    category = 'emergency';
  }

  let who = null;
  if (/\b(gf|her|girlfriend)\b/.test(lower)) {
    who = 'gf';
  } else if (/\b(me|my|myself)\b/.test(lower)) {
    who = 'me';
  } else if (/\b(both|us|we|shared)\b/.test(lower)) {
    who = 'both';
  }

  return {
    type: isIncome ? 'income' : 'expense',
    amount: roundMoney(amount),
    note: remainder || (isIncome ? 'Extra income' : category),
    category,
    who,
  };
}

export function createDefaultState(todayKey = toLocalDateKey()) {
  const totalDays = 30;
  return {
    version: 1,
    currency: '$',
    cycle: {
      startDate: todayKey,
      paydayDate: addDaysToKey(todayKey, totalDays),
      startingCash: 300,
    },
    settings: {
      overspendMode: 'smooth', // 'smooth' | 'strict'
      gfMealFloor: 3, // minimum daily protected meal floor for GF
      defaultWho: 'gf',
      landscapeMood: 'auto', // 'auto' | 'on-track' | 'approaching' | 'low-balance' | 'overspending' | 'night'
    },
    vaultBalance: 0,
    bills: [
      { id: 'b-rent', name: 'Rent', amount: 120, paid: false, locked: false, weekIndex: 0 },
      { id: 'b-wifi', name: 'Wi-Fi', amount: 15, paid: false, locked: false, weekIndex: 0 },
      { id: 'b-util', name: 'Utility', amount: 25, paid: false, locked: false, weekIndex: 0 },
      { id: 'b-gas', name: 'Gas Reserve', amount: 15, paid: false, locked: false, weekIndex: 0 },
    ],
    incomes: [],
    expenses: [],
    sweeps: [],
  };
}

/**
 * Ensures imported or persisted state has all required fields and valid values.
 */
export function normalizeState(raw, todayKey = toLocalDateKey()) {
  const fallback = createDefaultState(todayKey);
  if (!raw || typeof raw !== 'object') return fallback;

  const startDate = typeof raw.cycle?.startDate === 'string' ? raw.cycle.startDate : fallback.cycle.startDate;
  const rawPayday = typeof raw.cycle?.paydayDate === 'string' ? raw.cycle.paydayDate : fallback.cycle.paydayDate;
  const paydayDate = diffDaysKeys(startDate, rawPayday) >= 1 ? rawPayday : addDaysToKey(startDate, 1);

  return {
    version: 1,
    currency: typeof raw.currency === 'string' && raw.currency.length <= 3 ? raw.currency : '$',
    cycle: {
      startDate,
      paydayDate,
      startingCash: Math.max(0, roundMoney(raw.cycle?.startingCash ?? fallback.cycle.startingCash)),
    },
    settings: {
      overspendMode: raw.settings?.overspendMode === 'strict' ? 'strict' : 'smooth',
      gfMealFloor: Math.max(0, roundMoney(raw.settings?.gfMealFloor ?? fallback.settings.gfMealFloor)),
      defaultWho: SPLIT_TARGETS.includes(raw.settings?.defaultWho) ? raw.settings.defaultWho : 'gf',
      landscapeMood: ['auto', 'on-track', 'approaching', 'low-balance', 'overspending', 'night'].includes(raw.settings?.landscapeMood)
        ? raw.settings.landscapeMood
        : 'auto',
    },
    vaultBalance: Math.max(0, roundMoney(raw.vaultBalance ?? 0)),
    bills: Array.isArray(raw.bills)
      ? raw.bills.map((b, idx) => ({
          id: String(b.id || `b-${idx}`),
          name: String(b.name || 'Bill').slice(0, 40),
          amount: Math.max(0, roundMoney(b.amount || 0)),
          paid: Boolean(b.paid),
          locked: Boolean(b.locked ?? b.paid),
          weekIndex: Math.max(0, Math.min(5, Number.isInteger(b.weekIndex) ? b.weekIndex : 0)),
        }))
      : [],
    incomes: Array.isArray(raw.incomes)
      ? raw.incomes.map((inc, idx) => ({
          id: String(inc.id || `inc-${idx}`),
          date: typeof inc.date === 'string' ? inc.date : todayKey,
          amount: Math.max(0, roundMoney(inc.amount || 0)),
          note: String(inc.note || 'Extra income').slice(0, 60),
          destination: inc.destination === 'vault' ? 'vault' : 'daily',
          createdAt: Number(inc.createdAt || Date.now()),
        }))
      : [],
    expenses: Array.isArray(raw.expenses)
      ? raw.expenses.map((exp, idx) => ({
          id: String(exp.id || `exp-${idx}`),
          date: typeof exp.date === 'string' ? exp.date : todayKey,
          amount: Math.max(0, roundMoney(exp.amount || 0)),
          note: String(exp.note || 'Expense').slice(0, 60),
          category: CATEGORIES.includes(exp.category) ? exp.category : 'other',
          who: SPLIT_TARGETS.includes(exp.who) ? exp.who : 'both',
          fromVault: Boolean(exp.fromVault),
          createdAt: Number(exp.createdAt || Date.now()),
        }))
      : [],
    sweeps: Array.isArray(raw.sweeps)
      ? raw.sweeps.map((sw, idx) => ({
          id: String(sw.id || `sw-${idx}`),
          date: typeof sw.date === 'string' ? sw.date : todayKey,
          amount: Math.max(0, roundMoney(sw.amount || 0)),
          note: String(sw.note || 'Swept savings to Vault').slice(0, 60),
          createdAt: Number(sw.createdAt || Date.now()),
        }))
      : [],
  };
}

/**
 * Computes full adaptive daily, weekly, bill, and split metrics for `todayKey`.
 */
export function computeBudgetSnapshot(state, todayKey = toLocalDateKey()) {
  const { cycle, settings, bills, incomes, expenses, vaultBalance, sweeps = [] } = state;
  const totalDays = Math.max(1, diffDaysKeys(cycle.startDate, cycle.paydayDate));
  const rawDaysLeft = diffDaysKeys(todayKey, cycle.paydayDate);
  const cycleEnded = rawDaysLeft <= 0;
  const daysLeft = Math.max(1, rawDaysLeft);
  const daysRemainingAfterToday = Math.max(0, daysLeft - 1);

  const unpaidBillsTotal = roundMoney(
    bills.filter((b) => !b.paid).reduce((sum, b) => sum + b.amount, 0),
  );
  const paidBillsTotal = roundMoney(
    bills.filter((b) => b.paid).reduce((sum, b) => sum + b.amount, 0),
  );
  const allBillsTotal = roundMoney(unpaidBillsTotal + paidBillsTotal);

  const dailyIncomes = incomes.filter((i) => i.destination === 'daily');
  const dailyIncomesUpToToday = roundMoney(
    dailyIncomes.filter((i) => i.date <= todayKey).reduce((s, i) => s + i.amount, 0),
  );
  const dailyIncomesAll = roundMoney(
    dailyIncomes.reduce((s, i) => s + i.amount, 0),
  );

  // Expenses paid out of daily cash (not from vault) + savings swept from daily cash to vault
  const cashExpenses = expenses.filter((e) => !e.fromVault);
  const cashSpentAll = roundMoney(cashExpenses.reduce((s, e) => s + e.amount, 0));
  const cashSpentToday = roundMoney(
    cashExpenses.filter((e) => e.date === todayKey).reduce((s, e) => s + e.amount, 0),
  );
  const sweptAll = roundMoney(sweeps.reduce((s, sw) => s + sw.amount, 0));
  const sweptToday = roundMoney(
    sweeps.filter((sw) => sw.date === todayKey).reduce((s, sw) => s + sw.amount, 0),
  );

  // Current physical cash in hand
  const cashInHand = roundMoney(
    cycle.startingCash + dailyIncomesUpToToday - paidBillsTotal - cashSpentAll - sweptAll,
  );
  const unreservedCashNow = roundMoney(cashInHand - unpaidBillsTotal);
  const shortfall = unreservedCashNow < 0 ? roundMoney(Math.abs(unreservedCashNow)) : 0;

  // Group cash outflows (cash expenses + vault sweeps) and daily incomes by date
  const expensesByDate = Object.create(null);
  for (const exp of cashExpenses) {
    const key = exp.date < cycle.startDate ? cycle.startDate : exp.date;
    expensesByDate[key] = roundMoney((expensesByDate[key] || 0) + exp.amount);
  }
  for (const sw of sweeps) {
    const key = sw.date < cycle.startDate ? cycle.startDate : sw.date;
    expensesByDate[key] = roundMoney((expensesByDate[key] || 0) + sw.amount);
  }

  const incomesByDate = Object.create(null);
  for (const inc of dailyIncomes) {
    const key = inc.date < cycle.startDate ? cycle.startDate : inc.date;
    incomesByDate[key] = roundMoney((incomesByDate[key] || 0) + inc.amount);
  }

  // Simulate day-by-day from cycle.startDate up to todayKey
  // Pool starts with startingCash minus all reserved/paid bills so bill payments never distort daily allowance
  let simPool = roundMoney(cycle.startingCash - allBillsTotal);
  let strictDebt = 0;

  const simEndIndex = Math.max(0, Math.min(totalDays - 1, diffDaysKeys(cycle.startDate, todayKey)));

  let todayTarget = 0;
  let todayPace = 0;
  let spentTodayInSim = 0;

  for (let i = 0; i <= simEndIndex; i++) {
    const dayKey = addDaysToKey(cycle.startDate, i);
    simPool = roundMoney(simPool + (incomesByDate[dayKey] || 0));
    const daysFromThisDay = Math.max(1, totalDays - i);
    const spentOnDay = expensesByDate[dayKey] || 0;

    let pace;
    let allowance;

    if (settings.overspendMode === 'strict') {
      const effectivePool = Math.max(0, roundMoney(simPool + strictDebt));
      pace = roundMoney(effectivePool / daysFromThisDay);
      allowance = roundMoney(Math.max(0, pace - strictDebt));
    } else {
      pace = roundMoney(Math.max(0, simPool) / daysFromThisDay);
      allowance = pace;
    }

    if (dayKey === todayKey || i === simEndIndex) {
      todayPace = pace;
      todayTarget = allowance;
      spentTodayInSim = spentOnDay;
    }

    // Advance pool & debt after this day's spending
    simPool = roundMoney(simPool - spentOnDay);
    if (settings.overspendMode === 'strict') {
      const totalUsedAgainstPace = roundMoney(spentOnDay + strictDebt);
      strictDebt = totalUsedAgainstPace > pace ? roundMoney(totalUsedAgainstPace - pace) : 0;
    } else {
      strictDebt = 0;
    }
  }

  const todayOutflow = roundMoney(cashSpentToday + sweptToday);
  const remainingToday = roundMoney(todayTarget - todayOutflow);
  const overToday = remainingToday < 0 ? roundMoney(Math.abs(remainingToday)) : 0;
  const sweepableToday = roundMoney(Math.max(0, Math.min(remainingToday, unreservedCashNow)));

  // Projected tomorrow daily limit
  let tomorrowLimit = 0;
  if (daysRemainingAfterToday > 0) {
    if (settings.overspendMode === 'strict') {
      const effectivePoolTomorrow = Math.max(0, roundMoney(unreservedCashNow + strictDebt));
      const tomorrowPace = roundMoney(effectivePoolTomorrow / daysRemainingAfterToday);
      tomorrowLimit = roundMoney(Math.max(0, tomorrowPace - strictDebt));
    } else {
      tomorrowLimit = roundMoney(Math.max(0, unreservedCashNow) / daysRemainingAfterToday);
    }
  }

  // Protected GF Daily Meal Floor calculation
  const gfMealSpentToday = roundMoney(
    expenses
      .filter((e) => e.date === todayKey && e.who === 'gf' && e.category === 'meal')
      .reduce((s, e) => s + e.amount, 0),
  );
  const gfFloorTodayRemaining = roundMoney(Math.max(0, settings.gfMealFloor - gfMealSpentToday));
  const gfFloorFuture = roundMoney(settings.gfMealFloor * daysRemainingAfterToday);
  const protectedGfFoodRemaining = roundMoney(gfFloorTodayRemaining + gfFloorFuture);
  const trueExtraMoney = roundMoney(Math.max(0, unreservedCashNow - protectedGfFoodRemaining));

  // Me vs GF vs Both totals for this cycle
  const splitTotals = { gf: 0, me: 0, both: 0 };
  let totalAllExpenses = 0;
  for (const exp of expenses) {
    splitTotals[exp.who] = roundMoney((splitTotals[exp.who] || 0) + exp.amount);
    totalAllExpenses = roundMoney(totalAllExpenses + exp.amount);
  }

  // Weekly adaptive breakdown (Week 1..N)
  const weekCount = Math.ceil(totalDays / 7);
  const projectedCashAfterToday = roundMoney(Math.max(0, unreservedCashNow - Math.max(0, remainingToday)));
  const futureDailyPace = daysRemainingAfterToday > 0
    ? roundMoney(projectedCashAfterToday / daysRemainingAfterToday)
    : 0;

  const weeks = [];
  for (let w = 0; w < weekCount; w++) {
    const startOffset = w * 7;
    const endOffset = Math.min(totalDays - 1, startOffset + 6);
    const wStartKey = addDaysToKey(cycle.startDate, startOffset);
    const wEndKey = addDaysToKey(cycle.startDate, endOffset);
    const daysInWeek = endOffset - startOffset + 1;

    const weekBills = bills.filter((b) => Math.min(b.weekIndex, weekCount - 1) === w);
    const weekBillsTotal = roundMoney(weekBills.reduce((s, b) => s + b.amount, 0));

    let livingSpentOrNeeded = 0;
    for (let d = startOffset; d <= endOffset; d++) {
      const dKey = addDaysToKey(cycle.startDate, d);
      if (dKey < todayKey) {
        livingSpentOrNeeded += expensesByDate[dKey] || 0;
      } else if (dKey === todayKey) {
        livingSpentOrNeeded += Math.max(todayOutflow, todayTarget);
      } else {
        livingSpentOrNeeded += futureDailyPace;
      }
    }
    livingSpentOrNeeded = roundMoney(livingSpentOrNeeded);

    let status = 'upcoming';
    if (todayKey > wEndKey) status = 'done';
    else if (todayKey >= wStartKey && todayKey <= wEndKey) status = 'current';

    weeks.push({
      index: w,
      label: `Week ${w + 1}`,
      rangeLabel: `${formatShortDate(wStartKey)} – ${formatShortDate(wEndKey)}`,
      daysInWeek,
      billsTotal: weekBillsTotal,
      livingAmount: livingSpentOrNeeded,
      totalNeeded: roundMoney(weekBillsTotal + livingSpentOrNeeded),
      status,
    });
  }

  return {
    todayKey,
    totalDays,
    daysLeft,
    daysRemainingAfterToday,
    cycleEnded,
    cashInHand,
    unpaidBillsTotal,
    paidBillsTotal,
    allBillsTotal,
    unreservedCashNow,
    shortfall,
    vaultBalance: roundMoney(vaultBalance),
    dailyIncomesAll,
    todayTarget,
    todayPace,
    cashSpentToday,
    sweptToday,
    sweptAll,
    sweepableToday,
    remainingToday,
    overToday,
    tomorrowLimit,
    strictDebt,
    gfMealFloor: settings.gfMealFloor,
    protectedGfFoodRemaining,
    trueExtraMoney,
    splitTotals,
    totalAllExpenses,
    weeks,
    overspendMode: settings.overspendMode,
  };
}

/**
 * Simulates spending `amount` today without mutating real state.
 */
export function simulateWhatIf(state, amount, todayKey = toLocalDateKey()) {
  const num = roundMoney(amount);
  if (!Number.isFinite(num) || num <= 0) return null;

  const before = computeBudgetSnapshot(state, todayKey);
  const cloned = structuredClone(state);
  cloned.expenses.push({
    id: 'whatif',
    date: todayKey,
    amount: num,
    note: 'What-if check',
    category: 'other',
    who: 'both',
    fromVault: false,
    createdAt: Date.now(),
  });
  const after = computeBudgetSnapshot(cloned, todayKey);

  return {
    amount: num,
    before,
    after,
    dailyDrop: roundMoney(before.tomorrowLimit - after.tomorrowLimit),
    extraDrop: roundMoney(before.trueExtraMoney - after.trueExtraMoney),
  };
}
