import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Copy,
  Download,
  Eye,
  Plus,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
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
import { addMonthsToDate, cn, formatDate, todayISO } from '@/lib/utils';
import { exportRowsToCsv, exportRowsToExcel, parseCsvText } from '@/lib/exports';
import type { ClientAlias, Instrument, InstrumentStatus } from '@/types/domain';

export function InstrumentsPage() {
  const db = useAppStore((s) => s.db);
  const addInstrument = useAppStore((s) => s.addInstrument);
  const updateInstrument = useAppStore((s) => s.updateInstrument);
  const duplicateInstrument = useAppStore((s) => s.duplicateInstrument);
  const toggleArchiveInstrument = useAppStore((s) => s.toggleArchiveInstrument);
  const addClient = useAppStore((s) => s.addClient);
  const updateClient = useAppStore((s) => s.updateClient);
  const toggleArchiveClient = useAppStore((s) => s.toggleArchiveClient);
  const toast = useToastStore((s) => s.push);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const perms = getRolePermissions(db.preferences.activeRole);

  const [tab, setTab] = useState<'instruments' | 'clients'>('instruments');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');
  const [categoryFilter, setCategoryFilter] = useState<string>(searchParams.get('category') || 'all');
  const [showArchived, setShowArchived] = useState(false);

  // Instrument modal state
  const [insModalOpen, setInsModalOpen] = useState(false);
  const [editingIns, setEditingIns] = useState<Instrument | null>(null);
  const [insForm, setInsForm] = useState({
    clientId: db.clients[0]?.id || '',
    instrumentIdLabel: '',
    serialModelLabel: db.settings.dictionaries.serialModelLabels[0] || '',
    measurementCategory: db.settings.dictionaries.measurementCategories[0] || '',
    rangeLabel: db.settings.dictionaries.rangeLabels[0] || '',
    location: db.settings.dictionaries.locations[0] || '',
    lastDate: todayISO(),
    intervalMonths: db.settings.defaultIntervalMonths,
    dueDate: addMonthsToDate(todayISO(), db.settings.defaultIntervalMonths),
    status: 'active' as InstrumentStatus,
    notes: '',
  });
  const [insError, setInsError] = useState('');

  // Client modal state
  const [cliModalOpen, setCliModalOpen] = useState(false);
  const [editingCli, setEditingCli] = useState<ClientAlias | null>(null);
  const [cliForm, setCliForm] = useState({
    aliasName: '',
    sectorLabel: '',
    siteLocation: 'Chennai, TN (Demo)',
    contactLabel: '',
    phoneDemo: '',
    emailDemo: '',
    notes: '',
  });
  const [cliError, setCliError] = useState('');

  // CSV Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<Array<{ rowNum: number; instrumentIdLabel: string; clientAlias: string; category: string; rangeLabel: string; dueDate: string; error?: string }>>([]);

  const filteredInstruments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.instruments.filter((i) => {
      if (!showArchived && i.archived) return false;
      if (statusFilter !== 'all' && i.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && i.measurementCategory !== categoryFilter) return false;
      if (q) {
        const cli = db.clients.find((c) => c.id === i.clientId);
        return (
          i.instrumentIdLabel.toLowerCase().includes(q) ||
          i.refCode.toLowerCase().includes(q) ||
          i.serialModelLabel.toLowerCase().includes(q) ||
          i.location.toLowerCase().includes(q) ||
          (cli?.aliasName.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [db.instruments, db.clients, search, statusFilter, categoryFilter, showArchived]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.clients.filter((c) => {
      if (!showArchived && c.archived) return false;
      if (!q) return true;
      return (
        c.aliasName.toLowerCase().includes(q) ||
        c.refCode.toLowerCase().includes(q) ||
        c.siteLocation.toLowerCase().includes(q)
      );
    });
  }, [db.clients, search, showArchived]);

  const openNewInstrument = () => {
    const today = todayISO();
    setEditingIns(null);
    setInsError('');
    setInsForm({
      clientId: db.clients.find((c) => !c.archived)?.id || '',
      instrumentIdLabel: '',
      serialModelLabel: db.settings.dictionaries.serialModelLabels[0] || '',
      measurementCategory: db.settings.dictionaries.measurementCategories[0] || '',
      rangeLabel: db.settings.dictionaries.rangeLabels[0] || '',
      location: db.settings.dictionaries.locations[0] || '',
      lastDate: today,
      intervalMonths: db.settings.defaultIntervalMonths,
      dueDate: addMonthsToDate(today, db.settings.defaultIntervalMonths),
      status: 'active',
      notes: '',
    });
    setInsModalOpen(true);
  };

  const openEditInstrument = (ins: Instrument) => {
    setEditingIns(ins);
    setInsError('');
    setInsForm({
      clientId: ins.clientId,
      instrumentIdLabel: ins.instrumentIdLabel,
      serialModelLabel: ins.serialModelLabel,
      measurementCategory: ins.measurementCategory,
      rangeLabel: ins.rangeLabel,
      location: ins.location,
      lastDate: ins.lastDate,
      intervalMonths: ins.intervalMonths,
      dueDate: ins.dueDate,
      status: ins.status,
      notes: ins.notes,
    });
    setInsModalOpen(true);
  };

  const handleSaveInstrument = () => {
    setInsError('');
    if (!insForm.clientId || !insForm.instrumentIdLabel.trim()) {
      setInsError('Client alias and Instrument ID label are required.');
      return;
    }
    const res = editingIns
      ? updateInstrument(editingIns.id, insForm)
      : addInstrument(insForm);
    if (!res.ok) {
      setInsError(res.error || 'Unable to save instrument.');
      return;
    }
    toast({
      variant: 'success',
      title: editingIns ? 'Instrument updated' : 'Instrument registered',
      message: `${insForm.instrumentIdLabel} saved locally.`,
    });
    setInsModalOpen(false);
  };

  const handleSaveClient = () => {
    setCliError('');
    if (!cliForm.aliasName.trim()) {
      setCliError('Client alias name is required.');
      return;
    }
    const res = editingCli ? updateClient(editingCli.id, cliForm) : addClient(cliForm);
    if (!res.ok) {
      setCliError(res.error || 'Unable to save client.');
      return;
    }
    toast({
      variant: 'success',
      title: editingCli ? 'Client alias updated' : 'Client alias added',
      message: `${cliForm.aliasName} saved locally.`,
    });
    setCliModalOpen(false);
  };

  const handleExport = (kind: 'csv' | 'xlsx') => {
    const rows = filteredInstruments.map((i) => ({
      refCode: i.refCode,
      clientAlias: db.clients.find((c) => c.id === i.clientId)?.aliasName ?? '',
      instrumentId: i.instrumentIdLabel,
      serialModel: i.serialModelLabel,
      category: i.measurementCategory,
      rangeLabel: i.rangeLabel,
      location: i.location,
      lastDate: i.lastDate,
      dueDate: i.dueDate,
      status: i.status,
    }));
    if (kind === 'csv') {
      exportRowsToCsv('leo-calibratex-instruments.csv', rows);
    } else {
      exportRowsToExcel('leo-calibratex-instruments.xlsx', 'Instruments', rows);
    }
    toast({ variant: 'info', title: `Exported ${rows.length} instrument(s)` });
  };

  const handleCsvUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const { rows } = parseCsvText(text);
      const preview = rows.map((cols, idx) => {
        const instrumentIdLabel = cols[0] || '';
        const clientAlias = cols[1] || '';
        const category = cols[2] || db.settings.dictionaries.measurementCategories[0];
        const rangeLabel = cols[3] || db.settings.dictionaries.rangeLabels[0];
        const dueDate = cols[4] || addMonthsToDate(todayISO(), 12);
        let error: string | undefined;
        if (!instrumentIdLabel) error = 'Missing Instrument ID';
        else if (db.instruments.some((i) => i.instrumentIdLabel.toLowerCase() === instrumentIdLabel.toLowerCase())) {
          error = 'Duplicate Instrument ID';
        } else if (!db.clients.some((c) => c.aliasName.toLowerCase() === clientAlias.toLowerCase())) {
          error = 'Client alias not found';
        }
        return { rowNum: idx + 2, instrumentIdLabel, clientAlias, category, rangeLabel, dueDate, error };
      });
      setImportPreview(preview);
    };
    reader.readAsText(file);
  };

  const commitImport = () => {
    let added = 0;
    for (const row of importPreview) {
      if (row.error) continue;
      const client = db.clients.find((c) => c.aliasName.toLowerCase() === row.clientAlias.toLowerCase());
      if (!client) continue;
      const res = addInstrument({
        clientId: client.id,
        instrumentIdLabel: row.instrumentIdLabel,
        serialModelLabel: db.settings.dictionaries.serialModelLabels[0] || 'General Series',
        measurementCategory: row.category,
        rangeLabel: row.rangeLabel,
        location: db.settings.dictionaries.locations[0] || 'Guindy Bay A (Demo)',
        lastDate: todayISO(),
        dueDate: row.dueDate,
        intervalMonths: 12,
        status: 'active',
        notes: 'Imported via local CSV preview.',
      });
      if (res.ok) added++;
    }
    toast({ variant: 'success', title: `Imported ${added} valid row(s)` });
    setImportOpen(false);
    setImportPreview([]);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Clients & Instrument Registry"
        subtitle="Trace asset identity, client alias links, and manually entered due dates. No metrology advice or accreditation claims."
        actions={
          <>
            {tab === 'instruments' && (
              <>
                <Button variant="outline" size="sm" onClick={() => setImportOpen(true)} disabled={!perms.instruments.write}>
                  <Upload className="h-3.5 w-3.5" />
                  Import CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('csv')}>
                  <Download className="h-3.5 w-3.5" />
                  CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => handleExport('xlsx')}>
                  <Download className="h-3.5 w-3.5" />
                  Excel
                </Button>
                <Button size="sm" onClick={openNewInstrument} disabled={!perms.instruments.write}>
                  <Plus className="h-3.5 w-3.5" />
                  Register Instrument
                </Button>
              </>
            )}
            {tab === 'clients' && (
              <Button
                size="sm"
                disabled={!perms.clients.write}
                onClick={() => {
                  setEditingCli(null);
                  setCliError('');
                  setCliForm({
                    aliasName: '',
                    sectorLabel: '',
                    siteLocation: 'Chennai, TN (Demo)',
                    contactLabel: '',
                    phoneDemo: '',
                    emailDemo: '',
                    notes: '',
                  });
                  setCliModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Client Alias
              </Button>
            )}
          </>
        }
      />

      {/* Tabs + Filters */}
      <Card className="p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800 self-start">
            <button
              type="button"
              onClick={() => setTab('instruments')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                tab === 'instruments'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              )}
            >
              Instruments ({db.instruments.filter((i) => !i.archived).length})
            </button>
            <button
              type="button"
              onClick={() => setTab('clients')}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                tab === 'clients'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              )}
            >
              Client Aliases ({db.clients.filter((c) => !c.archived).length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, alias, model, location…"
                className="pl-8 h-8 text-xs"
              />
            </div>
            {tab === 'instruments' && (
              <>
                <Select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="h-8 text-xs w-auto"
                >
                  <option value="all">All Categories</option>
                  {db.settings.dictionaries.measurementCategories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </Select>
                <Select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-8 text-xs w-auto"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="due_soon">Due Soon</option>
                  <option value="overdue">Overdue</option>
                  <option value="in_job">In Job</option>
                  <option value="held">Held</option>
                </Select>
              </>
            )}
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer ml-1">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded border-slate-300"
              />
              Show archived
            </label>
          </div>
        </div>
      </Card>

      {/* Instruments Table */}
      {tab === 'instruments' ? (
        <Card className="overflow-hidden">
          {filteredInstruments.length === 0 ? (
            <EmptyState
              title="No instruments found"
              description="Adjust your search or filters, or register a new client instrument."
              action={
                <Button size="sm" onClick={openNewInstrument} disabled={!perms.instruments.write}>
                  <Plus className="h-3.5 w-3.5" /> Register Instrument
                </Button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                    <th className="py-2.5 pl-4 pr-2">Ref</th>
                    <th className="px-2 py-2.5">Client Alias</th>
                    <th className="px-2 py-2.5">Instrument ID</th>
                    <th className="px-2 py-2.5">Serial / Model</th>
                    <th className="px-2 py-2.5">Category</th>
                    <th className="px-2 py-2.5">Range</th>
                    <th className="px-2 py-2.5">Location</th>
                    <th className="px-2 py-2.5">Due Date</th>
                    <th className="px-2 py-2.5">Status</th>
                    <th className="py-2.5 pl-2 pr-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredInstruments.map((ins) => {
                    const cli = db.clients.find((c) => c.id === ins.clientId);
                    return (
                      <tr key={ins.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pl-4 pr-2 font-mono text-slate-500">{ins.refCode}</td>
                        <td className="px-2 py-2.5 font-medium text-slate-800 dark:text-slate-200">
                          {cli?.aliasName ?? '—'}
                        </td>
                        <td className="px-2 py-2.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/instruments/${ins.id}`)}
                            className="font-mono font-semibold text-electric-600 hover:underline dark:text-electric-400 cursor-pointer"
                          >
                            {ins.instrumentIdLabel}
                          </button>
                        </td>
                        <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">{ins.serialModelLabel}</td>
                        <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">{ins.measurementCategory}</td>
                        <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">{ins.rangeLabel}</td>
                        <td className="px-2 py-2.5 text-slate-500 dark:text-slate-400">{ins.location}</td>
                        <td className="px-2 py-2.5 font-mono-num text-slate-700 dark:text-slate-300">
                          {formatDate(ins.dueDate, db.settings.dateFormat)}
                        </td>
                        <td className="px-2 py-2.5">
                          <StatusBadge status={ins.archived ? 'archived' : ins.status} />
                        </td>
                        <td className="py-2.5 pl-2 pr-4">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="xs"
                              onClick={() => navigate(`/instruments/${ins.id}`)}
                              title="View detail"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {perms.instruments.write && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => openEditInstrument(ins)}
                                  title="Edit"
                                >
                                  Edit
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="xs"
                                  onClick={() => {
                                    const res = duplicateInstrument(ins.id);
                                    if (res.ok) toast({ variant: 'success', title: 'Instrument duplicated' });
                                  }}
                                  title="Duplicate"
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </Button>
                              </>
                            )}
                            {perms.instruments.archive && (
                              <Button
                                variant="ghost"
                                size="xs"
                                onClick={() => {
                                  toggleArchiveInstrument(ins.id);
                                  toast({ variant: 'info', title: ins.archived ? 'Restored' : 'Archived' });
                                }}
                                title={ins.archived ? 'Restore' : 'Archive'}
                              >
                                {ins.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        /* Client Aliases Table */
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                  <th className="py-2.5 pl-4 pr-2">Ref</th>
                  <th className="px-2 py-2.5">Client Alias</th>
                  <th className="px-2 py-2.5">Sector Label</th>
                  <th className="px-2 py-2.5">Site Location</th>
                  <th className="px-2 py-2.5">Contact Label</th>
                  <th className="px-2 py-2.5 text-center">Instruments</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredClients.map((c) => {
                  const count = db.instruments.filter((i) => i.clientId === c.id && !i.archived).length;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pl-4 pr-2 font-mono text-slate-500">{c.refCode}</td>
                      <td className="px-2 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                        {c.aliasName}
                        {c.archived && <span className="ml-2"><StatusBadge status="archived" /></span>}
                      </td>
                      <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">{c.sectorLabel}</td>
                      <td className="px-2 py-2.5 text-slate-600 dark:text-slate-300">{c.siteLocation}</td>
                      <td className="px-2 py-2.5 text-slate-500 dark:text-slate-400">{c.contactLabel}</td>
                      <td className="px-2 py-2.5 text-center font-mono-num">{count}</td>
                      <td className="py-2.5 pl-2 pr-4 text-right">
                        {perms.clients.write && (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => {
                              setEditingCli(c);
                              setCliForm({
                                aliasName: c.aliasName,
                                sectorLabel: c.sectorLabel,
                                siteLocation: c.siteLocation,
                                contactLabel: c.contactLabel,
                                phoneDemo: c.phoneDemo,
                                emailDemo: c.emailDemo,
                                notes: c.notes,
                              });
                              setCliModalOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                        )}
                        {perms.clients.archive && (
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => toggleArchiveClient(c.id)}
                          >
                            {c.archived ? 'Restore' : 'Archive'}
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
      )}

      {/* Register / Edit Instrument Modal */}
      <Modal
        open={insModalOpen}
        onClose={() => setInsModalOpen(false)}
        title={editingIns ? `Edit ${editingIns.instrumentIdLabel}` : 'Register Client Instrument'}
        description="Record fictional asset labels and manually specified calibration dates."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setInsModalOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSaveInstrument}>Save Instrument</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {insError && (
            <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {insError}
            </div>
          )}
          <Field label="Client Alias" required>
            <Select
              value={insForm.clientId}
              onChange={(e) => setInsForm({ ...insForm, clientId: e.target.value })}
            >
              {db.clients.filter((c) => !c.archived).map((c) => (
                <option key={c.id} value={c.id}>{c.aliasName} ({c.refCode})</option>
              ))}
            </Select>
          </Field>
          <Field label="Instrument ID Label" required>
            <Input
              placeholder="e.g. CAL-PG-055"
              value={insForm.instrumentIdLabel}
              onChange={(e) => setInsForm({ ...insForm, instrumentIdLabel: e.target.value })}
            />
          </Field>
          <Field label="Serial / Model Label">
            <Select
              value={insForm.serialModelLabel}
              onChange={(e) => setInsForm({ ...insForm, serialModelLabel: e.target.value })}
            >
              {db.settings.dictionaries.serialModelLabels.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </Select>
          </Field>
          <Field label="Measurement Category">
            <Select
              value={insForm.measurementCategory}
              onChange={(e) => setInsForm({ ...insForm, measurementCategory: e.target.value })}
            >
              {db.settings.dictionaries.measurementCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Range Label">
            <Select
              value={insForm.rangeLabel}
              onChange={(e) => setInsForm({ ...insForm, rangeLabel: e.target.value })}
            >
              {db.settings.dictionaries.rangeLabels.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <Field label="Location">
            <Select
              value={insForm.location}
              onChange={(e) => setInsForm({ ...insForm, location: e.target.value })}
            >
              {db.settings.dictionaries.locations.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </Select>
          </Field>
          <Field label="Last Recorded Date" required>
            <Input
              type="date"
              value={insForm.lastDate}
              onChange={(e) =>
                setInsForm({
                  ...insForm,
                  lastDate: e.target.value,
                  dueDate: addMonthsToDate(e.target.value, insForm.intervalMonths),
                })
              }
            />
          </Field>
          <Field label="Manual Interval (Months)">
            <Input
              type="number"
              min={1}
              max={60}
              value={insForm.intervalMonths}
              onChange={(e) => {
                const m = Math.max(1, Number(e.target.value) || 12);
                setInsForm({
                  ...insForm,
                  intervalMonths: m,
                  dueDate: addMonthsToDate(insForm.lastDate, m),
                });
              }}
            />
          </Field>
          <Field label="Manually Specified Due Date" required>
            <Input
              type="date"
              value={insForm.dueDate}
              onChange={(e) => setInsForm({ ...insForm, dueDate: e.target.value })}
            />
          </Field>
          <Field label="Status">
            <Select
              value={insForm.status}
              onChange={(e) => setInsForm({ ...insForm, status: e.target.value as InstrumentStatus })}
            >
              <option value="active">Active</option>
              <option value="due_soon">Due Soon</option>
              <option value="overdue">Overdue</option>
              <option value="in_job">In Job</option>
              <option value="held">Held</option>
            </Select>
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea
              value={insForm.notes}
              onChange={(e) => setInsForm({ ...insForm, notes: e.target.value })}
              placeholder="Administrative notes (no sensitive data)"
            />
          </Field>
        </div>
      </Modal>

      {/* Add / Edit Client Alias Modal */}
      <Modal
        open={cliModalOpen}
        onClose={() => setCliModalOpen(false)}
        title={editingCli ? `Edit ${editingCli.aliasName}` : 'Add Client Alias'}
        description="Use fictional alias labels only. No real customer personal data."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setCliModalOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={handleSaveClient}>Save Client Alias</Button>
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {cliError && (
            <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {cliError}
            </div>
          )}
          <Field label="Client Alias Name" required>
            <Input
              value={cliForm.aliasName}
              onChange={(e) => setCliForm({ ...cliForm, aliasName: e.target.value })}
              placeholder="e.g. Bharathi Fluid Controls (Demo)"
            />
          </Field>
          <Field label="Sector Label">
            <Input
              value={cliForm.sectorLabel}
              onChange={(e) => setCliForm({ ...cliForm, sectorLabel: e.target.value })}
              placeholder="e.g. Valves & Gauges (Demo)"
            />
          </Field>
          <Field label="Site Location">
            <Input
              value={cliForm.siteLocation}
              onChange={(e) => setCliForm({ ...cliForm, siteLocation: e.target.value })}
            />
          </Field>
          <Field label="Contact Desk Label">
            <Input
              value={cliForm.contactLabel}
              onChange={(e) => setCliForm({ ...cliForm, contactLabel: e.target.value })}
            />
          </Field>
          <Field label="Demo Phone">
            <Input
              value={cliForm.phoneDemo}
              onChange={(e) => setCliForm({ ...cliForm, phoneDemo: e.target.value })}
              placeholder="+91 44 0000 0000"
            />
          </Field>
          <Field label="Demo Email">
            <Input
              value={cliForm.emailDemo}
              onChange={(e) => setCliForm({ ...cliForm, emailDemo: e.target.value })}
              placeholder="alias@example.invalid"
            />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <Textarea
              value={cliForm.notes}
              onChange={(e) => setCliForm({ ...cliForm, notes: e.target.value })}
            />
          </Field>
        </div>
      </Modal>

      {/* CSV Import Preview Modal */}
      <Modal
        open={importOpen}
        onClose={() => {
          setImportOpen(false);
          setImportPreview([]);
        }}
        title="Import Instruments from CSV"
        description="Expected columns: InstrumentID, ClientAlias, Category, RangeLabel, DueDate (YYYY-MM-DD)."
        size="xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button
              size="sm"
              disabled={importPreview.filter((r) => !r.error).length === 0}
              onClick={commitImport}
            >
              Import {importPreview.filter((r) => !r.error).length} Valid Row(s)
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => handleCsvUpload(e.target.files?.[0])}
            className="text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-electric-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-electric-700 hover:file:bg-electric-100"
          />
          {importPreview.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-950">
                  <tr>
                    <th className="p-2 text-left">Row</th>
                    <th className="p-2 text-left">Instrument ID</th>
                    <th className="p-2 text-left">Client Alias</th>
                    <th className="p-2 text-left">Due Date</th>
                    <th className="p-2 text-left">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {importPreview.map((r) => (
                    <tr key={r.rowNum}>
                      <td className="p-2 font-mono">{r.rowNum}</td>
                      <td className="p-2 font-mono">{r.instrumentIdLabel}</td>
                      <td className="p-2">{r.clientAlias}</td>
                      <td className="p-2 font-mono">{r.dueDate}</td>
                      <td className="p-2">
                        {r.error ? (
                          <span className="text-rose-600 font-medium">{r.error}</span>
                        ) : (
                          <span className="text-emerald-600 font-medium">Ready</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
