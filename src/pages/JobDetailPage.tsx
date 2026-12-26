import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  FileCheck2,
  ReceiptIndianRupee,
  Ruler,
  Send,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { Button, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { formatDate, formatDateTime } from '@/lib/utils';

export function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const db = useAppStore((s) => s.db);
  const transitionJobStatus = useAppStore((s) => s.transitionJobStatus);
  const toast = useToastStore((s) => s.push);

  const job = db.jobs.find((j) => j.id === id);
  if (!job) {
    return (
      <Card>
        <EmptyState
          title="Job not found"
          description="This job intake record does not exist."
          action={<Button size="sm" onClick={() => navigate('/jobs')}>Back to Jobs</Button>}
        />
      </Card>
    );
  }

  const ins = db.instruments.find((i) => i.id === job.instrumentId);
  const cli = db.clients.find((c) => c.id === job.clientId);
  const readings = db.readings.filter((r) => r.jobId === job.id);
  const review = db.reviews.find((r) => r.jobId === job.id && !r.archived);
  const billing = db.billings.find((b) => b.jobId === job.id);

  const move = (status: typeof job.status, label: string) => {
    const res = transitionJobStatus(job.id, status, label);
    if (res.ok) {
      toast({ variant: 'success', title: `Job updated to ${status.replace(/_/g, ' ')}` });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${job.refCode} · ${job.workOrderLabel}`}
        subtitle={`${ins?.instrumentIdLabel ?? '—'} · ${cli?.aliasName ?? '—'} · ${job.serviceScopeLabel}`}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/jobs')}>
              <ArrowLeft className="h-3.5 w-3.5" /> Jobs
            </Button>
            {job.status === 'scheduled' && (
              <Button size="sm" onClick={() => move('received', 'Instrument received at desk')}>
                <CheckCircle2 className="h-3.5 w-3.5" /> Mark Received
              </Button>
            )}
            {(job.status === 'received' || job.status === 'in_progress') && (
              <>
                <Button variant="outline" size="sm" onClick={() => navigate(`/readings?jobId=${job.id}`)}>
                  <Ruler className="h-3.5 w-3.5" /> Add Readings
                </Button>
                <Button size="sm" onClick={() => move('pending_review', 'Submitted worksheet for review')}>
                  <Send className="h-3.5 w-3.5" /> Submit for Review
                </Button>
              </>
            )}
            {(job.status === 'pending_review' || job.status === 'approved' || job.status === 'released') && (
              <Button variant="outline" size="sm" onClick={() => navigate(review ? `/reviews/${review.id}` : `/reviews?jobId=${job.id}`)}>
                <FileCheck2 className="h-3.5 w-3.5" /> {review ? 'Open Review / Cert' : 'Create Review'}
              </Button>
            )}
            {(job.status === 'approved' || job.status === 'released') && (
              <Button size="sm" onClick={() => navigate(billing ? `/billing/${billing.id}` : `/billing?jobId=${job.id}`)}>
                <ReceiptIndianRupee className="h-3.5 w-3.5" /> {billing ? 'Open Billing' : 'Release & Bill'}
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Job Intake Details</h2>
            <StatusBadge status={job.status} />
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <dt className="text-slate-500">Instrument</dt>
              <dd className="mt-0.5 font-mono font-medium">
                <button
                  type="button"
                  onClick={() => ins && navigate(`/instruments/${ins.id}`)}
                  className="text-electric-600 hover:underline cursor-pointer"
                >
                  {ins?.instrumentIdLabel ?? '—'}
                </button>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Client Alias</dt>
              <dd className="mt-0.5 font-medium">{cli?.aliasName ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Coordinator</dt>
              <dd className="mt-0.5 font-medium">{job.coordinator}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Requested Date</dt>
              <dd className="mt-0.5 font-mono-num">{formatDate(job.requestedDate, db.settings.dateFormat)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Received Date</dt>
              <dd className="mt-0.5 font-mono-num">{formatDate(job.receivedDate, db.settings.dateFormat)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Target Completion</dt>
              <dd className="mt-0.5 font-mono-num">{formatDate(job.targetCompletion, db.settings.dateFormat)}</dd>
            </div>
          </dl>

          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Linked Readings ({readings.length})
            </div>
            {readings.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
                No worksheet readings recorded yet.{' '}
                <button
                  type="button"
                  onClick={() => navigate(`/readings?jobId=${job.id}`)}
                  className="text-electric-600 hover:underline font-medium cursor-pointer"
                >
                  Open Readings Worksheet →
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500">
                    <tr>
                      <th className="p-2 text-left">Ref</th>
                      <th className="p-2 text-left">Parameter</th>
                      <th className="p-2 text-right">Nominal</th>
                      <th className="p-2 text-right">Observed</th>
                      <th className="p-2 text-right">Diff</th>
                      <th className="p-2 text-left">Comparison</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {readings.map((r) => (
                      <tr key={r.id}>
                        <td className="p-2 font-mono">{r.refCode}</td>
                        <td className="p-2">{r.parameter}</td>
                        <td className="p-2 text-right font-mono-num">{r.nominalValue} {r.unit}</td>
                        <td className="p-2 text-right font-mono-num">{r.enteredObservation}</td>
                        <td className="p-2 text-right font-mono-num">{r.difference !== null ? r.difference : '—'}</td>
                        <td className="p-2"><StatusBadge status={r.comparison} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>

        {/* Chain of Record */}
        <Card className="p-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Chain-of-Record Timeline
          </h2>
          <ol className="relative border-l border-slate-200 dark:border-slate-700 ml-2 space-y-4">
            {job.chainOfRecord.map((c) => (
              <li key={c.id} className="ml-4">
                <span className="absolute -left-1.5 mt-1 h-3 w-3 rounded-full bg-electric-500 ring-4 ring-white dark:ring-slate-900" />
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">{c.event}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">{c.note}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  {c.actor} · {formatDateTime(c.timestamp)}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
