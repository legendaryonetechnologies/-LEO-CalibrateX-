import { useState } from 'react';
import { Download, RotateCcw, Save, Upload } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { ROLE_OPTIONS, getRolePermissions } from '@/lib/permissions';
import { downloadJsonBackup, validateBackupJson } from '@/lib/storage';
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui/Primitives';
import { formatDateTime } from '@/lib/utils';

export function SettingsPage() {
  const db = useAppStore((s) => s.db);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const restoreDatabase = useAppStore((s) => s.restoreDatabase);
  const resetDemoData = useAppStore((s) => s.resetDemoData);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const toast = useToastStore((s) => s.push);
  const perms = getRolePermissions(db.preferences.activeRole);

  const [tab, setTab] = useState<'profile' | 'rules' | 'roles' | 'data' | 'audit'>('profile');
  const [form, setForm] = useState(db.settings);
  const [resetOpen, setResetOpen] = useState(false);
  const [restoreErrors, setRestoreErrors] = useState<string[]>([]);

  const handleSaveSettings = () => {
    updateSettings(form);
    toast({
      variant: 'success',
      title: 'Settings saved',
      message: 'Changes apply immediately across forms and printable documents.',
    });
  };

  const handleRestoreFile = (file: File | undefined) => {
    if (!file) return;
    setRestoreErrors([]);
    const reader = new FileReader();
    reader.onload = () => {
      const check = validateBackupJson(String(reader.result || ''));
      if (!check.ok || !check.data) {
        setRestoreErrors(check.errors);
        toast({
          variant: 'error',
          title: 'Backup validation failed',
          message: 'Existing workspace data was preserved.',
        });
        return;
      }
      restoreDatabase(check.data);
      setForm(check.data.settings);
      toast({
        variant: 'success',
        title: 'Backup restored',
        message: 'Validated JSON snapshot loaded into browser storage.',
      });
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Settings & Data Management"
        subtitle="Configure business profile, workflow rules, numbering formats, simulated role matrix, and local JSON backups."
        actions={
          (tab === 'profile' || tab === 'rules') && perms.settings.configure ? (
            <Button size="sm" onClick={handleSaveSettings}>
              <Save className="h-3.5 w-3.5" /> Save Changes
            </Button>
          ) : null
        }
      />

      <Card className="p-1.5 flex flex-wrap gap-1 self-start">
        {[
          { id: 'profile', label: 'Business Profile & Print' },
          { id: 'rules', label: 'Workflow & Numbering' },
          { id: 'roles', label: 'Role Matrix (Simulated)' },
          { id: 'data', label: 'Backup, Restore & Reset' },
          { id: 'audit', label: 'Activity Log' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-electric-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </Card>

      {tab === 'profile' && (
        <Card className="p-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Company Name (Demo)">
            <Input
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              disabled={!perms.settings.configure}
            />
          </Field>
          <Field label="Facility / Lab Name">
            <Input
              value={form.labName}
              onChange={(e) => setForm({ ...form, labName: e.target.value })}
              disabled={!perms.settings.configure}
            />
          </Field>
          <Field label="Address Line (Fictional)">
            <Input
              value={form.addressLine}
              onChange={(e) => setForm({ ...form, addressLine: e.target.value })}
              disabled={!perms.settings.configure}
            />
          </Field>
          <Field label="City / State">
            <Input
              value={form.cityState}
              onChange={(e) => setForm({ ...form, cityState: e.target.value })}
              disabled={!perms.settings.configure}
            />
          </Field>
          <Field label="Demo Phone">
            <Input
              value={form.phoneDemo}
              onChange={(e) => setForm({ ...form, phoneDemo: e.target.value })}
              disabled={!perms.settings.configure}
            />
          </Field>
          <Field label="Demo Email">
            <Input
              value={form.emailDemo}
              onChange={(e) => setForm({ ...form, emailDemo: e.target.value })}
              disabled={!perms.settings.configure}
            />
          </Field>
          <Field label="Default Currency">
            <Select
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              disabled={!perms.settings.configure}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </Select>
          </Field>
          <Field label="Date Display Format">
            <Select
              value={form.dateFormat}
              onChange={(e) => setForm({ ...form, dateFormat: e.target.value as typeof form.dateFormat })}
              disabled={!perms.settings.configure}
            >
              <option value="dd MMM yyyy">26 Dec 2026</option>
              <option value="yyyy-MM-dd">2026-12-26</option>
              <option value="dd/MM/yyyy">26/12/2026</option>
            </Select>
          </Field>
          <Field label="Printable Record Footer Disclaimer" className="sm:col-span-2">
            <Textarea
              value={form.printFooterNote}
              onChange={(e) => setForm({ ...form, printFooterNote: e.target.value })}
              disabled={!perms.settings.configure}
            />
          </Field>
          <div className="sm:col-span-2 flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs text-slate-500">Appearance theme preference</div>
            <Button variant="outline" size="sm" onClick={toggleTheme}>
              Switch to {db.preferences.theme === 'light' ? 'Dark' : 'Light'} Mode
            </Button>
          </div>
        </Card>
      )}

      {tab === 'rules' && (
        <Card className="p-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Default Interval (Months)">
              <Input
                type="number"
                min={1}
                value={form.defaultIntervalMonths}
                onChange={(e) => setForm({ ...form, defaultIntervalMonths: Number(e.target.value) || 12 })}
                disabled={!perms.settings.configure}
              />
            </Field>
            <Field label="Due-Soon Alert Window (Days)">
              <Input
                type="number"
                min={1}
                value={form.dueSoonDays}
                onChange={(e) => setForm({ ...form, dueSoonDays: Number(e.target.value) || 30 })}
                disabled={!perms.settings.configure}
              />
            </Field>
            <Field label={`Default Service Fee (${form.currency})`}>
              <Input
                type="number"
                min={0}
                value={form.defaultServiceFee}
                onChange={(e) => setForm({ ...form, defaultServiceFee: Number(e.target.value) || 0 })}
                disabled={!perms.settings.configure}
              />
            </Field>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.requireReviewBeforeRelease}
                onChange={(e) => setForm({ ...form, requireReviewBeforeRelease: e.target.checked })}
                disabled={!perms.settings.configure}
              />
              Require finalized "Accepted Record" review before releasing a job
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.autoUpdateInstrumentDueOnRelease}
                onChange={(e) => setForm({ ...form, autoUpdateInstrumentDueOnRelease: e.target.checked })}
                disabled={!perms.settings.configure}
              />
              Automatically update linked instrument next entered due date when job is released
            </label>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 pt-4">
            <h3 className="text-xs font-semibold mb-3">Reference Numbering Prefixes</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Object.entries(form.numbering).map(([key, val]) => (
                <Field key={key} label={key.replace('Prefix', '')}>
                  <Input
                    value={val}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        numbering: { ...form.numbering, [key]: e.target.value.toUpperCase() },
                      })
                    }
                    disabled={!perms.settings.configure}
                    className="font-mono"
                  />
                </Field>
              ))}
            </div>
          </div>
        </Card>
      )}

      {tab === 'roles' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
            Simulated frontend-only role permission matrix. Switch roles anytime from the top-right profile menu. This is not production security or authentication.
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-950/50 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2.5 pl-4 text-left">Role</th>
                  <th className="px-2 py-2.5 text-center">Instruments</th>
                  <th className="px-2 py-2.5 text-center">Jobs</th>
                  <th className="px-2 py-2.5 text-center">Readings</th>
                  <th className="px-2 py-2.5 text-center">Approve Reviews</th>
                  <th className="px-2 py-2.5 text-center">Billing</th>
                  <th className="py-2.5 pr-4 text-center">Configure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {ROLE_OPTIONS.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pl-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{r.label}</div>
                      <div className="text-[11px] text-slate-500">{r.description}</div>
                    </td>
                    <td className="px-2 py-2.5 text-center">{r.permissions.instruments.write ? 'Write' : 'Read'}</td>
                    <td className="px-2 py-2.5 text-center">{r.permissions.jobs.write ? 'Write' : 'Read'}</td>
                    <td className="px-2 py-2.5 text-center">{r.permissions.readings.write ? 'Write' : 'Read'}</td>
                    <td className="px-2 py-2.5 text-center">{r.permissions.reviews.approve ? 'Yes' : '—'}</td>
                    <td className="px-2 py-2.5 text-center">{r.permissions.billing.write ? 'Write' : r.permissions.billing.read ? 'Read' : 'Hidden'}</td>
                    <td className="py-2.5 pr-4 text-center">{r.permissions.settings.configure ? 'Yes' : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold">Export JSON Backup</h3>
            <p className="text-xs text-slate-500">
              Download the complete normalized local dataset (version {db.schemaVersion}) to a JSON file.
            </p>
            <Button size="sm" variant="outline" onClick={() => downloadJsonBackup(db)}>
              <Download className="h-3.5 w-3.5" /> Download Backup JSON
            </Button>
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold">Restore JSON Backup</h3>
            <p className="text-xs text-slate-500">
              Validates schema and foreign-key relationships before overwriting local state.
            </p>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <Upload className="h-3.5 w-3.5" />
              Choose JSON File
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => handleRestoreFile(e.target.files?.[0])}
              />
            </label>
            {restoreErrors.length > 0 && (
              <div className="rounded-lg bg-rose-50 p-2.5 text-[11px] text-rose-700 space-y-1">
                {restoreErrors.map((err, i) => (
                  <div key={i}>• {err}</div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3 border-rose-200/70 dark:border-rose-900/50">
            <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">Reset Demo Data</h3>
            <p className="text-xs text-slate-500">
              Replaces all locally saved edits with the original seeded demonstration records.
            </p>
            <Button
              size="sm"
              variant="danger"
              disabled={!perms.settings.reset}
              onClick={() => setResetOpen(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
            </Button>
          </Card>
        </div>
      )}

      {tab === 'audit' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-950/50 text-[11px] text-slate-500 sticky top-0">
                <tr>
                  <th className="py-2.5 pl-4 text-left">Timestamp</th>
                  <th className="px-2 py-2.5 text-left">Actor</th>
                  <th className="px-2 py-2.5 text-left">Module</th>
                  <th className="py-2.5 pr-4 text-left">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {db.activityLog.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pl-4 font-mono-num text-slate-500 whitespace-nowrap">{formatDateTime(a.timestamp)}</td>
                    <td className="px-2 py-2.5 font-medium">{a.actor}</td>
                    <td className="px-2 py-2.5 uppercase text-[10px] font-semibold text-slate-500">{a.module}</td>
                    <td className="py-2.5 pr-4">{a.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setForm(useAppStore.getState().db.settings);
          toast({ variant: 'info', title: 'Demo data reset to factory seed' });
        }}
        title="Reset all demo data?"
        message="This will remove all changes you made in local browser storage and restore the initial fictional dataset for LEO CalibrateX."
        confirmLabel="Yes, Reset Data"
        danger
      />
    </div>
  );
}
