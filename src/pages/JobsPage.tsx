import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Eye, Plus, Search } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { getRolePermissions } from '@/lib/permissions';
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Textarea,
} from '@/components/ui/Primitives';
import { addMonthsToDate, formatDate, todayISO } from '@/lib/utils';
import { exportRowsToCsv } from '@/lib/exports';
import type { JobStatus } from '@/types/domain';

export function JobsPage() {
  const db = useAppStore((s) => s.db);
  const addJob = useAppStore((s) => s.addJob);
  const toast = useToastStore((s) => s.push);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const perms = getRolePermissions(db.preferences.activeRole);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    instrumentId: db.instruments.find((i) => !i.archived)?.id || '',
    requestedDate: todayISO(),
    receivedDate: '',
    workOrderLabel: `WO-${new Date().getFullYear()}-${Math.floor(400 + Math.random() * 500)}`,
    serviceScopeLabel: db.settings.dictionaries.serviceScopeLabels[0] || '',
    coordinator: db.settings.dictionaries.coordinators[0] || '',
    targetCompletion: addMonthsToDate(todayISO(), 1).slice(0, 10),
    priority: 'normal' as 'normal' | 'urgent' | 'scheduled',
    status: 'received' as JobStatus,
    standardIds: [] as string[],
    notes: '',
  });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      const preIns = searchParams.get('instrumentId');
      setForm((f) => ({
        ...f,
        instrumentId: preIns || f.instrumentId || db.instruments.find((i) => !i.archived)?.id || '',
      }));
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, db.instruments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.jobs.filter((j) => {
      if (j.archived) return false;
      if (statusFilter !== 'all' && j.status !== statusFilter) return false;
      if (!q) return true;
      const ins = db.instruments.find((i) => i.id === j.instrumentId);
      return (
        j.refCode.toLowerCase().includes(q) ||
        j.workOrderLabel.toLowerCase().includes(q) ||
        j.coordinator.toLowerCase().includes(q) ||
        (ins?.instrumentIdLabel.toLowerCase().includes(q) ?? false)
      );
    });
  }, [db.jobs, db.instruments, search, statusFilter]);

  const handleSave = () => {
    setError('');
    if (!form.instrumentId || !form.workOrderLabel.trim()) {
      setError('Instrument and Work Order label are required.');
      return;
    }
    const ins = db.instruments.find((i) => i.id === form.instrumentId);
    const res = addJob({
      ...form,
      clientId: ins?.clientId || '',
      receivedDate: form.status === 'received' && !form.receivedDate ? form.requestedDate : form.receivedDate,
    });
    if (!res.ok) {
      setError(res.error || 'Unable to create job.');
      return;
    }
    toast({
      variant: 'success',
      title: 'Job intake created',
      message: `${res.data?.refCode} linked to ${ins?.instrumentIdLabel}.`,
    });
    setModalOpen(false);
    if (res.data) navigate(`/jobs/${res.data.id}`);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Job Intake & Chain-of-Record"
        subtitle="Accept instruments, assign coordinators, link reference standards, and track progression."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                exportRowsToCsv(
                  'leo-calibratex-jobs.csv',
                  filtered.map((j) => ({
                    refCode: j.refCode,
                    instrument: db.instruments.find((i) => i.id === j.instrumentId)?.instrumentIdLabel ?? '',
                    workOrder: j.workOrderLabel,
                    scope: j.serviceScopeLabel,
                    coordinator: j.coordinator,
                    requestedDate: j.requestedDate,
                    receivedDate: j.receivedDate,
                    targetCompletion: j.targetCompletion,
                    status: j.status,
                  }))
                );
              }}
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" onClick={() => setModalOpen(true)} disabled={!perms.jobs.write}>
              <Plus className="h-3.5 w-3.5" /> New Job Intake
            </Button>
          </>
        }
      />

      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2 justify-between">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search job ref, WO, instrument…"
              className="pl-8 h-8 text-xs"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 text-xs w-auto"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="received">Received</option>
            <option value="in_progress">In Progress</option>
            <option value="pending_review">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="released">Released</option>
            <option value="rejected">Rejected</option>
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No jobs match your filters"
            description="Create a new job intake to begin logging readings and review disposition."
            action={
              <Button size="sm" onClick={() => setModalOpen(true)} disabled={!perms.jobs.write}>
                <Plus className="h-3.5 w-3.5" /> New Job Intake
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-left text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
                <tr>
                  <th className="py-2.5 pl-4 pr-2">Ref</th>
                  <th className="px-2 py-2.5">Instrument</th>
                  <th className="px-2 py-2.5">Work Order</th>
                  <th className="px-2 py-2.5">Service Scope</th>
                  <th className="px-2 py-2.5">Coordinator</th>
                  <th className="px-2 py-2.5">Requested</th>
                  <th className="px-2 py-2.5">Received</th>
                  <th className="px-2 py-2.5">Target</th>
                  <th className="px-2 py-2.5">Status</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((j) => {
                  const ins = db.instruments.find((i) => i.id === j.instrumentId);
                  return (
                    <tr key={j.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pl-4 pr-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/jobs/${j.id}`)}
                          className="font-mono font-semibold text-electric-600 hover:underline dark:text-electric-400 cursor-pointer"
                        >
                          {j.refCode}
                        </button>
                      </td>
                      <td className="px-2 py-2.5 font-mono text-slate-800 dark:text-slate-200">
                        {ins?.instrumentIdLabel ?? '—'}
                      </td>
                      <td className="px-2 py-2.5 font-mono text-slate-600 dark:text-slate-300">{j.workOrderLabel}</td>
                      <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">{j.serviceScopeLabel}</td>
                      <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">{j.coordinator}</td>
                      <td className="px-2 py-2.5 font-mono-num">{formatDate(j.requestedDate, db.settings.dateFormat)}</td>
                      <td className="px-2 py-2.5 font-mono-num">{formatDate(j.receivedDate, db.settings.dateFormat)}</td>
                      <td className="px-2 py-2.5 font-mono-num">{formatDate(j.targetCompletion, db.settings.dateFormat)}</td>
                      <td className="px-2 py-2.5"><StatusBadge status={j.status} /></td>
                      <td className="py-2.5 pl-2 pr-4 text-right">
                        <Button variant="ghost" size="xs" onClick={() => navigate(`/jobs/${j.id}`)}>
                          <Eye className="h-3.5 w-3.5" /> Open
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="New Job Intake"
        description="Creates a chain-of-record entry linked to a registered instrument."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>Create Job</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {error && (
            <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          <Field label="Instrument" required>
            <Select
              value={form.instrumentId}
              onChange={(e) => setForm({ ...form, instrumentId: e.target.value })}
            >
              {db.instruments.filter((i) => !i.archived).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.instrumentIdLabel} — {i.measurementCategory}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Work Order Label" required>
            <Input
              value={form.workOrderLabel}
              onChange={(e) => setForm({ ...form, workOrderLabel: e.target.value })}
            />
          </Field>
          <Field label="Service Scope Label">
            <Select
              value={form.serviceScopeLabel}
              onChange={(e) => setForm({ ...form, serviceScopeLabel: e.target.value })}
            >
              {db.settings.dictionaries.serviceScopeLabels.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Coordinator">
            <Select
              value={form.coordinator}
              onChange={(e) => setForm({ ...form, coordinator: e.target.value })}
            >
              {db.settings.dictionaries.coordinators.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Requested Date" required>
            <Input
              type="date"
              value={form.requestedDate}
              onChange={(e) => setForm({ ...form, requestedDate: e.target.value })}
            />
          </Field>
          <Field label="Received Date">
            <Input
              type="date"
              value={form.receivedDate}
              onChange={(e) => setForm({ ...form, receivedDate: e.target.value })}
            />
          </Field>
          <Field label="Target Completion">
            <Input
              type="date"
              value={form.targetCompletion}
              onChange={(e) => setForm({ ...form, targetCompletion: e.target.value })}
            />
          </Field>
          <Field label="Initial Status">
            <Select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as JobStatus })}
            >
              <option value="scheduled">Scheduled</option>
              <option value="received">Received</option>
              <option value="in_progress">In Progress</option>
            </Select>
          </Field>
          <Field label="Intake Notes" className="sm:col-span-2">
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Administrative handover / intake notes"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
