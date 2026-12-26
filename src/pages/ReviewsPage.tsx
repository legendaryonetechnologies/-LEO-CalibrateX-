import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, Plus } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { getRolePermissions } from '@/lib/permissions';
import {
  Button,
  Card,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '@/components/ui/Primitives';
import { formatDate, todayISO } from '@/lib/utils';
import type { ReviewDisposition } from '@/types/domain';

export function ReviewsPage() {
  const db = useAppStore((s) => s.db);
  const upsertReview = useAppStore((s) => s.upsertReview);
  const toast = useToastStore((s) => s.push);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const perms = getRolePermissions(db.preferences.activeRole);

  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    jobId: db.jobs.find((j) => !j.archived)?.id || '',
    reviewer: db.settings.dictionaries.reviewers[0] || db.preferences.activeUserName,
    enteredDisposition: 'accepted_record' as ReviewDisposition,
    reviewDate: todayISO(),
    certificateDraftId: '',
    amendmentReason: '',
    notes: '',
    finalize: true,
  });

  useEffect(() => {
    const preJob = searchParams.get('jobId');
    if (preJob) {
      setForm((f) => ({ ...f, jobId: preJob }));
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleSave = () => {
    setError('');
    const res = upsertReview(form);
    if (!res.ok) {
      setError(res.error || 'Could not save review record.');
      return;
    }
    toast({
      variant: 'success',
      title: 'Review record saved',
      message: `${res.data?.certificateDraftId} (${res.data?.version}) ready.`,
    });
    setModalOpen(false);
    if (res.data) navigate(`/reviews/${res.data.id}`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Review & Certificate Record"
        subtitle="Manual reviewer disposition and versioned printable DEMO records — not accredited certificates."
        actions={
          <Button size="sm" onClick={() => setModalOpen(true)} disabled={!perms.reviews.write}>
            <Plus className="h-3.5 w-3.5" /> Record Review
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
              <tr>
                <th className="py-2.5 pl-4 text-left">Ref</th>
                <th className="px-2 py-2.5 text-left">Job</th>
                <th className="px-2 py-2.5 text-left">Cert Draft ID / Version</th>
                <th className="px-2 py-2.5 text-left">Reviewer</th>
                <th className="px-2 py-2.5 text-left">Disposition</th>
                <th className="px-2 py-2.5 text-left">Review Date</th>
                <th className="px-2 py-2.5 text-left">Amendment Reason</th>
                <th className="px-2 py-2.5 text-left">Status</th>
                <th className="py-2.5 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.reviews.map((r) => {
                const job = db.jobs.find((j) => j.id === r.jobId);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pl-4 font-mono text-slate-500">{r.refCode}</td>
                    <td className="px-2 py-2.5 font-mono text-slate-800 dark:text-slate-200">
                      {job?.refCode ?? '—'}
                    </td>
                    <td className="px-2 py-2.5">
                      <button
                        type="button"
                        onClick={() => navigate(`/reviews/${r.id}`)}
                        className="font-mono font-semibold text-electric-600 hover:underline cursor-pointer"
                      >
                        {r.certificateDraftId}
                      </button>
                      <span className="ml-1.5 text-[10px] text-slate-400">{r.version}</span>
                    </td>
                    <td className="px-2 py-2.5">{r.reviewer}</td>
                    <td className="px-2 py-2.5"><StatusBadge status={r.enteredDisposition} /></td>
                    <td className="px-2 py-2.5 font-mono-num">{formatDate(r.reviewDate, db.settings.dateFormat)}</td>
                    <td className="px-2 py-2.5 max-w-[200px] truncate text-slate-500">
                      {r.amendmentReason || '—'}
                    </td>
                    <td className="px-2 py-2.5"><StatusBadge status={r.status} /></td>
                    <td className="py-2.5 pr-4 text-right">
                      <Button variant="ghost" size="xs" onClick={() => navigate(`/reviews/${r.id}`)}>
                        <Eye className="h-3.5 w-3.5" /> Open / Print
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Record Review & DEMO Certificate"
        description="Assign manual disposition. Finalized records can be printed with clear DEMO watermarking."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>Save Review</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {error && (
            <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          <Field label="Job" required>
            <Select
              value={form.jobId}
              onChange={(e) => setForm({ ...form, jobId: e.target.value })}
            >
              {db.jobs.filter((j) => !j.archived).map((j) => (
                <option key={j.id} value={j.id}>{j.refCode} · {j.workOrderLabel}</option>
              ))}
            </Select>
          </Field>
          <Field label="Reviewer">
            <Select
              value={form.reviewer}
              onChange={(e) => setForm({ ...form, reviewer: e.target.value })}
            >
              {db.settings.dictionaries.reviewers.map((rv) => (
                <option key={rv} value={rv}>{rv}</option>
              ))}
            </Select>
          </Field>
          <Field label="Entered Disposition">
            <Select
              value={form.enteredDisposition}
              onChange={(e) => setForm({ ...form, enteredDisposition: e.target.value as ReviewDisposition })}
            >
              <option value="accepted_record">Accepted Record</option>
              <option value="held_for_revision">Held for Revision</option>
              <option value="rework_requested">Rework Requested</option>
              <option value="rejected_record">Rejected Record</option>
            </Select>
          </Field>
          <Field label="Review Date">
            <Input
              type="date"
              value={form.reviewDate}
              onChange={(e) => setForm({ ...form, reviewDate: e.target.value })}
            />
          </Field>
          <Field label="Certificate Draft ID (Optional)" hint="Auto-generated if blank">
            <Input
              value={form.certificateDraftId}
              onChange={(e) => setForm({ ...form, certificateDraftId: e.target.value })}
              placeholder="e.g. DEMO-CERT-2026-205"
            />
          </Field>
          <Field label="Amendment Reason">
            <Input
              value={form.amendmentReason}
              onChange={(e) => setForm({ ...form, amendmentReason: e.target.value })}
              placeholder="Optional revision reason"
            />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
          <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.finalize}
              onChange={(e) => setForm({ ...form, finalize: e.target.checked })}
              disabled={!perms.reviews.approve}
            />
            Finalize as DEMO record (updates linked job status)
          </label>
        </div>
      </Modal>
    </div>
  );
}
