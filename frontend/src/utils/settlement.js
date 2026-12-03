/**
 * Compute spending totals, per-person net balances (across unsettled expenses),
 * and a minimum-transfer settlement plan using integer-cent arithmetic.
 *
 * @param {Array<object>} expenses
 * @returns {{
 *   totalSpending: number,
 *   unsettledTotal: number,
 *   settledTotal: number,
 *   unsettledCount: number,
 *   settledCount: number,
 *   participants: string[],
 *   balances: Array<{ name: string, net: number }>,
 *   transfers: Array<{ from: string, to: string, amount: number }>
 * }}
 */
export function calculateSettlement(expenses) {
  let totalCents = 0;
  let unsettledCents = 0;
  let settledCents = 0;
  let unsettledCount = 0;
  let settledCount = 0;

  const displayNames = new Map();
  const netCents = new Map();

  function registerPerson(rawName) {
    if (typeof rawName !== 'string') return null;
    const trimmed = rawName.trim();
    if (!trimmed) return null;
    const key = trimmed.toLowerCase();
    if (!displayNames.has(key)) {
      displayNames.set(key, trimmed);
      netCents.set(key, 0);
    }
    return key;
  }

  for (const exp of expenses) {
    const amountCents = Math.round(Number(exp.amount) * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) continue;

    totalCents += amountCents;
    const payerKey = registerPerson(exp.paidBy);
    const participantKeys = [];
    const seenInExpense = new Set();

    if (Array.isArray(exp.splitBetween)) {
      for (const person of exp.splitBetween) {
        const key = registerPerson(person);
        if (key && !seenInExpense.has(key)) {
          seenInExpense.add(key);
          participantKeys.push(key);
        }
      }
    }

    if (exp.settled) {
      settledCents += amountCents;
      settledCount += 1;
      continue;
    }

    unsettledCents += amountCents;
    unsettledCount += 1;

    if (!payerKey || participantKeys.length === 0) continue;

    netCents.set(payerKey, (netCents.get(payerKey) || 0) + amountCents);

    const baseShare = Math.floor(amountCents / participantKeys.length);
    const remainder = amountCents % participantKeys.length;

    participantKeys.forEach((key, idx) => {
      const share = baseShare + (idx < remainder ? 1 : 0);
      netCents.set(key, (netCents.get(key) || 0) - share);
    });
  }

  const balances = Array.from(netCents.entries())
    .map(([key, cents]) => ({
      name: displayNames.get(key),
      cents,
      net: cents / 100,
    }))
    .sort((a, b) => b.cents - a.cents || a.name.localeCompare(b.name));

  const creditors = balances
    .filter((b) => b.cents > 0)
    .map((b) => ({ name: b.name, cents: b.cents }));
  const debtors = balances
    .filter((b) => b.cents < 0)
    .map((b) => ({ name: b.name, cents: -b.cents }));

  const transfers = [];

  // Pair exact matching amounts first to reduce total transfers cleanly.
  for (let i = 0; i < debtors.length; i += 1) {
    if (debtors[i].cents === 0) continue;
    const exactCreditor = creditors.find((c) => c.cents === debtors[i].cents);
    if (exactCreditor) {
      transfers.push({
        from: debtors[i].name,
        to: exactCreditor.name,
        amount: debtors[i].cents / 100,
      });
      exactCreditor.cents = 0;
      debtors[i].cents = 0;
    }
  }

  // Greedy max-creditor / max-debtor settlement for remaining balances.
  while (true) {
    const activeCreditors = creditors.filter((c) => c.cents > 0).sort((a, b) => b.cents - a.cents);
    const activeDebtors = debtors.filter((d) => d.cents > 0).sort((a, b) => b.cents - a.cents);

    if (activeCreditors.length === 0 || activeDebtors.length === 0) break;

    const creditor = activeCreditors[0];
    const debtor = activeDebtors[0];
    const transferCents = Math.min(creditor.cents, debtor.cents);

    if (transferCents <= 0) break;

    transfers.push({
      from: debtor.name,
      to: creditor.name,
      amount: transferCents / 100,
    });

    creditor.cents -= transferCents;
    debtor.cents -= transferCents;
  }

  return {
    totalSpending: totalCents / 100,
    unsettledTotal: unsettledCents / 100,
    settledTotal: settledCents / 100,
    unsettledCount,
    settledCount,
    participants: Array.from(displayNames.values()),
    balances: balances.map(({ name, net }) => ({ name, net })),
    transfers,
  };
}

/**
 * Format a numeric value as USD currency.
 * @param {number} value
 * @returns {string}
 */
export function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(value || 0);
}
