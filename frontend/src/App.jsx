import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Scale,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { calculateSettlement, formatCurrency } from './utils/settlement';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const DEFAULT_ROOMMATES = ['Alex', 'Maya', 'Jordan', 'Sam'];

function formatDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getInitials(name) {
  return (name || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export default function App() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [filter, setFilter] = useState('all');

  // Form state
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState('Alex');
  const [selectedParticipants, setSelectedParticipants] = useState(DEFAULT_ROOMMATES);
  const [customParticipant, setCustomParticipant] = useState('');

  const summary = useMemo(() => calculateSettlement(expenses), [expenses]);

  const knownPeople = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const name of [...DEFAULT_ROOMMATES, ...summary.participants, ...selectedParticipants]) {
      const trimmed = name.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(trimmed);
      }
    }
    return list;
  }, [summary.participants, selectedParticipants]);

  const filteredExpenses = useMemo(() => {
    if (filter === 'unsettled') return expenses.filter((e) => !e.settled);
    if (filter === 'settled') return expenses.filter((e) => e.settled);
    return expenses;
  }, [expenses, filter]);

  const perPersonPreview = useMemo(() => {
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0 || selectedParticipants.length === 0) return null;
    return num / selectedParticipants.length;
  }, [amount, selectedParticipants]);

  async function fetchExpenses() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/expenses`);
      if (!res.ok) {
        throw new Error(`Failed to load expenses (${res.status})`);
      }
      const data = await res.json();
      setExpenses(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to connect to SplitEase API.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchExpenses();
  }, []);

  function toggleParticipant(name) {
    setSelectedParticipants((prev) => {
      const exists = prev.some((p) => p.toLowerCase() === name.toLowerCase());
      if (exists) {
        return prev.filter((p) => p.toLowerCase() !== name.toLowerCase());
      }
      return [...prev, name];
    });
  }

  function handleAddCustomParticipant() {
    const trimmed = customParticipant.trim();
    if (!trimmed) return;
    setSelectedParticipants((prev) => {
      if (prev.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
        return prev;
      }
      return [...prev, trimmed];
    });
    setCustomParticipant('');
  }

  async function handleAddExpense(e) {
    e.preventDefault();
    setFormError('');

    const cleanTitle = title.trim();
    const numericAmount = Number(amount);
    const cleanPaidBy = paidBy.trim();

    if (!cleanTitle) {
      setFormError('Please enter an expense title.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Please enter a valid positive amount.');
      return;
    }
    if (!cleanPaidBy) {
      setFormError('Please specify who paid.');
      return;
    }
    if (selectedParticipants.length === 0) {
      setFormError('Select at least one person to split this expense with.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: cleanTitle,
          amount: numericAmount,
          paidBy: cleanPaidBy,
          splitBetween: selectedParticipants,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not add expense.');
      }

      setExpenses((prev) => [data, ...prev]);
      setTitle('');
      setAmount('');
    } catch (err) {
      setFormError(err.message || 'Failed to add expense.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleSettle(expense) {
    setBusyId(expense.id);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/expenses/${expense.id}/settle`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settled: !expense.settled }),
      });
      const updated = await res.json();
      if (!res.ok) {
        throw new Error(updated.error || 'Failed to update expense status.');
      }
      setExpenses((prev) => prev.map((item) => (item.id === expense.id ? updated : item)));
    } catch (err) {
      setError(err.message || 'Failed to update expense.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteExpense(id) {
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/expenses/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to delete expense.');
      }
      setExpenses((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete expense.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/25">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                SplitEase
              </h1>
              <p className="text-xs text-slate-500">Roommate &amp; Group Expense Splitter</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 sm:flex">
              <Users className="h-3.5 w-3.5 text-emerald-600" />
              <span>{knownPeople.length} Members</span>
            </div>
            <button
              type="button"
              onClick={fetchExpenses}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Spending
              </span>
              <span className="rounded-lg bg-slate-100 p-2 text-slate-700">
                <DollarSign className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {formatCurrency(summary.totalSpending)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Across {expenses.length} recorded {expenses.length === 1 ? 'expense' : 'expenses'}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                Unsettled Balance
              </span>
              <span className="rounded-lg bg-amber-50 p-2 text-amber-600">
                <Clock className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {formatCurrency(summary.unsettledTotal)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary.unsettledCount} open {summary.unsettledCount === 1 ? 'bill' : 'bills'} to split
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                Settled Total
              </span>
              <span className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {formatCurrency(summary.settledTotal)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {summary.settledCount} completed {summary.settledCount === 1 ? 'expense' : 'expenses'}
            </p>
          </div>

          <div className="rounded-2xl border border-indigo-200/80 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                Smart Transfers
              </span>
              <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                <Sparkles className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {summary.transfers.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Minimum payments to clear all debts
            </p>
          </div>
        </section>

        {/* Settlement Plan + Net Balances */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Who Owes Whom */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                  <Scale className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Who Owes Whom</h2>
                  <p className="text-xs text-slate-500">
                    Optimized minimum-transfer settlement across unsettled expenses
                  </p>
                </div>
              </div>
            </div>

            {summary.transfers.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-4 py-8 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                <p className="mt-2 text-sm font-semibold text-slate-800">All settled up!</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  There are no pending balances between roommates right now.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {summary.transfers.map((transfer, idx) => (
                  <div
                    key={`${transfer.from}-${transfer.to}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-100 text-xs font-bold text-rose-700">
                        {getInitials(transfer.from)}
                      </span>
                      <span className="font-semibold text-slate-900">{transfer.from}</span>
                      <ArrowRight className="h-4 w-4 text-slate-400" />
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                        {getInitials(transfer.to)}
                      </span>
                      <span className="font-semibold text-slate-900">{transfer.to}</span>
                    </div>
                    <span className="rounded-lg bg-white px-3 py-1 text-sm font-bold text-slate-900 shadow-sm ring-1 ring-slate-200">
                      {formatCurrency(transfer.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Net Per-Person Balances */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                <Users className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Net Member Balances</h2>
                <p className="text-xs text-slate-500">Positive means owed money; negative owes</p>
              </div>
            </div>

            {summary.balances.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Add an expense to see roommate balances.
              </p>
            ) : (
              <div className="space-y-2.5">
                {summary.balances.map((person) => {
                  const isPositive = person.net > 0.005;
                  const isNegative = person.net < -0.005;
                  return (
                    <div
                      key={person.name}
                      className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-700">
                          {getInitials(person.name)}
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{person.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {isPositive
                              ? 'Gets back'
                              : isNegative
                                ? 'Owes group'
                                : 'Even'}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-bold ${
                          isPositive
                            ? 'text-emerald-600'
                            : isNegative
                              ? 'text-rose-600'
                              : 'text-slate-500'
                        }`}
                      >
                        {isPositive ? '+' : ''}
                        {formatCurrency(person.net)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Main Workspace: Add Expense Form + Expense Feed */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Add Expense Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-5 lg:self-start">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="rounded-lg bg-emerald-600 p-2 text-white">
                <Plus className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">Add Shared Expense</h2>
                <p className="text-xs text-slate-500">Split evenly across selected roommates</p>
              </div>
            </div>

            <form onSubmit={handleAddExpense} className="space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Trader Joe's Groceries"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Amount (USD)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      $
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pl-7 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Paid By
                  </label>
                  <input
                    type="text"
                    value={paidBy}
                    onChange={(e) => setPaidBy(e.target.value)}
                    placeholder="Who paid?"
                    list="roommates-list"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <datalist id="roommates-list">
                    {knownPeople.map((person) => (
                      <option key={person} value={person} />
                    ))}
                  </datalist>
                </div>
              </div>

              {/* Quick-select payer pills */}
              <div className="flex flex-wrap gap-1.5">
                {knownPeople.map((person) => {
                  const active = paidBy.trim().toLowerCase() === person.toLowerCase();
                  return (
                    <button
                      key={`payer-${person}`}
                      type="button"
                      onClick={() => setPaidBy(person)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {person}
                    </button>
                  );
                })}
              </div>

              {/* Split Between */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    Split Between ({selectedParticipants.length})
                  </label>
                  <button
                    type="button"
                    onClick={() => setSelectedParticipants(knownPeople)}
                    className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
                  >
                    Select all
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {knownPeople.map((person) => {
                    const selected = selectedParticipants.some(
                      (p) => p.toLowerCase() === person.toLowerCase()
                    );
                    return (
                      <button
                        key={`split-${person}`}
                        type="button"
                        onClick={() => toggleParticipant(person)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            selected ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        />
                        {person}
                      </button>
                    );
                  })}
                </div>

                {/* Custom participant */}
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={customParticipant}
                    onChange={(e) => setCustomParticipant(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomParticipant();
                      }
                    }}
                    placeholder="Add custom roommate..."
                    className="flex-1 rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomParticipant}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>

              {perPersonPreview !== null && (
                <div className="flex items-center justify-between rounded-xl bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
                  <span>Per-person split</span>
                  <span className="font-bold">
                    {formatCurrency(perPersonPreview)} / person
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {submitting ? 'Adding Expense...' : 'Add Expense'}
              </button>
            </form>
          </div>

          {/* Expenses List */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-7">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-slate-100 p-2 text-slate-700">
                  <Receipt className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Group Expenses</h2>
                  <p className="text-xs text-slate-500">
                    Mark bills as settled or remove outdated entries
                  </p>
                </div>
              </div>

              <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-medium">
                {[
                  { key: 'all', label: `All (${expenses.length})` },
                  { key: 'unsettled', label: `Unsettled (${summary.unsettledCount})` },
                  { key: 'settled', label: `Settled (${summary.settledCount})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      filter === tab.key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">Loading expenses...</div>
            ) : filteredExpenses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
                <Receipt className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">No expenses found</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {filter === 'all'
                    ? 'Add your first shared expense using the form.'
                    : `No ${filter} expenses to show.`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredExpenses.map((expense) => {
                  const participants = Array.isArray(expense.splitBetween)
                    ? expense.splitBetween
                    : [];
                  const share =
                    participants.length > 0 ? Number(expense.amount) / participants.length : 0;
                  const isBusy = busyId === expense.id;

                  return (
                    <div
                      key={expense.id}
                      className={`rounded-xl border p-4 transition ${
                        expense.settled
                          ? 'border-slate-200/70 bg-slate-50/60'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3
                              className={`text-sm font-semibold ${
                                expense.settled ? 'text-slate-500 line-through' : 'text-slate-900'
                              }`}
                            >
                              {expense.title}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                expense.settled
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {expense.settled ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" />
                                  Settled
                                </>
                              ) : (
                                <>
                                  <Clock className="h-3 w-3" />
                                  Unsettled
                                </>
                              )}
                            </span>
                          </div>

                          <p className="mt-1 text-xs text-slate-500">
                            Paid by <span className="font-semibold text-slate-700">{expense.paidBy}</span>
                            {expense.createdAt ? ` • ${formatDate(expense.createdAt)}` : ''}
                            {participants.length > 0
                              ? ` • ${formatCurrency(share)} / person`
                              : ''}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-base font-bold text-slate-900">
                            {formatCurrency(expense.amount)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-medium text-slate-400">Split:</span>
                          {participants.map((person) => (
                            <span
                              key={`${expense.id}-${person}`}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {person}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleSettle(expense)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                              expense.settled
                                ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                          >
                            {expense.settled ? (
                              <>
                                <RotateCcw className="h-3.5 w-3.5" />
                                Reopen
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Settle
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteExpense(expense.id)}
                            aria-label={`Delete ${expense.title}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
