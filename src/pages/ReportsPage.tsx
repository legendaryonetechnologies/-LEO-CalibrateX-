import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useAppStore } from '@/store/useAppStore';
import { Button, Card, PageHeader, Select, StatusBadge } from '@/components/ui/Primitives';
import { daysUntil, formatCurrency, formatDate } from '@/lib/utils';
import { exportRowsToCsv, exportRowsToExcel } from '@/lib/exports';

const PIE_COLORS = ['#2563eb', '#059669', '#d97706', '#e11d48', '#64748b', '#0d9488'];

export function ReportsPage() {
  const db = useAppStore((s) => s.db);
  const [reportTab, setReportTab] = useState<'due' | 'jobs' | 'readings' | 'billing'>('due');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const dueRows = useMemo(() => {
    return db.instruments
      .filter((i) => !i.archived && (categoryFilter === 'all' || i.measurementCategory === categoryFilter))
      .map((i) => {
        const d = daysUntil(i.dueDate);
        return {
          refCode: i.refCode,
          instrumentId: i.instrumentIdLabel,
          clientAlias: db.clients.find((c) => c.id === i.clientId)?.aliasName ?? '',
          category: i.measurementCategory,
          dueDate: i.dueDate,
          daysLeft: d ?? 0,
          status: i.status,
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [db.instruments, db.clients, categoryFilter]);

  const categoryDistribution = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of dueRows) {
      map.set(r.category, (map.get(r.category) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [dueRows]);

  const comparisonSummary = useMemo(() => {
    const within = db.readings.filter((r) => r.comparison === 'within_tolerance').length;
    const outside = db.readings.filter((r) => r.comparison === 'outside_tolerance').length;
    const manual = db.readings.filter((r) => r.comparison === 'manual_only').length;
    return [
      { name: 'Within Bound', value: within },
      { name: 'Outside Bound', value: outside },
      { name: 'Manual Review', value: manual },
    ];
  }, [db.readings]);

  const billingSummary = useMemo(() => {
    const active = db.billings.filter((b) => b.status !== 'voided' && b.status !== 'reversed');
    return {
      totalFee: active.reduce((s, b) => s + b.serviceFee, 0),
      totalPaid: active.reduce((s, b) => s + b.paid, 0),
      totalBalance: active.reduce((s, b) => s + b.balance, 0),
      rows: db.billings.map((b) => ({
        invoiceNumber: b.invoiceNumber,
        client: db.clients.find((c) => c.id === b.clientId)?.aliasName ?? '',
        serviceFee: b.serviceFee,
        paid: b.paid,
        balance: b.balance,
        status: b.status,
      })),
    };
  }, [db.billings, db.clients]);

  const handleExport = (kind: 'csv' | 'xlsx') => {
    if (reportTab === 'due') {
      if (kind === 'csv') exportRowsToCsv('leo-calibratex-due-report.csv', dueRows);
      else exportRowsToExcel('leo-calibratex-due-report.xlsx', 'DueReport', dueRows);
    } else if (reportTab === 'billing') {
      if (kind === 'csv') exportRowsToCsv('leo-calibratex-billing-report.csv', billingSummary.rows);
      else exportRowsToExcel('leo-calibratex-billing-report.xlsx', 'BillingReport', billingSummary.rows);
    } else if (reportTab === 'readings') {
      const rows = db.readings.map((r) => ({
        refCode: r.refCode,
        parameter: r.parameter,
        nominal: r.nominalValue,
        observed: r.enteredObservation,
        difference: r.difference ?? '',
        comparison: r.comparison,
        recorder: r.recorder,
      }));
      if (kind === 'csv') exportRowsToCsv('leo-calibratex-readings-report.csv', rows);
      else exportRowsToExcel('leo-calibratex-readings-report.xlsx', 'ReadingsReport', rows);
    } else {
      const rows = db.jobs.map((j) => ({
        refCode: j.refCode,
        workOrder: j.workOrderLabel,
        scope: j.serviceScopeLabel,
        coordinator: j.coordinator,
        requestedDate: j.requestedDate,
        receivedDate: j.receivedDate,
        status: j.status,
      }));
      if (kind === 'csv') exportRowsToCsv('leo-calibratex-jobs-report.csv', rows);
      else exportRowsToExcel('leo-calibratex-jobs-report.xlsx', 'JobsReport', rows);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Computed directly from your persisted records and active filters."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
              <Download className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </Button>
          </>
        }
      />

      <Card className="p-3 no-print flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
          {[
            { id: 'due', label: 'Due & Overdue' },
            { id: 'jobs', label: 'Job Workload' },
            { id: 'readings', label: 'Readings Summary' },
            { id: 'billing', label: 'Billing & Balances' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setReportTab(t.id as typeof reportTab)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                reportTab === t.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {reportTab === 'due' && (
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-8 text-xs w-auto"
          >
            <option value="all">All Categories</option>
            {db.settings.dictionaries.measurementCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h3 className="text-sm font-semibold mb-3">Instruments by Category</h3>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryDistribution} margin={{ left: -20, right: 8 }}>
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="value" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="text-sm font-semibold mb-3">Reading Comparison Breakdown</h3>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={comparisonSummary}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={78}
                  label
                >
                  {comparisonSummary.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        {reportTab === 'due' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-950/50 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2.5 pl-4 text-left">Instrument ID</th>
                  <th className="px-2 py-2.5 text-left">Client Alias</th>
                  <th className="px-2 py-2.5 text-left">Category</th>
                  <th className="px-2 py-2.5 text-left">Due Date</th>
                  <th className="px-2 py-2.5 text-right">Days Left</th>
                  <th className="py-2.5 pr-4 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {dueRows.map((r) => (
                  <tr key={r.refCode}>
                    <td className="py-2.5 pl-4 font-mono font-semibold">{r.instrumentId}</td>
                    <td className="px-2 py-2.5">{r.clientAlias}</td>
                    <td className="px-2 py-2.5">{r.category}</td>
                    <td className="px-2 py-2.5 font-mono-num">{formatDate(r.dueDate, db.settings.dateFormat)}</td>
                    <td className="px-2 py-2.5 text-right font-mono-num">{r.daysLeft}</td>
                    <td className="py-2.5 pr-4"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportTab === 'billing' && (
          <div>
            <div className="grid grid-cols-3 gap-3 p-4 border-b border-slate-200 dark:border-slate-800 text-xs">
              <div>
                <div className="text-slate-500">Active Fees</div>
                <div className="font-mono-num text-base font-semibold">{formatCurrency(billingSummary.totalFee, db.settings.currency)}</div>
              </div>
              <div>
                <div className="text-slate-500">Collected (Simulated)</div>
                <div className="font-mono-num text-base font-semibold text-emerald-600">{formatCurrency(billingSummary.totalPaid, db.settings.currency)}</div>
              </div>
              <div>
                <div className="text-slate-500">Outstanding Balance</div>
                <div className="font-mono-num text-base font-semibold text-amber-600">{formatCurrency(billingSummary.totalBalance, db.settings.currency)}</div>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50/70 dark:bg-slate-950/50 text-[11px] text-slate-500">
                  <tr>
                    <th className="py-2.5 pl-4 text-left">Invoice</th>
                    <th className="px-2 py-2.5 text-left">Client</th>
                    <th className="px-2 py-2.5 text-right">Fee</th>
                    <th className="px-2 py-2.5 text-right">Paid</th>
                    <th className="px-2 py-2.5 text-right">Balance</th>
                    <th className="py-2.5 pr-4 text-left">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {billingSummary.rows.map((r) => (
                    <tr key={r.invoiceNumber}>
                      <td className="py-2.5 pl-4 font-mono font-semibold">{r.invoiceNumber}</td>
                      <td className="px-2 py-2.5">{r.client}</td>
                      <td className="px-2 py-2.5 text-right font-mono-num">{formatCurrency(r.serviceFee, db.settings.currency)}</td>
                      <td className="px-2 py-2.5 text-right font-mono-num">{formatCurrency(r.paid, db.settings.currency)}</td>
                      <td className="px-2 py-2.5 text-right font-mono-num font-semibold">{formatCurrency(r.balance, db.settings.currency)}</td>
                      <td className="py-2.5 pr-4"><StatusBadge status={r.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {reportTab === 'jobs' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-950/50 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2.5 pl-4 text-left">Job Ref</th>
                  <th className="px-2 py-2.5 text-left">Work Order</th>
                  <th className="px-2 py-2.5 text-left">Scope</th>
                  <th className="px-2 py-2.5 text-left">Coordinator</th>
                  <th className="px-2 py-2.5 text-left">Requested</th>
                  <th className="py-2.5 pr-4 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.jobs.map((j) => (
                  <tr key={j.id}>
                    <td className="py-2.5 pl-4 font-mono font-semibold">{j.refCode}</td>
                    <td className="px-2 py-2.5 font-mono">{j.workOrderLabel}</td>
                    <td className="px-2 py-2.5">{j.serviceScopeLabel}</td>
                    <td className="px-2 py-2.5">{j.coordinator}</td>
                    <td className="px-2 py-2.5 font-mono-num">{formatDate(j.requestedDate, db.settings.dateFormat)}</td>
                    <td className="py-2.5 pr-4"><StatusBadge status={j.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {reportTab === 'readings' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-950/50 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2.5 pl-4 text-left">Ref</th>
                  <th className="px-2 py-2.5 text-left">Parameter</th>
                  <th className="px-2 py-2.5 text-right">Nominal</th>
                  <th className="px-2 py-2.5 text-right">Observed</th>
                  <th className="px-2 py-2.5 text-right">Diff</th>
                  <th className="py-2.5 pr-4 text-left">Comparison</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.readings.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pl-4 font-mono">{r.refCode}</td>
                    <td className="px-2 py-2.5">{r.parameter}</td>
                    <td className="px-2 py-2.5 text-right font-mono-num">{r.nominalValue} {r.unit}</td>
                    <td className="px-2 py-2.5 text-right font-mono-num">{r.enteredObservation}</td>
                    <td className="px-2 py-2.5 text-right font-mono-num">{r.difference ?? '—'}</td>
                    <td className="py-2.5 pr-4"><StatusBadge status={r.comparison} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
