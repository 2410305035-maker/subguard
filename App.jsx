import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CreditCard,
  DollarSign,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  CATEGORIES,
  formatCurrency,
  formatRenewalDate,
  getCategoryStyle,
  getDaysUntilRenewal,
  getMonthlyEquivalent,
  getRenewalLabel,
  getTodayDateInputValue,
  getYearlyEquivalent,
  isRenewalDueSoonOrOverdue,
} from './utils/subscriptions';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const INITIAL_FORM = {
  name: '',
  cost: '',
  billingCycle: 'monthly',
  nextRenewalDate: getTodayDateInputValue(),
  category: 'Productivity',
};

export default function App() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('renewal');

  async function fetchSubscriptions() {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/subscriptions`);
      if (!response.ok) {
        throw new Error(`Server responded with status ${response.status}`);
      }
      const data = await response.json();
      setSubscriptions(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to load subscriptions from API.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  const enrichedSubscriptions = useMemo(() => {
    return subscriptions.map((sub) => {
      const daysUntil = getDaysUntilRenewal(sub.nextRenewalDate);
      return {
        ...sub,
        monthlyEquivalent: getMonthlyEquivalent(sub),
        yearlyEquivalent: getYearlyEquivalent(sub),
        daysUntil,
        dueSoon: isRenewalDueSoonOrOverdue(daysUntil),
      };
    });
  }, [subscriptions]);

  const metrics = useMemo(() => {
    const monthlySpend = enrichedSubscriptions.reduce((sum, s) => sum + s.monthlyEquivalent, 0);
    const yearlySpend = enrichedSubscriptions.reduce((sum, s) => sum + s.yearlyEquivalent, 0);
    const urgentRenewals = enrichedSubscriptions
      .filter((s) => s.dueSoon)
      .sort((a, b) => (a.daysUntil ?? 9999) - (b.daysUntil ?? 9999));

    return {
      monthlySpend,
      yearlySpend,
      count: enrichedSubscriptions.length,
      urgentRenewals,
    };
  }, [enrichedSubscriptions]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map();
    for (const sub of enrichedSubscriptions) {
      const cat = sub.category || 'Other';
      const current = map.get(cat) || { category: cat, monthlyTotal: 0, yearlyTotal: 0, count: 0 };
      current.monthlyTotal += sub.monthlyEquivalent;
      current.yearlyTotal += sub.yearlyEquivalent;
      current.count += 1;
      map.set(cat, current);
    }

    const list = Array.from(map.values()).sort((a, b) => b.monthlyTotal - a.monthlyTotal);
    const totalMonthly = metrics.monthlySpend || 1;
    return list.map((item) => ({
      ...item,
      percentage: Math.round((item.monthlyTotal / totalMonthly) * 100),
    }));
  }, [enrichedSubscriptions, metrics.monthlySpend]);

  const availableCategories = useMemo(() => {
    const unique = new Set(enrichedSubscriptions.map((s) => s.category));
    return ['All', ...Array.from(unique)];
  }, [enrichedSubscriptions]);

  const visibleSubscriptions = useMemo(() => {
    const filtered =
      selectedCategory === 'All'
        ? enrichedSubscriptions
        : enrichedSubscriptions.filter((s) => s.category === selectedCategory);

    return [...filtered].sort((a, b) => {
      if (sortBy === 'cost-desc') {
        return b.monthlyEquivalent - a.monthlyEquivalent;
      }
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name);
      }
      return (a.daysUntil ?? 9999) - (b.daysUntil ?? 9999);
    });
  }, [enrichedSubscriptions, selectedCategory, sortBy]);

  async function handleAddSubscription(e) {
    e.preventDefault();
    setFormError('');

    const trimmedName = form.name.trim();
    const numericCost = Number(form.cost);

    if (!trimmedName) {
      setFormError('Please enter a service name.');
      return;
    }
    if (!Number.isFinite(numericCost) || numericCost <= 0) {
      setFormError('Please enter a valid positive cost.');
      return;
    }
    if (!form.nextRenewalDate) {
      setFormError('Please choose a renewal date.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_BASE}/api/subscriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmedName,
          cost: numericCost,
          billingCycle: form.billingCycle,
          nextRenewalDate: form.nextRenewalDate,
          category: form.category,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to add subscription.');
      }

      setSubscriptions((prev) => [...prev, payload]);
      setForm({
        ...INITIAL_FORM,
        nextRenewalDate: getTodayDateInputValue(),
      });
    } catch (err) {
      setFormError(err.message || 'Unable to save subscription.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteSubscription(id) {
    setDeletingId(id);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/subscriptions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || 'Failed to cancel subscription.');
      }
      setSubscriptions((prev) => prev.filter((sub) => sub.id !== id));
    } catch (err) {
      setError(err.message || 'Could not cancel subscription.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 ring-1 ring-indigo-500/30">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">SubGuard</h1>
              <p className="text-xs text-slate-400">Recurring Subscription &amp; Renewal Manager</p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchSubscriptions}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Global Error Banner */}
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={fetchSubscriptions}
              className="rounded-md bg-rose-500/20 px-2.5 py-1 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
            >
              Retry
            </button>
          </div>
        )}

        {/* Upcoming Renewal Alert Banner (0 <= days <= 7 or overdue) */}
        {!loading && metrics.urgentRenewals.length > 0 && (
          <section
            aria-label="Upcoming renewal alerts"
            className="rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-rose-500/10 p-4 shadow-lg shadow-amber-950/20"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-amber-100">
                    {metrics.urgentRenewals.length}{' '}
                    {metrics.urgentRenewals.length === 1 ? 'subscription requires' : 'subscriptions require'} attention within 7 days
                  </h2>
                  <p className="mt-0.5 text-xs text-amber-200/80">
                    Review upcoming charges or cancel before the billing date to avoid unwanted renewals.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {metrics.urgentRenewals.map((sub) => (
                  <span
                    key={sub.id}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                      sub.daysUntil < 0
                        ? 'border-rose-500/40 bg-rose-500/20 text-rose-200'
                        : 'border-amber-400/30 bg-slate-900/70 text-amber-200'
                    }`}
                  >
                    <span className="font-semibold">{sub.name}</span>
                    <span className="text-slate-400">·</span>
                    <span>{formatCurrency(sub.cost)}</span>
                    <span className="text-slate-400">·</span>
                    <span>{getRenewalLabel(sub.daysUntil)}</span>
                  </span>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* KPI Summary Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Normalized Monthly Spend
              </span>
              <div className="rounded-lg bg-indigo-500/15 p-2 text-indigo-400">
                <DollarSign className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">
              {formatCurrency(metrics.monthlySpend)}
            </p>
            <p className="mt-1 text-xs text-slate-400">Includes yearly plans amortized ÷ 12</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Normalized Yearly Spend
              </span>
              <div className="rounded-lg bg-emerald-500/15 p-2 text-emerald-400">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">
              {formatCurrency(metrics.yearlySpend)}
            </p>
            <p className="mt-1 text-xs text-slate-400">Annualized run rate across all plans</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Active Subscriptions
              </span>
              <div className="rounded-lg bg-sky-500/15 p-2 text-sky-400">
                <CreditCard className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">
              {metrics.count}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Across {categoryBreakdown.length} {categoryBreakdown.length === 1 ? 'category' : 'categories'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Due Within 7 Days
              </span>
              <div
                className={`rounded-lg p-2 ${
                  metrics.urgentRenewals.length > 0
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                <CalendarClock className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-white tabular-nums">
              {metrics.urgentRenewals.length}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {metrics.urgentRenewals.length > 0
                ? 'Upcoming or overdue renewals'
                : 'No immediate renewals'}
            </p>
          </div>
        </section>

        {/* Main Workspace: Left (List + Category Breakdown) & Right (Add Form) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-8">
            {/* Subscriptions List */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80">
              <div className="flex flex-col gap-3 border-b border-slate-800 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">Your Subscriptions</h2>
                  <p className="text-xs text-slate-400">
                    Renewals within 7 days or overdue are highlighted automatically.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by category"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === 'All' ? 'All Categories' : cat}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Sort subscriptions"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="renewal">Sort: Next Renewal</option>
                    <option value="cost-desc">Sort: Highest Monthly Cost</option>
                    <option value="name">Sort: Name (A–Z)</option>
                  </select>
                </div>
              </div>

              {loading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin text-indigo-400" />
                  Loading subscriptions...
                </div>
              ) : visibleSubscriptions.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-sm font-medium text-slate-300">No subscriptions found</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Add a recurring plan using the form to start tracking spend.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-800/80">
                  {visibleSubscriptions.map((sub) => {
                    const catStyle = getCategoryStyle(sub.category);
                    const isOverdue = sub.daysUntil !== null && sub.daysUntil < 0;
                    const rowHighlight = sub.dueSoon
                      ? isOverdue
                        ? 'bg-rose-500/[0.06] border-l-2 border-l-rose-500'
                        : 'bg-amber-500/[0.06] border-l-2 border-l-amber-400'
                      : 'hover:bg-slate-800/40';

                    return (
                      <div
                        key={sub.id}
                        className={`flex flex-col gap-4 p-4 transition sm:flex-row sm:items-center sm:justify-between sm:px-5 ${rowHighlight}`}
                      >
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate text-sm font-semibold text-white">{sub.name}</h3>
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${catStyle.badge}`}
                            >
                              {sub.category}
                            </span>
                            {sub.dueSoon && (
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  isOverdue
                                    ? 'bg-rose-500/20 text-rose-300'
                                    : 'bg-amber-500/20 text-amber-300'
                                }`}
                              >
                                <AlertTriangle className="h-3 w-3" />
                                {getRenewalLabel(sub.daysUntil)}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                            <span>
                              Next renewal:{' '}
                              <strong className="font-medium text-slate-200">
                                {formatRenewalDate(sub.nextRenewalDate)}
                              </strong>
                            </span>
                            {!sub.dueSoon && (
                              <span className="text-slate-500">{getRenewalLabel(sub.daysUntil)}</span>
                            )}
                            <span className="capitalize">Cycle: {sub.billingCycle}</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-5 sm:justify-end">
                          <div className="text-left sm:text-right">
                            <p className="text-sm font-semibold text-white tabular-nums">
                              {formatCurrency(sub.cost)}
                              <span className="text-xs font-normal text-slate-400">
                                /{sub.billingCycle === 'yearly' ? 'yr' : 'mo'}
                              </span>
                            </p>
                            {sub.billingCycle === 'yearly' ? (
                              <p className="text-[11px] text-slate-400 tabular-nums">
                                ≈ {formatCurrency(sub.monthlyEquivalent)}/mo
                              </p>
                            ) : (
                              <p className="text-[11px] text-slate-500 tabular-nums">
                                {formatCurrency(sub.yearlyEquivalent)}/yr
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteSubscription(sub.id)}
                            disabled={deletingId === sub.id}
                            title={`Cancel ${sub.name}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50"
                          >
                            {deletingId === sub.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                            Cancel
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Category Breakdown */}
            <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-indigo-400" />
                  <h2 className="text-base font-semibold text-white">Spend by Category</h2>
                </div>
                <span className="text-xs text-slate-400">Normalized monthly share</span>
              </div>

              {categoryBreakdown.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Category analytics will appear once subscriptions are added.
                </p>
              ) : (
                <div className="space-y-4">
                  {categoryBreakdown.map((item) => {
                    const style = getCategoryStyle(item.category);
                    return (
                      <div key={item.category} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className={`h-2.5 w-2.5 rounded-full ${style.dot}`} />
                            <span className="font-medium text-slate-200">{item.category}</span>
                            <span className="text-slate-500">
                              ({item.count} {item.count === 1 ? 'plan' : 'plans'})
                            </span>
                          </div>
                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="font-semibold text-white">
                              {formatCurrency(item.monthlyTotal)}/mo
                            </span>
                            <span className="w-10 text-right text-slate-400">{item.percentage}%</span>
                          </div>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                            style={{ width: `${Math.max(item.percentage, 3)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Add Subscription Form */}
          <aside className="lg:col-span-4">
            <section className="sticky top-24 rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
                  <Plus className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-white">Add Subscription</h2>
                  <p className="text-xs text-slate-400">Track a new recurring charge</p>
                </div>
              </div>

              <form onSubmit={handleAddSubscription} className="space-y-4">
                <div>
                  <label htmlFor="sub-name" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Service Name
                  </label>
                  <input
                    id="sub-name"
                    type="text"
                    required
                    placeholder="e.g. Figma Pro, AWS, Notion"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="sub-cost" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Cost (USD)
                    </label>
                    <input
                      id="sub-cost"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="15.99"
                      value={form.cost}
                      onChange={(e) => setForm((f) => ({ ...f, cost: e.target.value }))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none tabular-nums"
                    />
                  </div>

                  <div>
                    <label htmlFor="sub-cycle" className="mb-1.5 block text-xs font-medium text-slate-300">
                      Billing Cycle
                    </label>
                    <select
                      id="sub-cycle"
                      value={form.billingCycle}
                      onChange={(e) => setForm((f) => ({ ...f, billingCycle: e.target.value }))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="sub-date" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Next Renewal Date
                  </label>
                  <input
                    id="sub-date"
                    type="date"
                    required
                    value={form.nextRenewalDate}
                    onChange={(e) => setForm((f) => ({ ...f, nextRenewalDate: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="sub-category" className="mb-1.5 block text-xs font-medium text-slate-300">
                    Category
                  </label>
                  <select
                    id="sub-category"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {formError && (
                  <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Add Subscription
                    </>
                  )}
                </button>
              </form>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
