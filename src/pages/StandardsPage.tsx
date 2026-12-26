import { useMemo, useState } from 'react';
import { Archive, Plus, RotateCcw, Search } from 'lucide-react';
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
import { addMonthsToDate, daysUntil, formatDate, todayISO } from '@/lib/utils';
import type { ReferenceStandard, StandardStatus } from '@/types/domain';

export function StandardsPage() {
  const db = useAppStore((s) => s.db);
  const addStandard = useAppStore((s) => s.addStandard);
  const updateStandard = useAppStore((s) => s.updateStandard);
  const toggleArchiveStandard = useAppStore((s) => s.toggleArchiveStandard);
  const toast = useToastStore((s) => s.push);
  const perms = getRolePermissions(db.preferences.activeRole);

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ReferenceStandard | null>(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    standardIdLabel: '',
    category: db.settings.dictionaries.standardCategories[0] || '',
    referenceDocLabel: '',
    validUntilDate: addMonthsToDate(todayISO(), 12),
    recordedStatus: 'active' as StandardStatus,
    location: db.settings.dictionaries.locations[0] || '',
    reviewer: db.settings.dictionaries.reviewers[0] || '',
    notes: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.standards.filter((s) => {
      if (!q) return true;
      return (
        s.standardIdLabel.toLowerCase().includes(q) ||
        s.refCode.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.referenceDocLabel.toLowerCase().includes(q)
      );
    });
  }, [db.standards, search]);

  const openNew = () => {
    setEditing(null);
    setError('');
    setForm({
      standardIdLabel: '',
      category: db.settings.dictionaries.standardCategories[0] || '',
      referenceDocLabel: '',
      validUntilDate: addMonthsToDate(todayISO(), 12),
      recordedStatus: 'active',
      location: db.settings.dictionaries.locations[0] || '',
      reviewer: db.settings.dictionaries.reviewers[0] || '',
      notes: '',
    });
    setModalOpen(true);
  };

  const handleSave = () => {
    setError('');
    if (!form.standardIdLabel.trim() || !form.referenceDocLabel.trim()) {
      setError('Standard ID and Reference Document label are required.');
      return;
    }
    const res = editing ? updateStandard(editing.id, form) : addStandard(form);
    if (!res.ok) {
      setError(res.error || 'Failed to save reference standard.');
      return;
    }
    toast({ variant: 'success', title: editing ? 'Standard updated' : 'Reference standard added' });
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reference Standards Register"
        subtitle="Fictional reference labels only — no real traceability or accreditation claims. Expired entered dates are flagged automatically."
        actions={
          <Button size="sm" onClick={openNew} disabled={!perms.standards.write}>
            <Plus className="h-3.5 w-3.5" /> Add Reference Standard
          </Button>
        }
      />

      <Card className="p-3">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search standard ID, category, doc label…"
            className="pl-8 h-8 text-xs"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
              <tr>
                <th className="py-2.5 pl-4 text-left">Ref</th>
                <th className="px-2 py-2.5 text-left">Standard ID</th>
                <th className="px-2 py-2.5 text-left">Category</th>
                <th className="px-2 py-2.5 text-left">Reference Doc Label</th>
                <th className="px-2 py-2.5 text-left">Valid-Until</th>
                <th className="px-2 py-2.5 text-left">Location</th>
                <th className="px-2 py-2.5 text-left">Reviewer</th>
                <th className="px-2 py-2.5 text-left">Status</th>
                <th className="py-2.5 pr-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((s) => {
                const days = daysUntil(s.validUntilDate);
                const derivedStatus =
                  s.archived
                    ? 'archived'
                    : s.recordedStatus === 'quarantined'
                    ? 'quarantined'
                    : days !== null && days < 0
                    ? 'expired'
                    : days !== null && days <= db.settings.dueSoonDays
                    ? 'expiring_soon'
                    : 'active';
                return (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pl-4 font-mono text-slate-500">{s.refCode}</td>
                    <td className="px-2 py-2.5 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {s.standardIdLabel}
                    </td>
                    <td className="px-2 py-2.5">{s.category}</td>
                    <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">{s.referenceDocLabel}</td>
                    <td className="px-2 py-2.5 font-mono-num">
                      {formatDate(s.validUntilDate, db.settings.dateFormat)}
                      {days !== null && days < 0 && (
                        <span className="ml-1.5 text-[10px] font-semibold text-rose-600">
                          ({Math.abs(days)}d past)
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-slate-500">{s.location}</td>
                    <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">{s.reviewer}</td>
                    <td className="px-2 py-2.5"><StatusBadge status={derivedStatus} /></td>
                    <td className="py-2.5 pr-4 text-right">
                      {perms.standards.write && (
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            setEditing(s);
                            setForm({
                              standardIdLabel: s.standardIdLabel,
                              category: s.category,
                              referenceDocLabel: s.referenceDocLabel,
                              validUntilDate: s.validUntilDate,
                              recordedStatus: s.recordedStatus,
                              location: s.location,
                              reviewer: s.reviewer,
                              notes: s.notes,
                            });
                            setModalOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                      {perms.standards.archive && (
                        <Button variant="ghost" size="xs" onClick={() => toggleArchiveStandard(s.id)}>
                          {s.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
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
        title={editing ? `Edit ${editing.standardIdLabel}` : 'Add Reference Standard (Fictional)'}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSave}>Save Standard</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {error && (
            <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          <Field label="Standard ID Label" required>
            <Input
              value={form.standardIdLabel}
              onChange={(e) => setForm({ ...form, standardIdLabel: e.target.value })}
              placeholder="e.g. REF-DIM-A09"
            />
          </Field>
          <Field label="Category">
            <Select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              {db.settings.dictionaries.standardCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Reference Document Label" required>
            <Input
              value={form.referenceDocLabel}
              onChange={(e) => setForm({ ...form, referenceDocLabel: e.target.value })}
              placeholder="e.g. DOC-DEMO-09 (Fictional)"
            />
          </Field>
          <Field label="Valid-Until Date" required>
            <Input
              type="date"
              value={form.validUntilDate}
              onChange={(e) => setForm({ ...form, validUntilDate: e.target.value })}
            />
          </Field>
          <Field label="Recorded Status">
            <Select
              value={form.recordedStatus}
              onChange={(e) => setForm({ ...form, recordedStatus: e.target.value as StandardStatus })}
            >
              <option value="active">Active</option>
              <option value="expiring_soon">Expiring Soon</option>
              <option value="expired">Expired</option>
              <option value="quarantined">Quarantined</option>
            </Select>
          </Field>
          <Field label="Location">
            <Select
              value={form.location}
              onChange={(e) => setForm({ ...form, location: e.target.value })}
            >
              {db.settings.dictionaries.locations.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </Select>
          </Field>
          <Field label="Reviewer">
            <Select
              value={form.reviewer}
              onChange={(e) => setForm({ ...form, reviewer: e.target.value })}
            >
              {db.settings.dictionaries.reviewers.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
