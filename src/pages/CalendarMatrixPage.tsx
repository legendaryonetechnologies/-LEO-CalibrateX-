import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { useAppStore } from '@/store/useAppStore';
import { Button, Card, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { cn, daysUntil } from '@/lib/utils';

export function CalendarMatrixPage() {
  const db = useAppStore((s) => s.db);
  const navigate = useNavigate();
  const [cursor, setCursor] = useState(new Date());
  const [view, setView] = useState<'calendar' | 'matrix'>('calendar');

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor));
    const end = endOfWeek(endOfMonth(cursor));
    return eachDayOfInterval({ start, end });
  }, [cursor]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, Array<{ id: string; label: string; kind: 'due' | 'job' | 'std'; to: string }>> = {};
    const add = (date: string, item: { id: string; label: string; kind: 'due' | 'job' | 'std'; to: string }) => {
      if (!date) return;
      map[date] = [...(map[date] || []), item];
    };
    for (const i of db.instruments.filter((x) => !x.archived)) {
      add(i.dueDate, { id: `i_${i.id}`, label: `DUE ${i.instrumentIdLabel}`, kind: 'due', to: `/instruments/${i.id}` });
    }
    for (const j of db.jobs.filter((x) => !x.archived)) {
      add(j.targetCompletion, { id: `j_${j.id}`, label: `${j.refCode} target`, kind: 'job', to: `/jobs/${j.id}` });
    }
    for (const s of db.standards.filter((x) => !x.archived)) {
      add(s.validUntilDate, { id: `s_${s.id}`, label: `STD ${s.standardIdLabel}`, kind: 'std', to: `/standards/${s.id}` });
    }
    return map;
  }, [db.instruments, db.jobs, db.standards]);

  const matrixRows = useMemo(() => {
    return [...db.instruments]
      .filter((i) => !i.archived)
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  }, [db.instruments]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Due Calendar & Matrix"
        subtitle="Schedule reminders from manually entered due dates, target completions, and standard valid-until dates."
        actions={
          <>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setView('calendar')}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer',
                  view === 'calendar' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white' : 'text-slate-500'
                )}
              >
                Calendar
              </button>
              <button
                type="button"
                onClick={() => setView('matrix')}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer',
                  view === 'matrix' ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white' : 'text-slate-500'
                )}
              >
                Due-Date Matrix
              </button>
            </div>
            <Button size="sm" onClick={() => navigate('/jobs?new=1')}>
              <Plus className="h-3.5 w-3.5" /> Schedule Job
            </Button>
          </>
        }
      />

      {view === 'calendar' ? (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {format(cursor, 'MMMM yyyy')}
            </div>
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="xs" onClick={() => setCursor(subMonths(cursor, 1))}>
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button variant="outline" size="xs" onClick={() => setCursor(new Date())}>
                Today
              </Button>
              <Button variant="outline" size="xs" onClick={() => setCursor(addMonths(cursor, 1))}>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2 text-center">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {days.map((day) => {
              const key = format(day, 'yyyy-MM-dd');
              const evts = eventsByDate[key] || [];
              const inMonth = isSameMonth(day, cursor);
              const isToday = key === format(new Date(), 'yyyy-MM-dd');
              return (
                <div
                  key={key}
                  className={cn(
                    'min-h-[92px] p-1.5 text-[11px]',
                    !inMonth && 'bg-slate-50/60 text-slate-400 dark:bg-slate-950/40'
                  )}
                >
                  <div className={cn('mb-1 inline-flex h-5 w-5 items-center justify-center rounded-full font-mono-num', isToday && 'bg-electric-600 text-white font-semibold')}>
                    {format(day, 'd')}
                  </div>
                  <div className="space-y-1">
                    {evts.slice(0, 3).map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => navigate(ev.to)}
                        className={cn(
                          'block w-full truncate rounded px-1.5 py-0.5 text-left text-[10px] font-medium cursor-pointer',
                          ev.kind === 'due'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : ev.kind === 'std'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-electric-100 text-electric-800 dark:bg-electric-950 dark:text-electric-300'
                        )}
                      >
                        {ev.label}
                      </button>
                    ))}
                    {evts.length > 3 && (
                      <div className="text-[10px] text-slate-400 pl-1">+{evts.length - 3} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/50">
                <tr>
                  <th className="py-2.5 pl-4 text-left">Instrument</th>
                  <th className="px-2 py-2.5 text-left">Client Alias</th>
                  <th className="px-2 py-2.5 text-left">Category</th>
                  <th className="px-2 py-2.5 text-left">Due Date</th>
                  <th className="px-2 py-2.5 text-center">Overdue</th>
                  <th className="px-2 py-2.5 text-center">0–30d</th>
                  <th className="px-2 py-2.5 text-center">31–90d</th>
                  <th className="px-2 py-2.5 text-center">90d+</th>
                  <th className="py-2.5 pr-4 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {matrixRows.map((i) => {
                  const cli = db.clients.find((c) => c.id === i.clientId);
                  const d = daysUntil(i.dueDate) ?? 999;
                  return (
                    <tr
                      key={i.id}
                      onClick={() => navigate(`/instruments/${i.id}`)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <td className="py-2.5 pl-4 font-mono font-semibold text-electric-600 dark:text-electric-400">
                        {i.instrumentIdLabel}
                      </td>
                      <td className="px-2 py-2.5">{cli?.aliasName ?? '—'}</td>
                      <td className="px-2 py-2.5">{i.measurementCategory}</td>
                      <td className="px-2 py-2.5 font-mono-num">{i.dueDate}</td>
                      <td className="px-2 py-2.5 text-center">
                        {d < 0 && <span className="inline-block h-3 w-8 rounded bg-rose-500" title={`${Math.abs(d)}d overdue`} />}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        {d >= 0 && d <= 30 && <span className="inline-block h-3 w-8 rounded bg-amber-500" title={`${d}d`} />}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        {d > 30 && d <= 90 && <span className="inline-block h-3 w-8 rounded bg-electric-500" title={`${d}d`} />}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        {d > 90 && <span className="inline-block h-3 w-8 rounded bg-emerald-500" title={`${d}d`} />}
                      </td>
                      <td className="py-2.5 pr-4"><StatusBadge status={i.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
