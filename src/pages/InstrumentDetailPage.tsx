import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, CalendarClock, ClipboardList, FileCheck2, ReceiptIndianRupee } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Button, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { daysUntil, formatCurrency, formatDate } from '@/lib/utils';

export function InstrumentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const db = useAppStore((s) => s.db);

  const instrument = db.instruments.find((i) => i.id === id);
  if (!instrument) {
    return (
      <Card>
        <EmptyState
          title="Instrument not found"
          description="The requested instrument record does not exist in local storage."
          action={<Button size="sm" onClick={() => navigate('/instruments')}>Back to Registry</Button>}
        />
      </Card>
    );
  }

  const client = db.clients.find((c) => c.id === instrument.clientId);
  const linkedJobs = db.jobs.filter((j) => j.instrumentId === instrument.id);
  const linkedBillings = db.billings.filter((b) => b.instrumentId === instrument.id);
  const d = daysUntil(instrument.dueDate);

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${instrument.instrumentIdLabel} (${instrument.refCode})`}
        subtitle={`${client?.aliasName ?? '—'} · ${instrument.measurementCategory} · ${instrument.rangeLabel}`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/instruments')}>
              <ArrowLeft className="h-3.5 w-3.5" /> Registry
            </Button>
            <Button size="sm" onClick={() => navigate(`/jobs?new=1&instrumentId=${instrument.id}`)}>
              <Plus className="h-3.5 w-3.5" /> Create Job Intake
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Asset Specification (Demo Record)</h2>
            <StatusBadge status={instrument.archived ? 'archived' : instrument.status} />
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-xs">
            <div>
              <dt className="text-slate-500">Client Alias</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{client?.aliasName ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Serial / Model Label</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{instrument.serialModelLabel}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Category</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{instrument.measurementCategory}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Range Label</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{instrument.rangeLabel}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Location</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{instrument.location}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Manual Interval</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">{instrument.intervalMonths} months</dd>
            </div>
            <div>
              <dt className="text-slate-500">Last Date</dt>
              <dd className="font-mono-num font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                {formatDate(instrument.lastDate, db.settings.dateFormat)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Entered Due Date</dt>
              <dd className="font-mono-num font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                {formatDate(instrument.dueDate, db.settings.dateFormat)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Days Remaining</dt>
              <dd className="font-mono-num font-semibold mt-0.5 text-slate-900 dark:text-slate-100">
                {d === null ? '—' : d < 0 ? `${Math.abs(d)}d overdue` : `${d}d`}
              </dd>
            </div>
          </dl>
          {instrument.notes && (
            <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-400">
              {instrument.notes}
            </div>
          )}
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <CalendarClock className="h-4 w-4 text-electric-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Linked Summary</h2>
          </div>
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Jobs recorded</span>
              <span className="font-mono-num font-semibold">{linkedJobs.length}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Readings logged</span>
              <span className="font-mono-num font-semibold">
                {db.readings.filter((r) => linkedJobs.some((j) => j.id === r.jobId)).length}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Review records</span>
              <span className="font-mono-num font-semibold">
                {db.reviews.filter((rv) => linkedJobs.some((j) => j.id === rv.jobId)).length}
              </span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-500">Total billed (demo)</span>
              <span className="font-mono-num font-semibold">
                {formatCurrency(
                  linkedBillings.reduce((s, b) => s + b.serviceFee, 0),
                  db.settings.currency
                )}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Linked Jobs Timeline */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-electric-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Calibration Job History</h2>
          </div>
        </div>
        {linkedJobs.length === 0 ? (
          <EmptyState
            title="No jobs yet"
            description="Start an intake job to log readings, review disposition, and release records for this instrument."
            action={
              <Button size="sm" onClick={() => navigate(`/jobs?new=1&instrumentId=${instrument.id}`)}>
                <Plus className="h-3.5 w-3.5" /> Create Job Intake
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-950/50 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2.5 pl-4 text-left">Job Ref</th>
                  <th className="px-2 py-2.5 text-left">Work Order</th>
                  <th className="px-2 py-2.5 text-left">Service Scope</th>
                  <th className="px-2 py-2.5 text-left">Requested</th>
                  <th className="px-2 py-2.5 text-left">Readings</th>
                  <th className="px-2 py-2.5 text-left">Review</th>
                  <th className="px-2 py-2.5 text-left">Billing</th>
                  <th className="py-2.5 pr-4 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {linkedJobs.map((j) => {
                  const rdgCount = db.readings.filter((r) => r.jobId === j.id).length;
                  const rev = db.reviews.find((r) => r.jobId === j.id);
                  const bil = db.billings.find((b) => b.jobId === j.id);
                  return (
                    <tr key={j.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pl-4">
                        <button
                          type="button"
                          onClick={() => navigate(`/jobs/${j.id}`)}
                          className="font-mono font-semibold text-electric-600 hover:underline cursor-pointer"
                        >
                          {j.refCode}
                        </button>
                      </td>
                      <td className="px-2 py-2.5 font-mono text-slate-600 dark:text-slate-300">{j.workOrderLabel}</td>
                      <td className="px-2 py-2.5">{j.serviceScopeLabel}</td>
                      <td className="px-2 py-2.5 font-mono-num">{formatDate(j.requestedDate, db.settings.dateFormat)}</td>
                      <td className="px-2 py-2.5 font-mono-num">{rdgCount} row(s)</td>
                      <td className="px-2 py-2.5">
                        {rev ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/reviews/${rev.id}`)}
                            className="inline-flex items-center gap-1 text-electric-600 hover:underline cursor-pointer"
                          >
                            <FileCheck2 className="h-3 w-3" /> {rev.certificateDraftId}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-2 py-2.5">
                        {bil ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/billing/${bil.id}`)}
                            className="inline-flex items-center gap-1 text-electric-600 hover:underline cursor-pointer"
                          >
                            <ReceiptIndianRupee className="h-3 w-3" /> {bil.invoiceNumber}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 pr-4"><StatusBadge status={j.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
