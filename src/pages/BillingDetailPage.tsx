import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Printer, RotateCcw } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { getRolePermissions } from '@/lib/permissions';
import {
  BrandLogo,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
} from '@/components/ui/Primitives';
import { formatCurrency, formatDate, todayISO } from '@/lib/utils';

export function BillingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const db = useAppStore((s) => s.db);
  const addPayment = useAppStore((s) => s.addPayment);
  const voidOrReverseBilling = useAppStore((s) => s.voidOrReverseBilling);
  const toast = useToastStore((s) => s.push);
  const perms = getRolePermissions(db.preferences.activeRole);

  const billing = db.billings.find((b) => b.id === id);
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    date: todayISO(),
    amount: billing?.balance || 0,
    methodLabel: db.settings.dictionaries.paymentMethods[0] || 'Local Bank Ref (Simulated)',
    referenceLabel: '',
    notes: '',
  });
  const [payError, setPayError] = useState('');

  if (!billing) {
    return (
      <Card>
        <EmptyState
          title="Billing record not found"
          description="Return to Release & Billing to view records."
          action={<Button size="sm" onClick={() => navigate('/billing')}>Back to Billing</Button>}
        />
      </Card>
    );
  }

  const job = db.jobs.find((j) => j.id === billing.jobId);
  const ins = db.instruments.find((i) => i.id === billing.instrumentId);
  const cli = db.clients.find((c) => c.id === billing.clientId);

  const handlePay = () => {
    setPayError('');
    const res = addPayment(billing.id, {
      ...payForm,
      recordedBy: db.preferences.activeUserName,
    });
    if (!res.ok) {
      setPayError(res.error || 'Could not log payment.');
      return;
    }
    toast({ variant: 'success', title: 'Simulated payment recorded' });
    setPayOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${billing.invoiceNumber} (${billing.refCode})`}
        subtitle="Simulated local billing record — no live payment gateway or tax compliance calculation."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/billing')}>
              <ArrowLeft className="h-3.5 w-3.5" /> Billing
            </Button>
            {perms.billing.voidRecord && billing.status !== 'voided' && billing.status !== 'reversed' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  voidOrReverseBilling(billing.id, 'reversed', 'Manual demo reversal');
                  toast({ variant: 'warning', title: 'Billing record marked reversed' });
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reverse
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print Receipt
            </Button>
            {perms.billing.write && billing.balance > 0 && billing.status !== 'voided' && billing.status !== 'reversed' && (
              <Button
                size="sm"
                onClick={() => {
                  setPayForm((f) => ({ ...f, amount: billing.balance }));
                  setPayOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Log Payment (Simulated)
              </Button>
            )}
          </>
        }
      />

      <Card className="print-sheet p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-700">
          <div>
            <BrandLogo />
            <div className="mt-2 text-xs text-slate-500">
              {db.settings.companyName} · {db.settings.cityState}
            </div>
          </div>
          <div className="sm:text-right">
            <StatusBadge status={billing.status} />
            <div className="mt-1.5 font-mono text-lg font-bold">{billing.invoiceNumber}</div>
            <div className="text-[11px] text-slate-500">DEMO Financial Record</div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="text-slate-500">Client Alias</div>
            <div className="font-semibold mt-0.5">{cli?.aliasName ?? '—'}</div>
          </div>
          <div>
            <div className="text-slate-500">Job / Instrument</div>
            <div className="font-mono font-medium mt-0.5">
              {job?.refCode ?? '—'} · {ins?.instrumentIdLabel ?? '—'}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Release Date</div>
            <div className="font-mono-num mt-0.5">{formatDate(billing.releaseDate, db.settings.dateFormat)}</div>
          </div>
          <div>
            <div className="text-slate-500">Next Renewal Date</div>
            <div className="font-mono-num mt-0.5">{formatDate(billing.renewalDate, db.settings.dateFormat)}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg bg-slate-50 p-4 dark:bg-slate-950">
          <div>
            <div className="text-[11px] text-slate-500">Service Fee</div>
            <div className="text-lg font-semibold font-mono-num">{formatCurrency(billing.serviceFee, billing.currency)}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Paid (Simulated)</div>
            <div className="text-lg font-semibold font-mono-num text-emerald-600">{formatCurrency(billing.paid, billing.currency)}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500">Open Balance</div>
            <div className="text-lg font-semibold font-mono-num text-amber-600">{formatCurrency(billing.balance, billing.currency)}</div>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Payment Entries Ledger ({billing.payments.length})
          </h3>
          {billing.payments.length === 0 ? (
            <div className="text-xs text-slate-500">No simulated payments logged yet.</div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500">
                  <tr>
                    <th className="p-2 text-left">Date</th>
                    <th className="p-2 text-left">Method Label</th>
                    <th className="p-2 text-left">Ref Label</th>
                    <th className="p-2 text-left">Recorded By</th>
                    <th className="p-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {billing.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="p-2 font-mono-num">{formatDate(p.date, db.settings.dateFormat)}</td>
                      <td className="p-2">{p.methodLabel}</td>
                      <td className="p-2 font-mono">{p.referenceLabel || '—'}</td>
                      <td className="p-2">{p.recordedBy}</td>
                      <td className="p-2 text-right font-mono-num font-semibold">
                        {formatCurrency(p.amount, billing.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex justify-between text-[10px] text-slate-500">
          <span>DEMO billing record only. Not a live tax invoice.</span>
          <span>Powered by Legendary One</span>
        </div>
      </Card>

      <Modal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Log Simulated Payment"
        description={`Open balance: ${formatCurrency(billing.balance, billing.currency)}`}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setPayOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handlePay}>Record Payment</Button>
          </>
        }
      >
        <div className="space-y-3">
          {payError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {payError}
            </div>
          )}
          <Field label="Amount" required>
            <Input
              type="number"
              min={0.01}
              max={billing.balance}
              step="0.01"
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
            />
          </Field>
          <Field label="Date" required>
            <Input
              type="date"
              value={payForm.date}
              onChange={(e) => setPayForm({ ...payForm, date: e.target.value })}
            />
          </Field>
          <Field label="Method Label (Simulated)">
            <Select
              value={payForm.methodLabel}
              onChange={(e) => setPayForm({ ...payForm, methodLabel: e.target.value })}
            >
              {db.settings.dictionaries.paymentMethods.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </Select>
          </Field>
          <Field label="Reference Label">
            <Input
              value={payForm.referenceLabel}
              onChange={(e) => setPayForm({ ...payForm, referenceLabel: e.target.value })}
              placeholder="e.g. SIM-NEFT-9012"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
