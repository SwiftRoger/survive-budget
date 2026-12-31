/**
 * Core calculation, date, note-parsing, and state-normalization engine
 * for the Minimal Survival Budget PWA.
 *
 * Pure ES module with zero DOM dependencies so it can be tested directly.
 */

export const CATEGORIES = ['meal', 'gas', 'emergency', 'other'];

export const PERSON_PALETTE = [
  '#ec4899', // pink
  '#3b82f6', // blue
  '#f59e0b', // amber
  '#8b5cf6', // violet
  '#06b6d4', // cyan
  '#f43f5e', // rose
];

export const DEFAULT_PEOPLE = [
  { id: 'gf', name: 'GF', color: '#ec4899' },
  { id: 'me', name: 'Me', color: '#3b82f6' },
];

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

export function getSharedLabel(peopleCount) {
  return peopleCount <= 2 ? 'Both' : 'All';
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parses natural note input like:
 *   "1.5 meal"
 *   "dinner 3.50"
 *   "+10 secret"
 *   "15 emergency medicine"
 *   "4 alex lunch" (matches any custom person name!)
 */
export function parseQuickInput(rawText, people = DEFAULT_PEOPLE) {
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
  for (const person of people) {
    const pName = String(person.name || '').trim();
    if (!pName) continue;
    const re = new RegExp(`\\b${escapeRegExp(pName.toLowerCase())}\\b`);
    if (re.test(lower)) {
      who = person.id;
      break;
    }
  }
  if (!who) {
    if (/\b(gf|her|girlfriend)\b/.test(lower) && people.some((p) => p.id === 'gf')) {
      who = 'gf';
    } else if (/\b(me|my|myself)\b/.test(lower) && people.some((p) => p.id === 'me')) {
      who = 'me';
    } else if (/\b(both|all|us|we|shared|everyone)\b/.test(lower)) {
      who = 'both';
    }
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
    version: 2,
    currency: '$',
    cycle: {
      startDate: todayKey,
      paydayDate: addDaysToKey(todayKey, totalDays),
      startingCash: 300,
    },
    settings: {
      overspendMode: 'smooth', // 'smooth' | 'strict'
      gfMealFloor: 3, // daily protected meal floor amount
      protectedPersonId: 'gf', // which person's daily meals are protected
      people: structuredClone(DEFAULT_PEOPLE),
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

function normalizePeople(rawPeople) {
  if (!Array.isArray(rawPeople) || rawPeople.length === 0) {
    return structuredClone(DEFAULT_PEOPLE);
  }
  const seenIds = new Set();
  const list = [];
  for (let i = 0; i < rawPeople.length && list.length < 6; i++) {
    const p = rawPeople[i];
    if (!p || typeof p !== 'object') continue;
    const rawId = String(p.id || `p-${i}`).trim();
    if (!rawId || rawId === 'both' || seenIds.has(rawId)) continue;
    seenIds.add(rawId);
    const name = String(p.name || `Person ${list.length + 1}`).trim().slice(0, 18) || `Person ${list.length + 1}`;
    const color = typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color)
      ? p.color
      : PERSON_PALETTE[list.length % PERSON_PALETTE.length];
    list.push({ id: rawId, name, color });
  }
  return list.length > 0 ? list : structuredClone(DEFAULT_PEOPLE);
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

  const people = normalizePeople(raw.settings?.people);
  const validWhoIds = new Set([...people.map((p) => p.id), 'both']);

  const rawDefaultWho = String(raw.settings?.defaultWho || '');
  const defaultWho = validWhoIds.has(rawDefaultWho) ? rawDefaultWho : people[0].id;

  const rawProtected = String(raw.settings?.protectedPersonId || '');
  const protectedPersonId = people.some((p) => p.id === rawProtected) ? rawProtected : people[0].id;

  return {
    version: 2,
    currency: typeof raw.currency === 'string' && raw.currency.length <= 3 ? raw.currency : '$',
    cycle: {
      startDate,
      paydayDate,
      startingCash: Math.max(0, roundMoney(raw.cycle?.startingCash ?? fallback.cycle.startingCash)),
    },
    settings: {
      overspendMode: raw.settings?.overspendMode === 'strict' ? 'strict' : 'smooth',
      gfMealFloor: Math.max(0, roundMoney(raw.settings?.gfMealFloor ?? fallback.settings.gfMealFloor)),
      protectedPersonId,
      people,
      defaultWho,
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
          who: typeof exp.who === 'string' && exp.who.trim() ? exp.who.trim() : 'both',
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
 * Computes full adaptive daily, weekly, bill, and dynamic multi-person split metrics.
 */
export function computeBudgetSnapshot(state, todayKey = toLocalDateKey()) {
  const { cycle, settings, bills, incomes, expenses, vaultBalance, sweeps = [] } = state;
  const people = Array.isArray(settings.people) && settings.people.length > 0
    ? settings.people
    : DEFAULT_PEOPLE;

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

  const cashInHand = roundMoney(
    cycle.startingCash + dailyIncomesUpToToday - paidBillsTotal - cashSpentAll - sweptAll,
  );
  const unreservedCashNow = roundMoney(cashInHand - unpaidBillsTotal);
  const shortfall = unreservedCashNow < 0 ? roundMoney(Math.abs(unreservedCashNow)) : 0;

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

  let simPool = roundMoney(cycle.startingCash - allBillsTotal);
  let strictDebt = 0;

  const simEndIndex = Math.max(0, Math.min(totalDays - 1, diffDaysKeys(cycle.startDate, todayKey)));

  let todayTarget = 0;
  let todayPace = 0;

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
    }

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

  // Protected daily meal floor for selected person
  const protectedPerson = people.find((p) => p.id === settings.protectedPersonId) || people[0];
  const protectedSpentToday = roundMoney(
    expenses
      .filter((e) => e.date === todayKey && e.who === protectedPerson.id && e.category === 'meal')
      .reduce((s, e) => s + e.amount, 0),
  );
  const floorTodayRemaining = roundMoney(Math.max(0, settings.gfMealFloor - protectedSpentToday));
  const floorFuture = roundMoney(settings.gfMealFloor * daysRemainingAfterToday);
  const protectedGfFoodRemaining = roundMoney(floorTodayRemaining + floorFuture);
  const trueExtraMoney = roundMoney(Math.max(0, unreservedCashNow - protectedGfFoodRemaining));

  // Dynamic multi-person split totals
  const splitMap = new Map();
  for (const p of people) {
    splitMap.set(p.id, { id: p.id, name: p.name, color: p.color, amount: 0 });
  }
  if (people.length >= 2) {
    splitMap.set('both', { id: 'both', name: getSharedLabel(people.length), color: '#10b981', amount: 0 });
  }

  let totalAllExpenses = 0;
  for (const exp of expenses) {
    totalAllExpenses = roundMoney(totalAllExpenses + exp.amount);
    if (splitMap.has(exp.who)) {
      splitMap.get(exp.who).amount = roundMoney(splitMap.get(exp.who).amount + exp.amount);
    } else if (splitMap.has('both')) {
      splitMap.get('both').amount = roundMoney(splitMap.get('both').amount + exp.amount);
    } else {
      const first = splitMap.values().next().value;
      if (first) first.amount = roundMoney(first.amount + exp.amount);
    }
  }

  const splitBreakdown = [...splitMap.values()];
  const splitTotals = {
    gf: splitMap.get('gf')?.amount ?? 0,
    me: splitMap.get('me')?.amount ?? 0,
    both: splitMap.get('both')?.amount ?? 0,
  };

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
    protectedPersonName: protectedPerson.name,
    protectedGfFoodRemaining,
    trueExtraMoney,
    people,
    splitBreakdown,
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
    who: before.people.length >= 2 ? 'both' : before.people[0].id,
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
