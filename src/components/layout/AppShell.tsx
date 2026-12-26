import React, { useMemo, useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Gauge,
  CalendarClock,
  ClipboardList,
  Scale,
  Ruler,
  FileCheck2,
  ReceiptIndianRupee,
  BarChart3,
  Settings,
  Search,
  Bell,
  Moon,
  Sun,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { cn, formatDateTime } from '@/lib/utils';
import { BrandLogo, StatusBadge } from '@/components/ui/Primitives';
import { useAppStore } from '@/store/useAppStore';
import { ROLE_DEFINITIONS, ROLE_OPTIONS, getRolePermissions } from '@/lib/permissions';
import type { UserRole } from '@/types/domain';

interface NavGroup {
  label: string;
  items: Array<{
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    hidden?: boolean;
  }>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const db = useAppStore((s) => s.db);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const setSidebarCollapsed = useAppStore((s) => s.setSidebarCollapsed);
  const setActiveRole = useAppStore((s) => s.setActiveRole);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);

  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);

  const collapsed = db.preferences.sidebarCollapsed;
  const activeRole = db.preferences.activeRole;
  const roleDef = ROLE_DEFINITIONS[activeRole];
  const perms = getRolePermissions(activeRole);

  useEffect(() => {
    const root = document.documentElement;
    if (db.preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [db.preferences.theme]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
        setRoleOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unreadCount = db.notifications.filter((n) => !n.read).length;
  const overdueInstrumentsCount = db.instruments.filter((i) => !i.archived && i.status === 'overdue').length;
  const pendingReviewCount = db.jobs.filter((j) => !j.archived && j.status === 'pending_review').length;

  const navGroups: NavGroup[] = [
    {
      label: 'Operations',
      items: [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard },
        {
          to: '/instruments',
          label: 'Instruments & Clients',
          icon: Gauge,
          badge: overdueInstrumentsCount > 0 ? overdueInstrumentsCount : undefined,
        },
        { to: '/jobs', label: 'Job Intake', icon: ClipboardList },
        { to: '/calendar', label: 'Due Calendar & Matrix', icon: CalendarClock },
      ],
    },
    {
      label: 'Calibration Records',
      items: [
        { to: '/standards', label: 'Reference Standards', icon: Scale },
        { to: '/readings', label: 'Readings & Worksheet', icon: Ruler },
        {
          to: '/reviews',
          label: 'Review & Certificates',
          icon: FileCheck2,
          badge: pendingReviewCount > 0 ? pendingReviewCount : undefined,
        },
        {
          to: '/billing',
          label: 'Release & Billing',
          icon: ReceiptIndianRupee,
          hidden: !perms.billing.read,
        },
      ],
    },
    {
      label: 'Intelligence & Admin',
      items: [
        { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
        { to: '/settings', label: 'Settings & Data', icon: Settings },
      ],
    },
  ];

  // Global search across real persisted entities
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ id: string; group: string; title: string; subtitle: string; to: string; status?: string }> = [];

    for (const i of db.instruments) {
      if (
        i.instrumentIdLabel.toLowerCase().includes(q) ||
        i.refCode.toLowerCase().includes(q) ||
        i.serialModelLabel.toLowerCase().includes(q) ||
        i.measurementCategory.toLowerCase().includes(q)
      ) {
        const cli = db.clients.find((c) => c.id === i.clientId);
        results.push({
          id: i.id,
          group: 'Instrument',
          title: `${i.instrumentIdLabel} (${i.refCode})`,
          subtitle: `${cli?.aliasName ?? '—'} · ${i.measurementCategory} · ${i.rangeLabel}`,
          to: `/instruments/${i.id}`,
          status: i.status,
        });
      }
    }
    for (const j of db.jobs) {
      if (
        j.refCode.toLowerCase().includes(q) ||
        j.workOrderLabel.toLowerCase().includes(q) ||
        j.coordinator.toLowerCase().includes(q)
      ) {
        const ins = db.instruments.find((i) => i.id === j.instrumentId);
        results.push({
          id: j.id,
          group: 'Job',
          title: `${j.refCode} · ${j.workOrderLabel}`,
          subtitle: `${ins?.instrumentIdLabel ?? '—'} · ${j.serviceScopeLabel}`,
          to: `/jobs/${j.id}`,
          status: j.status,
        });
      }
    }
    for (const s of db.standards) {
      if (s.standardIdLabel.toLowerCase().includes(q) || s.refCode.toLowerCase().includes(q) || s.category.toLowerCase().includes(q)) {
        results.push({
          id: s.id,
          group: 'Standard',
          title: `${s.standardIdLabel} (${s.refCode})`,
          subtitle: `${s.category} · Valid until ${s.validUntilDate}`,
          to: `/standards/${s.id}`,
          status: s.recordedStatus,
        });
      }
    }
    for (const r of db.reviews) {
      if (r.refCode.toLowerCase().includes(q) || r.certificateDraftId.toLowerCase().includes(q)) {
        results.push({
          id: r.id,
          group: 'Review',
          title: `${r.certificateDraftId} (${r.refCode})`,
          subtitle: `${r.reviewer} · ${r.version}`,
          to: `/reviews/${r.id}`,
          status: r.enteredDisposition,
        });
      }
    }
    for (const b of db.billings) {
      if (b.invoiceNumber.toLowerCase().includes(q) || b.refCode.toLowerCase().includes(q)) {
        results.push({
          id: b.id,
          group: 'Billing',
          title: `${b.invoiceNumber} (${b.refCode})`,
          subtitle: `Fee ${b.serviceFee} ${b.currency} · Balance ${b.balance}`,
          to: `/billing/${b.id}`,
          status: b.status,
        });
      }
    }
    return results.slice(0, 12);
  }, [searchQuery, db]);

  const breadcrumbs = useMemo(() => {
    const parts = location.pathname.split('/').filter(Boolean);
    if (parts.length === 0) return [{ label: 'Dashboard', to: '/' }];
    const labels: Record<string, string> = {
      instruments: 'Instruments & Clients',
      jobs: 'Job Intake',
      calendar: 'Due Calendar & Matrix',
      standards: 'Reference Standards',
      readings: 'Readings & Worksheet',
      reviews: 'Review & Certificates',
      billing: 'Release & Billing',
      reports: 'Reports & Analytics',
      settings: 'Settings & Data',
    };
    return [
      { label: 'Home', to: '/' },
      ...parts.map((part, idx) => ({
        label: labels[part] || (idx > 0 ? 'Detail' : part),
        to: `/${parts.slice(0, idx + 1).join('/')}`,
      })),
    ];
  }, [location.pathname]);

  const SidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200 border-r border-slate-800/80">
      <div
        className={cn(
          'flex h-14 items-center border-b border-slate-800/80 px-3.5',
          collapsed ? 'justify-center' : 'justify-between'
        )}
      >
        <button
          type="button"
          onClick={() => navigate('/')}
          className="min-w-0 text-left cursor-pointer"
        >
          <BrandLogo
            compact={collapsed}
            className="[&_div]:text-white [&_.text-slate-500]:text-slate-400"
          />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5" aria-label="Primary navigation">
        {navGroups.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items
                .filter((item) => !item.hidden)
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileMenuOpen(false)}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                          collapsed && 'justify-center px-0',
                          isActive
                            ? 'bg-electric-600 text-white shadow-xs'
                            : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!collapsed && (
                        <>
                          <span className="truncate flex-1">{item.label}</span>
                          {item.badge !== undefined && (
                            <span className="rounded-full bg-rose-500/90 px-1.5 py-0.5 text-[10px] font-semibold text-white leading-none font-mono-num">
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800/80 p-3">
        {!collapsed ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 rounded-lg bg-slate-900 px-2.5 py-2 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-electric-400 shrink-0" />
              <div className="min-w-0 leading-tight">
                <div className="text-slate-200 font-medium truncate">Frontend Demo Mode</div>
                <div className="truncate">Local browser storage only</div>
              </div>
            </div>
            <div className="flex items-center justify-between px-1 text-[10px] text-slate-500">
              <a
                href="https://www.legendaryone.in"
                target="_blank"
                rel="noreferrer"
                className="hover:text-slate-300 transition-colors"
              >
                Powered by Legendary One
              </a>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                className="hidden lg:inline-flex items-center gap-1 rounded p-1 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
              >
                <PanelLeftClose className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="hidden lg:inline-flex rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 dark:bg-slate-950">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200 no-print',
          collapsed ? 'w-[68px]' : 'w-[248px]'
        )}
      >
        {SidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[260px] max-w-[85vw] h-full">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
              {breadcrumbs.map((b, idx) => (
                <React.Fragment key={b.to}>
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />}
                  <button
                    type="button"
                    onClick={() => navigate(b.to)}
                    className={cn(
                      'hover:text-slate-900 dark:hover:text-slate-100 truncate cursor-pointer',
                      idx === breadcrumbs.length - 1 && 'font-medium text-slate-900 dark:text-slate-100'
                    )}
                  >
                    {b.label}
                  </button>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search Trigger */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 h-8 text-xs text-slate-500 hover:border-slate-300 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search records…</span>
              <kbd className="hidden md:inline rounded bg-white px-1.5 py-0.5 text-[10px] font-mono border border-slate-200 dark:bg-slate-900 dark:border-slate-700">
                Ctrl K
              </kbd>
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={`Switch to ${db.preferences.theme === 'light' ? 'dark' : 'light'} mode`}
              aria-label="Toggle color theme"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              {db.preferences.theme === 'light' ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((p) => !p);
                  setRoleOpen(false);
                }}
                aria-label="Notifications"
                className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white font-mono-num">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="fixed sm:absolute right-4 sm:right-0 top-14 sm:top-10 z-40 w-[330px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Notices & Alerts
                    </span>
                    <button
                      type="button"
                      onClick={() => markAllNotificationsRead()}
                      className="text-[11px] font-medium text-electric-600 hover:text-electric-700 cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {db.notifications.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-500">No notices.</div>
                    ) : (
                      db.notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            if (n.link) navigate(n.link);
                          }}
                          className={cn(
                            'w-full text-left px-3.5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer',
                            !n.read && 'bg-electric-50/40 dark:bg-electric-950/20'
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-900 dark:text-slate-100">
                              {n.title}
                            </span>
                            {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-electric-500 shrink-0" />}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            {n.message}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.timestamp)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Simulated Role Switcher & Profile */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleOpen((p) => !p);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 cursor-pointer"
              >
                <div className="h-6 w-6 rounded-full bg-electric-600 text-[10px] font-bold text-white flex items-center justify-center shrink-0">
                  {roleDef.userName
                    .split(' ')
                    .map((w) => w[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="hidden sm:block text-left leading-tight">
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    {roleDef.userName}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">
                    {roleDef.shortLabel} (Demo)
                  </div>
                </div>
              </button>

              {roleOpen && (
                <div className="fixed sm:absolute right-4 sm:right-0 top-14 sm:top-10 z-40 w-[290px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-100 dark:border-slate-800 mb-1">
                    Simulated Role Switcher
                  </div>
                  <div className="space-y-0.5">
                    {ROLE_OPTIONS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setActiveRole(r.id as UserRole);
                          setRoleOpen(false);
                        }}
                        className={cn(
                          'w-full rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer',
                          r.id === activeRole
                            ? 'bg-electric-50 text-electric-700 dark:bg-electric-950/60 dark:text-electric-300'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                        )}
                      >
                        <div className="text-xs font-medium">{r.label}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{r.userName}</div>
                      </button>
                    ))}
                  </div>
                  <div className="mt-1.5 border-t border-slate-100 dark:border-slate-800 px-2 pt-1.5 text-[10px] text-slate-400">
                    Demo-only frontend permissions; not production authentication.
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable page content */}
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-[1440px]">{children}</div>
        </main>
      </div>

      {/* Global Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-slate-950/50 backdrop-blur-[2px] no-print"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSearchOpen(false);
          }}
        >
          <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search instruments, jobs, standards, certificates, invoices…"
                className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-500 dark:border-slate-700 cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {searchQuery.trim() === '' ? (
                <div className="p-5 text-center text-xs text-slate-500">
                  Type a reference code (e.g. <span className="font-mono">CAL-VC-001</span>, <span className="font-mono">JOB-103</span>, <span className="font-mono">STD-103</span>, <span className="font-mono">INV-101</span>) to jump directly to a record.
                </div>
              ) : searchResults.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-500">
                  No matching records found for “{searchQuery}”.
                </div>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={`${res.group}-${res.id}`}
                    type="button"
                    onClick={() => {
                      navigate(res.to);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-electric-600 dark:text-electric-400">
                          {res.group}
                        </span>
                        <span className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                          {res.title}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {res.subtitle}
                      </div>
                    </div>
                    {res.status && <StatusBadge status={res.status} />}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
