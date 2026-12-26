import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ClipboardList,
  FileCheck2,
  Gauge,
  Plus,
  Ruler,
  Scale,
  Timer,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { Button, Card, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { cn, daysUntil, formatCurrency, formatDate, formatDateTime } from '@/lib/utils';

export function DashboardPage() {
  const db = useAppStore((s) => s.db);
  const navigate = useNavigate();
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const activeInstruments = useMemo(
    () =>
      db.instruments.filter(
        (i) => !i.archived && (categoryFilter === 'all' || i.measurementCategory === categoryFilter)
      ),
    [db.instruments, categoryFilter]
  );

  const activeJobs = useMemo(
    () =>
      db.jobs.filter((j) => {
        if (j.archived) return false;
        if (categoryFilter === 'all') return true;
        const ins = db.instruments.find((i) => i.id === j.instrumentId);
        return ins?.measurementCategory === categoryFilter;
      }),
    [db.jobs, db.instruments, categoryFilter]
  );

  const instrumentsDueCount = activeInstruments.filter((i) => {
    const d = daysUntil(i.dueDate);
    return d !== null && d <= db.settings.dueSoonDays;
  }).length;

  const overdueCount = activeInstruments.filter((i) => {
    const d = daysUntil(i.dueDate);
    return d !== null && d < 0;
  }).length;

  const receivedJobsCount = activeJobs.filter((j) =>
    ['received', 'in_progress', 'pending_review', 'approved'].includes(j.status)
  ).length;

  const documentedReadingsCount = useMemo(() => {
    const jobIds = new Set(activeJobs.map((j) => j.id));
    return db.readings.filter((r) => jobIds.has(r.jobId)).length;
  }, [db.readings, activeJobs]);

  const outsideBoundsCount = useMemo(() => {
    const jobIds = new Set(activeJobs.map((j) => j.id));
    return db.readings.filter((r) => jobIds.has(r.jobId) && r.comparison === 'outside_tolerance').length;
  }, [db.readings, activeJobs]);

  const pendingReviewsCount = activeJobs.filter((j) => j.status === 'pending_review').length;

  const certificateRecordsCount = db.reviews.filter(
    (r) => !r.archived && (r.status === 'finalized_demo' || r.status === 'amended')
  ).length;

  const avgTurnaroundDays = useMemo(() => {
    const completed = db.jobs.filter((j) => j.receivedDate && (j.status === 'released' || j.status === 'approved'));
    if (completed.length === 0) return 0;
    const totalDays = completed.reduce((sum, j) => {
      const start = new Date(j.receivedDate).getTime();
      const end = new Date(j.updatedAt).getTime();
      const diff = Math.max(1, Math.round((end - start) / 86400000));
      return sum + diff;
    }, 0);
    return Math.round((totalDays / completed.length) * 10) / 10;
  }, [db.jobs]);

  const expiredStandards = db.standards.filter((s) => !s.archived && (daysUntil(s.validUntilDate) ?? 999) < 0);
  const outstandingBalance = db.billings
    .filter((b) => b.status !== 'voided' && b.status !== 'reversed' && !b.archived)
    .reduce((sum, b) => sum + b.balance, 0);

  // Due-date matrix buckets by measurement category
  const dueMatrix = useMemo(() => {
    const categories = Array.from(new Set(db.instruments.filter((i) => !i.archived).map((i) => i.measurementCategory)));
    return categories.map((cat) => {
      const items = db.instruments.filter((i) => !i.archived && i.measurementCategory === cat);
      let overdue = 0;
      let d30 = 0;
      let d90 = 0;
      let later = 0;
      for (const item of items) {
        const d = daysUntil(item.dueDate) ?? 999;
        if (d < 0) overdue++;
        else if (d <= 30) d30++;
        else if (d <= 90) d90++;
        else later++;
      }
      return { category: cat, total: items.length, overdue, d30, d90, later };
    });
  }, [db.instruments]);

  // Job pipeline chart data
  const jobStageChart = useMemo(() => {
    const stages = [
      { key: 'scheduled', label: 'Scheduled', color: '#64748b' },
      { key: 'received', label: 'Received', color: '#0284c7' },
      { key: 'in_progress', label: 'In Progress', color: '#2563eb' },
      { key: 'pending_review', label: 'Review', color: '#d97706' },
      { key: 'approved', label: 'Approved', color: '#059669' },
      { key: 'released', label: 'Released', color: '#0d9488' },
      { key: 'rejected', label: 'Rejected', color: '#e11d48' },
    ];
    return stages.map((s) => ({
      ...s,
      count: activeJobs.filter((j) => j.status === s.key).length,
    }));
  }, [activeJobs]);

  // Instrument due-date timeline (sorted soonest first)
  const timelineItems = useMemo(() => {
    return [...activeInstruments]
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
      .slice(0, 7);
  }, [activeInstruments]);

  const categories = ['all', ...db.settings.dictionaries.measurementCategories];

  const kpis = [
    {
      label: 'Instruments Due (≤30d)',
      value: instrumentsDueCount,
      sub: overdueCount > 0 ? `${overdueCount} overdue` : 'None overdue',
      subTone: overdueCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400',
      icon: Gauge,
      to: '/instruments',
    },
    {
      label: 'Active / Received Jobs',
      value: receivedJobsCount,
      sub: `${activeJobs.filter((j) => j.status === 'scheduled').length} scheduled`,
      subTone: 'text-slate-500 dark:text-slate-400',
      icon: ClipboardList,
      to: '/jobs',
    },
    {
      label: 'Documented Readings',
      value: documentedReadingsCount,
      sub: outsideBoundsCount > 0 ? `${outsideBoundsCount} outside bound` : 'All within/manual',
      subTone: outsideBoundsCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400',
      icon: Ruler,
      to: '/readings',
    },
    {
      label: 'Reviews Pending',
      value: pendingReviewsCount,
      sub: 'Awaiting disposition',
      subTone: pendingReviewsCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500',
      icon: FileCheck2,
      to: '/reviews',
    },
    {
      label: 'DEMO Certificate Records',
      value: certificateRecordsCount,
      sub: `${formatCurrency(outstandingBalance, db.settings.currency)} open bal.`,
      subTone: 'text-slate-500 dark:text-slate-400',
      icon: Scale,
      to: '/reviews',
    },
    {
      label: 'Avg Turnaround',
      value: `${avgTurnaroundDays}d`,
      sub: 'Received → released',
      subTone: 'text-electric-600 dark:text-electric-400',
      icon: Timer,
      to: '/reports',
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Calibration Operations Dashboard"
        subtitle="Live workspace summary derived from locally persisted demonstration records."
        actions={
          <>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter dashboard by measurement category"
              className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 focus:border-electric-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c === 'all' ? 'All Categories' : c}
                </option>
              ))}
            </select>
            <Button variant="outline" size="sm" onClick={() => navigate('/calendar')}>
              <CalendarClock className="h-3.5 w-3.5" />
              Due Matrix
            </Button>
            <Button size="sm" onClick={() => navigate('/jobs?new=1')}>
              <Plus className="h-3.5 w-3.5" />
              New Job Intake
            </Button>
          </>
        }
      />

      {/* Alert strip for real exceptions */}
      {(overdueCount > 0 || expiredStandards.length > 0 || outsideBoundsCount > 0) && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="font-medium">Attention required:</span>
          {overdueCount > 0 && (
            <button
              type="button"
              onClick={() => navigate('/instruments?status=overdue')}
              className="underline decoration-amber-400 hover:text-amber-700 cursor-pointer"
            >
              {overdueCount} instrument(s) overdue
            </button>
          )}
          {expiredStandards.length > 0 && (
            <button
              type="button"
              onClick={() => navigate('/standards')}
              className="underline decoration-amber-400 hover:text-amber-700 cursor-pointer"
            >
              {expiredStandards.length} reference standard(s) expired
            </button>
          )}
          {outsideBoundsCount > 0 && (
            <button
              type="button"
              onClick={() => navigate('/readings')}
              className="underline decoration-amber-400 hover:text-amber-700 cursor-pointer"
            >
              {outsideBoundsCount} reading(s) outside entered bound
            </button>
          )}
        </div>
      )}

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => navigate(kpi.to)}
              className="text-left group cursor-pointer"
            >
              <Card className="p-3.5 h-full transition-colors group-hover:border-electric-300 dark:group-hover:border-electric-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    {kpi.label}
                  </span>
                  <Icon className="h-3.5 w-3.5 text-electric-600 dark:text-electric-400 shrink-0" />
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 font-mono-num">
                  {kpi.value}
                </div>
                <div className={cn('mt-1 text-[11px] font-medium truncate', kpi.subTone)}>
                  {kpi.sub}
                </div>
              </Card>
            </button>
          );
        })}
      </div>

      {/* Primary LEO CalibrateX Focus: Instrument Timeline + Due-Date Matrix */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Instrument Due-Date Timeline */}
        <Card className="xl:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Instrument Due-Date Timeline
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Ordered by next manually entered due date
              </p>
            </div>
            <Button variant="ghost" size="xs" onClick={() => navigate('/instruments')}>
              View Registry <ArrowRight className="h-3 w-3" />
            </Button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {timelineItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No instruments match the current filter.
              </div>
            ) : (
              timelineItems.map((ins) => {
                const cli = db.clients.find((c) => c.id === ins.clientId);
                const d = daysUntil(ins.dueDate);
                const progressPct =
                  d === null ? 0 : d < 0 ? 100 : Math.max(8, Math.min(100, Math.round((1 - d / 365) * 100)));
                return (
                  <button
                    key={ins.id}
                    type="button"
                    onClick={() => navigate(`/instruments/${ins.id}`)}
                    className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <div className="w-[128px] shrink-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 font-mono">
                        {ins.instrumentIdLabel}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {cli?.aliasName ?? '—'}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="text-slate-600 dark:text-slate-300 truncate">
                          {ins.measurementCategory} · {ins.rangeLabel}
                        </span>
                        <span
                          className={cn(
                            'font-mono-num font-medium shrink-0 ml-2',
                            d !== null && d < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : d !== null && d <= 30
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500 dark:text-slate-400'
                          )}
                        >
                          {d === null ? '—' : d < 0 ? `${Math.abs(d)}d overdue` : `${d}d left`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            d !== null && d < 0
                              ? 'bg-rose-500'
                              : d !== null && d <= 30
                              ? 'bg-amber-500'
                              : 'bg-electric-500'
                          )}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                    <div className="hidden sm:flex flex-col items-end shrink-0 w-[108px]">
                      <span className="text-[11px] font-mono-num text-slate-700 dark:text-slate-300">
                        {formatDate(ins.dueDate, db.settings.dateFormat)}
                      </span>
                      <div className="mt-0.5">
                        <StatusBadge status={ins.status} />
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Due-Date Matrix */}
        <Card className="xl:col-span-5 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Due-Date Matrix by Category
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click a row to filter instruments
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                  <th className="py-2.5 pl-4 pr-2 text-left">Category</th>
                  <th className="px-2 py-2.5 text-center text-rose-600 dark:text-rose-400">Overdue</th>
                  <th className="px-2 py-2.5 text-center text-amber-600 dark:text-amber-400">≤30d</th>
                  <th className="px-2 py-2.5 text-center text-electric-600 dark:text-electric-400">31–90d</th>
                  <th className="py-2.5 pl-2 pr-4 text-center">90d+</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dueMatrix.map((row) => (
                  <tr
                    key={row.category}
                    onClick={() => navigate(`/instruments?category=${encodeURIComponent(row.category)}`)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 pl-4 pr-2 font-medium text-slate-800 dark:text-slate-200">
                      {row.category}
                    </td>
                    <td className="px-2 py-2.5 text-center font-mono-num">
                      <span
                        className={cn(
                          'inline-flex h-6 min-w-6 items-center justify-center rounded px-1.5 text-[11px] font-semibold',
                          row.overdue > 0
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                            : 'text-slate-300 dark:text-slate-700'
                        )}
                      >
                        {row.overdue}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-center font-mono-num">
                      <span
                        className={cn(
                          'inline-flex h-6 min-w-6 items-center justify-center rounded px-1.5 text-[11px] font-semibold',
                          row.d30 > 0
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                            : 'text-slate-300 dark:text-slate-700'
                        )}
                      >
                        {row.d30}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-center font-mono-num">
                      <span
                        className={cn(
                          'inline-flex h-6 min-w-6 items-center justify-center rounded px-1.5 text-[11px] font-semibold',
                          row.d90 > 0
                            ? 'bg-electric-100 text-electric-700 dark:bg-electric-950 dark:text-electric-300'
                            : 'text-slate-300 dark:text-slate-700'
                        )}
                      >
                        {row.d90}
                      </span>
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-center font-mono-num">
                      <span
                        className={cn(
                          'inline-flex h-6 min-w-6 items-center justify-center rounded px-1.5 text-[11px] font-medium',
                          row.later > 0
                            ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            : 'text-slate-300 dark:text-slate-700'
                        )}
                      >
                        {row.later}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-200 px-4 py-2.5 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/40 flex items-center justify-between text-[11px] text-slate-500">
            <span>Total active instruments: {db.instruments.filter((i) => !i.archived).length}</span>
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="text-electric-600 hover:text-electric-700 font-medium cursor-pointer"
            >
              Open Full Analytics →
            </button>
          </div>
        </Card>
      </div>

      {/* Bottom Row: Job Stage Chart + Working Queue + Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5 p-4">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Job Pipeline by Stage
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Click a bar to drill into matching jobs
              </p>
            </div>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={jobStageChart} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(37, 99, 235, 0.08)' }}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[4, 4, 0, 0]}
                  onClick={(data) => {
                    if (data && data.key) navigate(`/jobs?status=${data.key}`);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  {jobStageChart.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Active Working Queue */}
        <Card className="lg:col-span-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Active Working Queue
            </h2>
            <Button variant="ghost" size="xs" onClick={() => navigate('/jobs')}>
              All Jobs
            </Button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[245px] overflow-y-auto">
            {activeJobs
              .filter((j) => ['received', 'in_progress', 'pending_review'].includes(j.status))
              .slice(0, 6)
              .map((j) => {
                const ins = db.instruments.find((i) => i.id === j.instrumentId);
                return (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => navigate(`/jobs/${j.id}`)}
                    className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 font-mono">
                        {j.refCode} · {ins?.instrumentIdLabel ?? '—'}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {j.serviceScopeLabel}
                      </div>
                    </div>
                    <StatusBadge status={j.status} />
                  </button>
                );
              })}
          </div>
        </Card>

        {/* Recent Activity */}
        <Card className="lg:col-span-3 overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recent Activity
            </h2>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[245px] overflow-y-auto">
            {db.activityLog.slice(0, 6).map((a) => (
              <div key={a.id} className="px-4 py-2.5">
                <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug">
                  {a.summary}
                </div>
                <div className="mt-1 text-[10px] text-slate-400">
                  {a.actor} · {formatDateTime(a.timestamp)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
