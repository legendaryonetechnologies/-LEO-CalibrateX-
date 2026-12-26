import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Eye, Plus } from 'lucide-react';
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
import { addMonthsToDate, formatCurrency, formatDate, todayISO } from '@/lib/utils';
import { exportRowsToCsv } from '@/lib/exports';

export function BillingPage() {
  const db = useAppStore((s) => s.db);
  const upsertBilling = useAppStore((s) => s.upsertBilling);
  const toast = useToastStore((s) => s.push);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const perms = getRolePermissions(db.preferences.activeRole);

  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    jobId: db.jobs.find((j) => !j.archived)?.id || '',
    handoverNote: '',
    releaseDate: todayISO(),
    serviceFee: db.settings.defaultServiceFee,
    invoiceNumber: '',
    renewalDate: addMonthsToDate(todayISO(), db.settings.defaultIntervalMonths),
    notes: '',
    markReleased: false,
  });

  useEffect(() => {
    const preJob = searchParams.get('jobId');
    if (preJob) {
      setForm((f) => ({ ...f, jobId: preJob }));
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const totalFees = db.billings
    .filter((b) => b.status !== 'voided' && b.status !== 'reversed')
    .reduce((s, b) => s + b.serviceFee, 0);
  const totalPaid = db.billings
    .filter((b) => b.status !== 'voided' && b.status !== 'reversed')
    .reduce((s, b) => s + b.paid, 0);
  const totalBalance = db.billings
    .filter((b) => b.status !== 'voided' && b.status !== 'reversed')
    .reduce((s, b) => s + b.balance, 0);

  const handleSave = () => {
    setError('');
    const res = upsertBilling(form);
    if (!res.ok) {
      setError(res.error || 'Could not save release/billing record.');
      return;
    }
    toast({
      variant: 'success',
      title: form.markReleased ? 'Job released & invoiced' : 'Billing record saved',
      message: `${res.data?.invoiceNumber} persisted locally.`,
    });
    setModalOpen(false);
    if (res.data) navigate(`/billing/${res.data.id}`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Release & Billing"
        subtitle="Document instrument handover, simulated INR billing entries, payments, and next entered renewal dates."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportRowsToCsv(
                  'leo-calibratex-billing.csv',
                  db.billings.map((b) => ({
                    invoiceNumber: b.invoiceNumber,
                    job: db.jobs.find((j) => j.id === b.jobId)?.refCode ?? '',
                    client: db.clients.find((c) => c.id === b.clientId)?.aliasName ?? '',
                    releaseDate: b.releaseDate,
                    serviceFee: b.serviceFee,
                    paid: b.paid,
                    balance: b.balance,
                    renewalDate: b.renewalDate,
                    status: b.status,
                  }))
                )
              }
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" onClick={() => setModalOpen(true)} disabled={!perms.billing.write}>
              <Plus className="h-3.5 w-3.5" /> New Release / Bill
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Total Active Fees (Demo)</div>
          <div className="mt-1 text-xl font-semibold font-mono-num text-slate-900 dark:text-slate-100">
            {formatCurrency(totalFees, db.settings.currency)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Total Simulated Payments</div>
          <div className="mt-1 text-xl font-semibold font-mono-num text-emerald-600 dark:text-emerald-400">
            {formatCurrency(totalPaid, db.settings.currency)}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] font-medium text-slate-500">Outstanding Balance</div>
          <div className="mt-1 text-xl font-semibold font-mono-num text-amber-600 dark:text-amber-400">
            {formatCurrency(totalBalance, db.settings.currency)}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
              <tr>
                <th className="py-2.5 pl-4 text-left">Invoice</th>
                <th className="px-2 py-2.5 text-left">Job</th>
                <th className="px-2 py-2.5 text-left">Client Alias</th>
                <th className="px-2 py-2.5 text-left">Release Date</th>
                <th className="px-2 py-2.5 text-right">Service Fee</th>
                <th className="px-2 py-2.5 text-right">Paid</th>
                <th className="px-2 py-2.5 text-right">Balance</th>
                <th className="px-2 py-2.5 text-left">Renewal Date</th>
                <th className="px-2 py-2.5 text-left">Status</th>
                <th className="py-2.5 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {db.billings.map((b) => {
                const job = db.jobs.find((j) => j.id === b.jobId);
                const cli = db.clients.find((c) => c.id === b.clientId);
                return (
                  <tr key={b.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pl-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/billing/${b.id}`)}
                        className="font-mono font-semibold text-electric-600 hover:underline cursor-pointer"
                      >
                        {b.invoiceNumber}
                      </button>
                    </td>
                    <td className="px-2 py-2.5 font-mono">{job?.refCode ?? '—'}</td>
                    <td className="px-2 py-2.5">{cli?.aliasName ?? '—'}</td>
                    <td className="px-2 py-2.5 font-mono-num">{formatDate(b.releaseDate, db.settings.dateFormat)}</td>
                    <td className="px-2 py-2.5 text-right font-mono-num">{formatCurrency(b.serviceFee, b.currency)}</td>
                    <td className="px-2 py-2.5 text-right font-mono-num text-emerald-600">{formatCurrency(b.paid, b.currency)}</td>
                    <td className="px-2 py-2.5 text-right font-mono-num font-semibold">{formatCurrency(b.balance, b.currency)}</td>
                    <td className="px-2 py-2.5 font-mono-num">{formatDate(b.renewalDate, db.settings.dateFormat)}</td>
                    <td className="px-2 py-2.5"><StatusBadge status={b.status} /></td>
                    <td className="py-2.5 pr-4 text-right">
                      <Button variant="ghost" size="xs" onClick={() => navigate(`/billing/${b.id}`)}>
                        <Eye className="h-3.5 w-3.5" /> Open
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
        title="Release & Billing Record"
        description="Simulated local billing record. Releasing updates the linked instrument's next entered due date."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>Save Record</Button>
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
          <Field label="Invoice Number (Optional)" hint="Auto-numbered if blank">
            <Input
              value={form.invoiceNumber}
              onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
              placeholder="e.g. INV-105"
            />
          </Field>
          <Field label={`Service Fee (${db.settings.currency})`} required>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={form.serviceFee}
              onChange={(e) => setForm({ ...form, serviceFee: Number(e.target.value) })}
            />
          </Field>
          <Field label="Release Date">
            <Input
              type="date"
              value={form.releaseDate}
              onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
            />
          </Field>
          <Field label="Next Entered Renewal Date">
            <Input
              type="date"
              value={form.renewalDate}
              onChange={(e) => setForm({ ...form, renewalDate: e.target.value })}
            />
          </Field>
          <Field label="Handover Note">
            <Input
              value={form.handoverNote}
              onChange={(e) => setForm({ ...form, handoverNote: e.target.value })}
              placeholder="e.g. Dispatched with DEMO copy"
            />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <label className="sm:col-span-2 inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.markReleased}
              onChange={(e) => setForm({ ...form, markReleased: e.target.checked })}
            />
            Mark job as Released and update instrument next entered due date
          </label>
        </div>
      </Modal>
    </div>
  );
}
