import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, ReceiptIndianRupee } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { BrandLogo, Button, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { formatDate, formatDateTime } from '@/lib/utils';

export function ReviewDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const db = useAppStore((s) => s.db);

  const review = db.reviews.find((r) => r.id === id);
  if (!review) {
    return (
      <Card>
        <EmptyState
          title="Review record not found"
          description="Return to the reviews list to open an existing record."
          action={<Button size="sm" onClick={() => navigate('/reviews')}>Back to Reviews</Button>}
        />
      </Card>
    );
  }

  const job = db.jobs.find((j) => j.id === review.jobId);
  const ins = job ? db.instruments.find((i) => i.id === job.instrumentId) : undefined;
  const cli = job ? db.clients.find((c) => c.id === job.clientId) : undefined;
  const readings = job ? db.readings.filter((r) => r.jobId === job.id) : [];

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${review.certificateDraftId} (${review.version})`}
        subtitle="Printable DEMO certificate record — fictional administrative output only."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/reviews')}>
              <ArrowLeft className="h-3.5 w-3.5" /> Reviews
            </Button>
            {job && (
              <Button variant="outline" size="sm" onClick={() => navigate(`/billing?jobId=${job.id}`)}>
                <ReceiptIndianRupee className="h-3.5 w-3.5" /> Release & Bill
              </Button>
            )}
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print DEMO Record
            </Button>
          </>
        }
      />

      {/* Printable Certificate Sheet */}
      <Card className="print-sheet p-6 sm:p-8 relative overflow-hidden">
        <div className="pointer-events-none select-none absolute right-6 top-20 -rotate-12 text-5xl sm:text-6xl font-black tracking-widest text-rose-500/10 uppercase">
          DEMO ONLY
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-700">
          <div>
            <BrandLogo />
            <div className="mt-2 text-xs text-slate-500">
              {db.settings.companyName} · {db.settings.labName}
              <br />
              {db.settings.addressLine}, {db.settings.cityState}
              <br />
              {db.settings.phoneDemo} · {db.settings.emailDemo}
            </div>
          </div>
          <div className="sm:text-right">
            <div className="inline-block rounded-full bg-rose-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:bg-rose-950 dark:text-rose-300">
              DEMO Record — Not Accredited
            </div>
            <div className="mt-2 font-mono text-lg font-bold text-slate-900 dark:text-slate-100">
              {review.certificateDraftId}
            </div>
            <div className="text-xs text-slate-500">
              Version {review.version} · Ref {review.refCode}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-slate-200 dark:border-slate-700 text-xs">
          <div>
            <div className="text-slate-500">Client Alias</div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{cli?.aliasName ?? '—'}</div>
          </div>
          <div>
            <div className="text-slate-500">Instrument ID</div>
            <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5">{ins?.instrumentIdLabel ?? '—'}</div>
          </div>
          <div>
            <div className="text-slate-500">Serial / Model</div>
            <div className="font-medium mt-0.5">{ins?.serialModelLabel ?? '—'}</div>
          </div>
          <div>
            <div className="text-slate-500">Category / Range</div>
            <div className="font-medium mt-0.5">{ins ? `${ins.measurementCategory} (${ins.rangeLabel})` : '—'}</div>
          </div>
          <div>
            <div className="text-slate-500">Job Reference</div>
            <div className="font-mono font-medium mt-0.5">{job?.refCode ?? '—'} ({job?.workOrderLabel ?? '—'})</div>
          </div>
          <div>
            <div className="text-slate-500">Review Date</div>
            <div className="font-mono-num font-medium mt-0.5">{formatDate(review.reviewDate, db.settings.dateFormat)}</div>
          </div>
          <div>
            <div className="text-slate-500">Reviewer</div>
            <div className="font-medium mt-0.5">{review.reviewer}</div>
          </div>
          <div>
            <div className="text-slate-500">Entered Disposition</div>
            <div className="mt-0.5"><StatusBadge status={review.enteredDisposition} /></div>
          </div>
        </div>

        <div className="py-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
            Recorded Readings Summary (Manual Demo Entries)
          </h3>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500">
                <tr>
                  <th className="p-2 text-left">Ref</th>
                  <th className="p-2 text-left">Parameter</th>
                  <th className="p-2 text-right">Nominal</th>
                  <th className="p-2 text-right">Observation</th>
                  <th className="p-2 text-right">Difference</th>
                  <th className="p-2 text-left">Tolerance</th>
                  <th className="p-2 text-left">Comparison</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {readings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-4 text-center text-slate-500">
                      No worksheet readings linked to this job.
                    </td>
                  </tr>
                ) : (
                  readings.map((r) => (
                    <tr key={r.id}>
                      <td className="p-2 font-mono">{r.refCode}</td>
                      <td className="p-2">{r.parameter}</td>
                      <td className="p-2 text-right font-mono-num">{r.nominalValue} {r.unit}</td>
                      <td className="p-2 text-right font-mono-num">{r.enteredObservation}</td>
                      <td className="p-2 text-right font-mono-num">{r.difference !== null ? r.difference : '—'}</td>
                      <td className="p-2">{r.toleranceLabel}</td>
                      <td className="p-2"><StatusBadge status={r.comparison} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {(review.amendmentReason || review.notes) && (
          <div className="rounded-lg bg-slate-50 p-3.5 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300 space-y-1">
            {review.amendmentReason && <div><strong>Amendment Reason:</strong> {review.amendmentReason}</div>}
            {review.notes && <div><strong>Reviewer Notes:</strong> {review.notes}</div>}
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[10px] text-slate-500">
          <p className="max-w-2xl">{db.settings.printFooterNote}</p>
          <span className="font-medium whitespace-nowrap">Powered by Legendary One</span>
        </div>
      </Card>

      {/* Revision History */}
      <Card className="p-4 no-print">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">Revision History</h3>
        <div className="space-y-2 text-xs">
          {review.revisions.map((rev, idx) => (
            <div
              key={`${rev.version}-${idx}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono font-semibold text-electric-600">{rev.version}</span>
                <StatusBadge status={rev.disposition} />
                <span className="text-slate-600 dark:text-slate-300">{rev.reason}</span>
              </div>
              <span className="text-[11px] text-slate-400">
                {rev.actor} · {formatDateTime(rev.savedAt)} · {rev.readingsSnapshotCount} reading(s)
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
