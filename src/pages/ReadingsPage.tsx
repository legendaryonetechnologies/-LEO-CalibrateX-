import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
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
import { computeReadingArithmetic, formatDateTime } from '@/lib/utils';
import { exportRowsToCsv } from '@/lib/exports';

export function ReadingsPage() {
  const db = useAppStore((s) => s.db);
  const addReading = useAppStore((s) => s.addReading);
  const deleteReading = useAppStore((s) => s.deleteReading);
  const toast = useToastStore((s) => s.push);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const perms = getRolePermissions(db.preferences.activeRole);

  const [jobFilter, setJobFilter] = useState(searchParams.get('jobId') || 'all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    jobId: searchParams.get('jobId') || db.jobs.find((j) => !j.archived)?.id || '',
    parameter: '',
    nominalValue: 100,
    enteredObservation: '',
    unit: db.settings.dictionaries.units[0] || 'mm',
    toleranceValue: '0.5',
    recorder: db.settings.dictionaries.recorders[0] || db.preferences.activeUserName,
    standardId: db.standards.find((s) => s.recordedStatus === 'active')?.id || '',
    notes: '',
  });

  const livePreview = useMemo(() => {
    const tolNum = form.toleranceValue.trim() === '' ? null : Number(form.toleranceValue);
    return computeReadingArithmetic(
      Number(form.nominalValue) || 0,
      form.enteredObservation,
      tolNum !== null && Number.isFinite(tolNum) ? tolNum : null
    );
  }, [form.nominalValue, form.enteredObservation, form.toleranceValue]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.readings.filter((r) => {
      if (jobFilter !== 'all' && r.jobId !== jobFilter) return false;
      if (!q) return true;
      return (
        r.refCode.toLowerCase().includes(q) ||
        r.parameter.toLowerCase().includes(q) ||
        r.enteredObservation.toLowerCase().includes(q) ||
        r.recorder.toLowerCase().includes(q)
      );
    });
  }, [db.readings, jobFilter, search]);

  const handleSave = () => {
    setError('');
    const tolNum = form.toleranceValue.trim() === '' ? null : Number(form.toleranceValue);
    if (tolNum !== null && (!Number.isFinite(tolNum) || tolNum < 0)) {
      setError('Tolerance must be a nonnegative number or blank for manual review.');
      return;
    }
    const res = addReading({
      jobId: form.jobId,
      parameter: form.parameter,
      nominalValue: Number(form.nominalValue),
      enteredObservation: form.enteredObservation,
      unit: form.unit,
      toleranceValue: tolNum,
      recorder: form.recorder,
      standardId: form.standardId,
      notes: form.notes,
    });
    if (!res.ok) {
      setError(res.error || 'Could not save reading.');
      return;
    }
    toast({
      variant: 'success',
      title: 'Reading logged',
      message: `${res.data?.refCode} arithmetic calculated transparently.`,
    });
    setModalOpen(false);
    setForm((f) => ({ ...f, parameter: '', enteredObservation: '', notes: '' }));
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Readings & Worksheet"
        subtitle="Transparent arithmetic difference (observed − nominal) against user-entered tolerance. No calibration instructions or automated certification."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportRowsToCsv(
                  'leo-calibratex-readings.csv',
                  filtered.map((r) => ({
                    refCode: r.refCode,
                    job: db.jobs.find((j) => j.id === r.jobId)?.refCode ?? '',
                    parameter: r.parameter,
                    nominal: r.nominalValue,
                    observation: r.enteredObservation,
                    unit: r.unit,
                    tolerance: r.toleranceLabel,
                    difference: r.difference ?? '',
                    comparison: r.comparison,
                    recorder: r.recorder,
                  }))
                )
              }
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" onClick={() => setModalOpen(true)} disabled={!perms.readings.write}>
              <Plus className="h-3.5 w-3.5" /> Log Reading Row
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
              placeholder="Search ref, parameter, recorder…"
              className="pl-8 h-8 text-xs"
            />
          </div>
          <Select
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
            className="h-8 text-xs w-auto"
          >
            <option value="all">All Jobs</option>
            {db.jobs.filter((j) => !j.archived).map((j) => (
              <option key={j.id} value={j.id}>
                {j.refCode} · {j.workOrderLabel}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
              <tr>
                <th className="py-2.5 pl-4 text-left">Ref</th>
                <th className="px-2 py-2.5 text-left">Job</th>
                <th className="px-2 py-2.5 text-left">Parameter</th>
                <th className="px-2 py-2.5 text-right">Nominal</th>
                <th className="px-2 py-2.5 text-right">Observed</th>
                <th className="px-2 py-2.5 text-right">Difference</th>
                <th className="px-2 py-2.5 text-left">Entered Tolerance</th>
                <th className="px-2 py-2.5 text-left">Comparison</th>
                <th className="px-2 py-2.5 text-left">Recorder</th>
                <th className="py-2.5 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((r) => {
                const job = db.jobs.find((j) => j.id === r.jobId);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pl-4 font-mono text-slate-500">{r.refCode}</td>
                    <td className="px-2 py-2.5">
                      <button
                        type="button"
                        onClick={() => job && navigate(`/jobs/${job.id}`)}
                        className="font-mono font-semibold text-electric-600 hover:underline cursor-pointer"
                      >
                        {job?.refCode ?? '—'}
                      </button>
                    </td>
                    <td className="px-2 py-2.5 font-medium text-slate-800 dark:text-slate-200">{r.parameter}</td>
                    <td className="px-2 py-2.5 text-right font-mono-num">
                      {r.nominalValue} {r.unit}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono-num">{r.enteredObservation}</td>
                    <td className="px-2 py-2.5 text-right font-mono-num font-semibold">
                      {r.difference !== null ? `${r.difference >= 0 ? '+' : ''}${r.difference}` : '—'}
                    </td>
                    <td className="px-2 py-2.5 text-slate-500">{r.toleranceLabel}</td>
                    <td className="px-2 py-2.5"><StatusBadge status={r.comparison} /></td>
                    <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">
                      <div>{r.recorder}</div>
                      <div className="text-[10px] text-slate-400">{formatDateTime(r.recordedAt)}</div>
                    </td>
                    <td className="py-2.5 pr-4 text-right">
                      {perms.readings.write && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            deleteReading(r.id);
                            toast({ variant: 'info', title: `Removed ${r.refCode}` });
                          }}
                          title="Delete row"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      )}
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
        title="Log Worksheet Reading Row"
        description="Calculates Observed − Nominal and compares |Difference| to your manually entered ±tolerance."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>Save Reading</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {error && (
            <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          <Field label="Linked Job" required>
            <Select
              value={form.jobId}
              onChange={(e) => setForm({ ...form, jobId: e.target.value })}
            >
              {db.jobs.filter((j) => !j.archived).map((j) => (
                <option key={j.id} value={j.id}>{j.refCode} · {j.workOrderLabel}</option>
              ))}
            </Select>
          </Field>
          <Field label="Parameter Label" required>
            <Input
              value={form.parameter}
              onChange={(e) => setForm({ ...form, parameter: e.target.value })}
              placeholder="e.g. Span Point 50%"
            />
          </Field>
          <Field label="Nominal / Reference Value (Provided)" required>
            <Input
              type="number"
              step="any"
              value={form.nominalValue}
              onChange={(e) => setForm({ ...form, nominalValue: Number(e.target.value) })}
            />
          </Field>
          <Field label="Entered Observation" required hint="Numeric value or text label">
            <Input
              value={form.enteredObservation}
              onChange={(e) => setForm({ ...form, enteredObservation: e.target.value })}
              placeholder="e.g. 100.18 or Label legible"
            />
          </Field>
          <Field label="Unit">
            <Select
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
            >
              {db.settings.dictionaries.units.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </Select>
          </Field>
          <Field label="User-Entered ±Tolerance" hint="Leave blank for manual review">
            <Input
              type="number"
              step="any"
              min={0}
              value={form.toleranceValue}
              onChange={(e) => setForm({ ...form, toleranceValue: e.target.value })}
            />
          </Field>
          <Field label="Recorder">
            <Select
              value={form.recorder}
              onChange={(e) => setForm({ ...form, recorder: e.target.value })}
            >
              {db.settings.dictionaries.recorders.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <Field label="Reference Standard Link">
            <Select
              value={form.standardId}
              onChange={(e) => setForm({ ...form, standardId: e.target.value })}
            >
              <option value="">— None selected —</option>
              {db.standards.filter((s) => !s.archived).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.standardIdLabel} ({s.recordedStatus})
                </option>
              ))}
            </Select>
          </Field>

          {/* Transparent live arithmetic preview */}
          <div className="sm:col-span-2 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-slate-700 dark:bg-slate-950">
            <div>
              <span className="text-slate-500">Calculated Difference: </span>
              <span className="font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                {livePreview.difference !== null
                  ? `${livePreview.difference >= 0 ? '+' : ''}${livePreview.difference} ${form.unit}`
                  : 'Non-numeric / Manual'}
              </span>
            </div>
            <StatusBadge status={livePreview.comparison} />
          </div>

          <Field label="Notes" className="sm:col-span-2">
            <Textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
