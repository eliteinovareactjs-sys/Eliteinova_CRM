// src/pages/leadmanager/LMFollowUps.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, ChevronLeft, ChevronRight, X, Calendar, CalendarDays, Clock,
  Phone, Mail, Filter, CheckCircle2, AlertCircle, Building2, Users,
  Zap, Eye, Pencil, Trash2, Grid3x3, List, UserCheck, UserPlus, Briefcase,
  Activity, MessageSquare, User, MapPin, Sparkles, Target, Copy, Ban,
  ArrowRightCircle, Flag, Bell, BellRing, RotateCcw, CalendarClock,
  Timer, AlarmClock, CalendarCheck, CalendarX, Megaphone, Globe, Layers,
  ChevronsLeft, ChevronsRight, MessageCircle, Play,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const PAGE_SIZE_OPTIONS = [10, 25, 50];

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');
const isAssigned = (v) => !!v && norm(v) !== 'unassigned';

/* Follow-up statuses */
const FOLLOWUP_STATUSES = {
  pending:     { label: 'Pending',     tone: 'purple',  icon: Clock,         desc: 'Scheduled and waiting' },
  today:       { label: 'Today',       tone: 'emerald', icon: CalendarCheck, desc: 'Due today' },
  upcoming:    { label: 'Upcoming',    tone: 'amber',   icon: CalendarDays,  desc: 'Scheduled for later' },
  overdue:     { label: 'Overdue',     tone: 'rose',    icon: AlarmClock,    desc: 'Past the scheduled time' },
  completed:   { label: 'Completed',   tone: 'emerald', icon: CheckCircle2,  desc: 'Follow-up done' },
  cancelled:   { label: 'Cancelled',   tone: 'slate',   icon: CalendarX,     desc: 'No longer required' },
  rescheduled: { label: 'Rescheduled', tone: 'amber',   icon: RotateCcw,     desc: 'Moved to a new slot' },
};

const FOLLOWUP_TYPES = [
  { value: 'Call',       label: 'Phone Call',   icon: Phone,        tone: 'purple' },
  { value: 'WhatsApp',   label: 'WhatsApp',     icon: MessageCircle, tone: 'emerald' },
  { value: 'Email',      label: 'Email',        icon: Mail,         tone: 'amber' },
  { value: 'Meeting',    label: 'Meeting',      icon: Users,        tone: 'rose' },
  { value: 'Site Visit', label: 'Site Visit',   icon: MapPin,       tone: 'slate' },
];

const REMINDER_OPTIONS = [
  { value: 'none',    label: 'No reminder' },
  { value: '15min',   label: '15 minutes before' },
  { value: '30min',   label: '30 minutes before' },
  { value: '1hour',   label: '1 hour before' },
  { value: '1day',    label: '1 day before' },
];

const PRIORITIES = [
  { value: 'High',   label: 'High Priority',   tone: 'rose',    chip: 'bg-rose-50 text-rose-600 border-rose-200' },
  { value: 'Medium', label: 'Medium Priority', tone: 'amber',   chip: 'bg-amber-50 text-amber-600 border-amber-200' },
  { value: 'Low',    label: 'Low Priority',    tone: 'emerald', chip: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
];

const priorityMeta = (p) =>
  PRIORITIES.find((x) => norm(x.value) === norm(p)) || PRIORITIES[1];

const typeMeta = (t) =>
  FOLLOWUP_TYPES.find((x) => norm(x.value) === norm(t)) || FOLLOWUP_TYPES[0];

const SOURCE_ICONS = {
  'Website': Globe, 'Landing Page': Globe, 'Google Ads': Target,
  'Meta Ads': Megaphone, 'Facebook': Megaphone, 'Instagram': Megaphone,
  'YouTube': Megaphone, 'WhatsApp': MessageSquare, 'LinkedIn': Briefcase,
  'Referral': Users, 'Offline Campaign': MapPin, 'Event': Calendar,
  'Promotional Campaign': Megaphone, 'Manual Entry': User, 'Excel/CSV Import': Layers,
};

const channelOf = (source) => ({
  icon: SOURCE_ICONS[source] || Globe,
  label: source || 'Manual Entry',
});

/* Sidebar views */
const VIEWS = [
  { key: 'all',         label: 'All Follow-ups', icon: Calendar,      subtitle: 'Every scheduled follow-up across your team' },
  { key: 'today',       label: "Today's",        icon: CalendarCheck, subtitle: 'Follow-ups due today — act now' },
  { key: 'upcoming',    label: 'Upcoming',       icon: CalendarDays,  subtitle: 'Follow-ups scheduled for later' },
  { key: 'overdue',     label: 'Overdue',        icon: AlarmClock,    subtitle: 'Missed follow-ups that need attention' },
  { key: 'completed',   label: 'Completed',      icon: CheckCircle2,  subtitle: 'Successfully completed follow-ups' },
  { key: 'calendar',    label: 'Calendar',       icon: CalendarDays,  subtitle: 'Browse follow-ups by date' },
];

const TONES = {
  purple:  'bg-violet-100 text-brand-purple ring-violet-200',
  emerald: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  amber:   'bg-amber-100 text-amber-700 ring-amber-200',
  rose:    'bg-rose-100 text-brand-magenta ring-rose-200',
  slate:   'bg-slate-100 text-slate-600 ring-slate-200',
};

const LIST_GRID =
  'grid items-center gap-4 grid-cols-[20px_minmax(0,1.7fr)_minmax(0,1.4fr)_minmax(0,1.1fr)_minmax(0,1fr)_140px_215px]';

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadSource = (l) => l.leadSource || 'Unknown';
const initials = (name) =>
  String(name || '?').split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase();

const toTime = (d) => {
  if (!d) return NaN;
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? NaN : t;
};
const formatDate = (d) => {
  const t = toTime(d);
  return Number.isNaN(t)
    ? '—'
    : new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
const formatTime = (d) => {
  const t = toTime(d);
  return Number.isNaN(t)
    ? '—'
    : new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
const endOfToday = () => startOfToday() + 86400000 - 1;

/* Compute the display status from the due date & stored status */
function computeStatus(followup) {
  if (followup.status === 'completed' || followup.status === 'cancelled') return followup.status;
  const t = toTime(followup.dueAt);
  if (Number.isNaN(t)) return followup.status || 'pending';
  const today = startOfToday();
  const tomorrow = today + 86400000;
  if (t < today) return 'overdue';
  if (t < tomorrow) return 'today';
  return 'upcoming';
}

/* Lock background page scroll while a drawer/modal is open */
function useLockBodyScroll() {
  useEffect(() => {
    const scrollY = window.scrollY;
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
      window.scrollTo(0, scrollY);
    };
  }, []);
}

function getPageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('…');
    out.push(p);
  });
  return out;
}

/* Build a demo follow-up from a lead (mock data enrichment) */
function buildFollowUpsFromLeads(leads) {
  const now = new Date();
  const at = (days, hour) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const offsets = [
    { days: 0, hour: 10, status: 'pending' },
    { days: 0, hour: 15, status: 'pending' },
    { days: 1, hour: 11, status: 'pending' },
    { days: 3, hour: 14, status: 'pending' },
    { days: -2, hour: 9, status: 'pending' },
    { days: -1, hour: 16, status: 'pending' },
    { days: 2, hour: 12, status: 'completed' },
    { days: 5, hour: 10, status: 'pending' },
  ];
  const types = FOLLOWUP_TYPES.map((t) => t.value);
  const out = [];
  leads.slice(0, 10).forEach((lead, idx) => {
    const o = offsets[idx % offsets.length];
    out.push({
      id: `FU-${String(idx + 1).padStart(3, '0')}`,
      leadId: lead.id,
      leadName: lead.name,
      leadPhone: leadPhone(lead),
      leadEmail: leadEmail(lead),
      leadSource: leadSource(lead),
      dueAt: at(o.days, o.hour),
      status: o.status,
      type: types[idx % types.length],
      assignedAgent: idx % 3 === 0 ? 'Unassigned' : (lead.assignedAgent || 'Unassigned'),
      reminder: REMINDER_OPTIONS[(idx % 4) + 1].value,
      priority: idx % 4 === 0 ? 'High' : idx % 3 === 0 ? 'Low' : 'Medium',
      notes: idx % 2 === 0 ? 'Discuss project availability and pricing details.' : '',
      websiteId: lead.websiteId,
    });
  });
  return out;
}

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LMFollowUps({ view: initialView = 'all' }) {
  const { activeWebsiteId, activeWebsite } = useAuth();

  const agents = useMemo(
    () => (AGENTS || []).filter((a) => a.websiteId === activeWebsiteId),
    [activeWebsiteId]
  );

  const [followups, setFollowups] = useState(() =>
    buildFollowUpsFromLeads((LEADS || []).filter((l) => l.websiteId === activeWebsiteId))
  );

  const [activeView, setActiveView] = useState(initialView);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [agentFilter, setAgentFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('due');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkAgent, setBulkAgent] = useState('');
  const [editingFollowup, setEditingFollowup] = useState(null);
  const [viewingId, setViewingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [viewMode, setViewMode] = useState('list');
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  /* Reset on project change */
  useEffect(() => {
    setFollowups(buildFollowUpsFromLeads((LEADS || []).filter((l) => l.websiteId === activeWebsiteId)));
    setSelected(new Set());
    setPage(1);
  }, [activeWebsiteId]);

  useEffect(() => { setActiveView(initialView); }, [initialView]);
  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [activeView, search, statusFilter, priorityFilter, agentFilter, typeFilter, sortBy, pageSize]);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const currentView = VIEWS.find((v) => v.key === activeView) || VIEWS[0];
  const ViewIcon = currentView.icon;

  /* View counts */
  const viewCounts = useMemo(() => {
    const counts = { all: followups.length, calendar: followups.length };
    const buckets = { today: 0, upcoming: 0, overdue: 0, completed: 0 };
    followups.forEach((f) => {
      const s = computeStatus(f);
      if (buckets[s] != null) buckets[s] += 1;
    });
    return { ...counts, ...buckets };
  }, [followups]);

  /* Snapshot stats */
  const stats = useMemo(() => {
    const todayStart = startOfToday();
    const todayEnd = endOfToday();
    let todayCount = 0, overdue = 0, completed = 0, upcoming = 0;
    followups.forEach((f) => {
      const t = toTime(f.dueAt);
      const s = computeStatus(f);
      if (s === 'today') todayCount += 1;
      if (s === 'overdue') overdue += 1;
      if (s === 'completed') completed += 1;
      if (s === 'upcoming') upcoming += 1;
      void t; void todayStart; void todayEnd;
    });
    const highPriority = followups.filter((f) => f.priority === 'High' && computeStatus(f) !== 'completed').length;
    return { todayCount, overdue, completed, upcoming, highPriority };
  }, [followups]);

  const sources = useMemo(() => Array.from(new Set(followups.map((f) => f.leadSource))).sort(), [followups]);

  /* Filtering */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = followups.filter((f) => {
      const status = computeStatus(f);
      if (activeView !== 'all' && activeView !== 'calendar' && status !== activeView) return false;
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (priorityFilter !== 'all' && f.priority !== priorityFilter) return false;
      if (agentFilter !== 'all' && (f.assignedAgent || 'Unassigned') !== agentFilter) return false;
      if (typeFilter !== 'all' && f.type !== typeFilter) return false;
      if (!q) return true;
      return (
        String(f.leadName ?? '').toLowerCase().includes(q) ||
        String(f.leadPhone ?? '').toLowerCase().includes(q) ||
        String(f.leadEmail ?? '').toLowerCase().includes(q) ||
        String(f.notes ?? '').toLowerCase().includes(q)
      );
    });

    const sorted = [...rows];
    if (sortBy === 'name') sorted.sort((a, b) => String(a.leadName ?? '').localeCompare(String(b.leadName ?? '')));
    else if (sortBy === 'priority') {
      const rank = { High: 0, Medium: 1, Low: 2 };
      sorted.sort((a, b) => (rank[a.priority] ?? 3) - (rank[b.priority] ?? 3));
    } else sorted.sort((a, b) => (toTime(a.dueAt) || 0) - (toTime(b.dueAt) || 0));
    return sorted;
  }, [followups, activeView, search, statusFilter, priorityFilter, agentFilter, typeFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(safePage * pageSize, filtered.length);
  const pageRows = filtered.slice(startIdx, startIdx + pageSize);
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((f) => selected.has(f.id));

  /* ========== ACTIONS ========== */
  const updateFollowup = useCallback((id, patch) => {
    setFollowups((prev) => prev.map((f) => (f.id === id ? { ...f, ...patch } : f)));
  }, []);

  const handleStatusChange = (fu, newStatus) => {
    if (fu.status === newStatus) return;
    updateFollowup(fu.id, { status: newStatus });
    showToast(`Follow-up for ${fu.leadName} marked ${FOLLOWUP_STATUSES[newStatus]?.label || newStatus}`, newStatus === 'completed' ? 'success' : 'info');
  };

  const handleComplete = (fu) => {
    updateFollowup(fu.id, { status: 'completed' });
    showToast(`Follow-up for ${fu.leadName} completed`);
  };

  const handleReschedule = (fu, newDate) => {
    updateFollowup(fu.id, { dueAt: newDate, status: 'rescheduled' });
    showToast(`Follow-up for ${fu.leadName} rescheduled`);
  };

  const handleCancelFollowup = (fu) => {
    updateFollowup(fu.id, { status: 'cancelled' });
    showToast(`Follow-up for ${fu.leadName} cancelled`, 'error');
  };

  const toggleRow = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAllOnPage = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) pageRows.forEach((f) => next.delete(f.id));
      else pageRows.forEach((f) => next.add(f.id));
      return next;
    });
  };

  const handleBulkAssign = () => {
    if (!bulkAgent || selected.size === 0) return;
    setFollowups((prev) => prev.map((f) => (selected.has(f.id) ? { ...f, assignedAgent: bulkAgent } : f)));
    showToast(`${selected.size} follow-up${selected.size > 1 ? 's' : ''} assigned to ${bulkAgent}`);
    setSelected(new Set());
    setBulkAgent('');
  };

  const handleBulkComplete = () => {
    if (selected.size === 0) return;
    setFollowups((prev) => prev.map((f) => (selected.has(f.id) ? { ...f, status: 'completed' } : f)));
    showToast(`${selected.size} follow-up${selected.size > 1 ? 's' : ''} completed`);
    setSelected(new Set());
  };

  const handleEditFollowup = (id, updates) => {
    updateFollowup(id, updates);
    setEditingFollowup(null);
    showToast('Follow-up updated successfully');
  };

  const handleDeleteFollowup = (id) => {
    setFollowups((prev) => prev.filter((f) => f.id !== id));
    setSelected((prev) => { const next = new Set(prev); next.delete(id); return next; });
    setConfirmDelete(null);
    showToast('Follow-up deleted', 'error');
  };

  const clearFilters = () => {
    setSearch(''); setStatusFilter('all'); setPriorityFilter('all');
    setAgentFilter('all'); setTypeFilter('all');
  };
  const filtersActive =
    search || statusFilter !== 'all' || priorityFilter !== 'all' ||
    agentFilter !== 'all' || typeFilter !== 'all';

  const viewingFollowup = viewingId ? followups.find((f) => f.id === viewingId) : null;

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-[#FDF8FE] via-white to-[#FBF3FF]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-brand-magenta/[0.05] blur-3xl" />
        <div className="absolute top-1/2 -left-32 h-80 w-80 rounded-full bg-brand-purple/[0.05] blur-3xl" />
      </div>

      <div className="relative space-y-5 px-1 py-1 pb-40">
        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold text-brand-ink">Follow-ups</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Calendar size={13} className="text-brand-magenta" />
              {activeView === 'all' ? 'Never miss a customer follow-up' : currentView.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeWebsite?.name && (
              <div className="flex items-center gap-2 rounded-full border border-brand-magenta/25 bg-gradient-to-r from-brand-magenta/[0.12] to-brand-purple/[0.10] px-4 py-2 text-xs font-semibold text-brand-purple shadow-sm">
                <Building2 size={14} /> {activeWebsite.name}
              </div>
            )}
            <button
              type="button"
              onClick={() => setEditingFollowup({ id: null, leadName: '', type: 'Call', priority: 'Medium', status: 'pending', reminder: 'none', notes: '', assignedAgent: '', dueAt: new Date().toISOString() })}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] hover:-translate-y-0.5"
            >
              <CalendarClock size={13} /> Schedule Follow-up
            </button>
          </div>
        </div>

        {/* SNAPSHOT */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-5 w-1 rounded-full bg-gradient-to-b from-brand-magenta to-brand-purple" />
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Follow-up Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {followups.length} follow-ups across your team
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={CalendarCheck} label="Due Today"       value={stats.todayCount}    color="emerald" />
            <StatCard icon={AlarmClock}    label="Overdue"         value={stats.overdue}       color="rose" />
            <StatCard icon={CalendarDays}  label="Upcoming"        value={stats.upcoming}      color="amber" />
            <StatCard icon={CheckCircle2}  label="Completed"       value={stats.completed}     color="purple" />
            <StatCard icon={Flag}          label="High Priority"   value={stats.highPriority}  color="rose" />
          </div>
        </div>

        {/* VIEW TABS */}
        <div className="card !p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {VIEWS.map((v) => {
              const Icon = v.icon;
              const active = activeView === v.key;
              return (
                <button
                  key={v.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveView(v.key)}
                  className={`group inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-gradient-to-r from-brand-magenta to-brand-purple text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] scale-[1.02]'
                      : 'text-brand-ink/60 hover:bg-brand-lilac/50 hover:text-brand-magenta'
                  }`}
                >
                  <Icon size={13} />
                  {v.label}
                  <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${active ? 'bg-white/25 text-white' : 'bg-brand-lilac/60 text-brand-ink/60'}`}>
                    {viewCounts[v.key] ?? 0}
                  </span>
                </button>
              );
            })}

            <div className="ml-auto flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`rounded-full border p-1.5 transition-all ${viewMode === 'grid' ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/50 hover:bg-brand-lilac/30'}`}
                title="Grid view"
              ><Grid3x3 size={14} /></button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`rounded-full border p-1.5 transition-all ${viewMode === 'list' ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/50 hover:bg-brand-lilac/30'}`}
                title="List view"
              ><List size={14} /></button>
            </div>
          </div>
        </div>

        {/* TABLE / GRID PANEL */}
        <Panel
          title={activeView === 'all' ? 'All Follow-ups' : currentView.label}
          subtitle={`${filtered.length} follow-up${filtered.length === 1 ? '' : 's'}`}
          icon={ViewIcon}
        >
          {/* Toolbar */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search lead name, phone, email or notes"
                className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
              />
            </div>

            <SelectBox icon={Clock} value={statusFilter} onChange={setStatusFilter} label="Status">
              <option value="all">All statuses</option>
              {Object.entries(FOLLOWUP_STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </SelectBox>

            <SelectBox icon={Flag} value={priorityFilter} onChange={setPriorityFilter} label="Priority">
              <option value="all">All priorities</option>
              {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
            </SelectBox>

            <SelectBox icon={UserCheck} value={agentFilter} onChange={setAgentFilter} label="Agent">
              <option value="all">All agents</option>
              <option value="Unassigned">Unassigned</option>
              {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
            </SelectBox>

            <SelectBox icon={Activity} value={typeFilter} onChange={setTypeFilter} label="Type">
              <option value="all">All types</option>
              {FOLLOWUP_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </SelectBox>

            <SelectBox value={sortBy} onChange={setSortBy} label="Sort">
              <option value="due">Due date</option>
              <option value="priority">Priority</option>
              <option value="name">Name A–Z</option>
            </SelectBox>

            <SelectBox icon={List} value={String(pageSize)} onChange={(v) => setPageSize(Number(v))} label="Rows per page">
              {PAGE_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{n} rows</option>)}
            </SelectBox>

            {filtersActive && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-brand-magenta hover:bg-brand-magenta/10"
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>

          {/* Bulk bar */}
          {selected.size > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-brand-magenta/30 bg-gradient-to-r from-brand-magenta/[0.08] to-brand-purple/[0.06] px-4 py-2.5">
              <span className="text-xs font-bold text-brand-ink">{selected.size} selected</span>
              <select
                value={bulkAgent}
                onChange={(e) => setBulkAgent(e.target.value)}
                aria-label="Assign selected follow-ups to agent"
                className="rounded-full border border-brand-lilac bg-white px-3 py-1.5 text-xs font-semibold text-brand-ink focus:outline-none focus:ring-2 focus:ring-brand-magenta/30"
              >
                <option value="">Assign to agent…</option>
                {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
              </select>
              <button
                type="button"
                onClick={handleBulkAssign}
                disabled={!bulkAgent}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-40"
              >
                <UserPlus size={12} /> Assign
              </button>
              <button
                type="button"
                onClick={handleBulkComplete}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-600 hover:bg-emerald-100"
              >
                <CheckCircle2 size={12} /> Mark Completed
              </button>
              <button
                type="button"
                onClick={() => setSelected(new Set())}
                className="ml-auto text-xs font-semibold text-brand-ink/60 hover:text-brand-magenta"
              >
                Clear selection
              </button>
            </div>
          )}

          {/* Content */}
          {filtered.length === 0 ? (
            <EmptyState message={filtersActive ? 'No follow-ups match your filters' : `No ${currentView.label.toLowerCase()} follow-ups yet`} />
          ) : activeView === 'calendar' ? (
            <FollowupCalendar followups={filtered} onView={setViewingId} />
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {pageRows.map((f) => (
                <FollowupCard
                  key={f.id}
                  followup={f}
                  onView={() => setViewingId(f.id)}
                  onEdit={() => setEditingFollowup(f)}
                  onComplete={() => handleComplete(f)}
                  onDelete={() => setConfirmDelete(f)}
                />
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-brand-lilac/70 bg-white">
              <div className={`${LIST_GRID} border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50`}>
                <input
                  type="checkbox"
                  checked={allOnPageSelected}
                  onChange={toggleAllOnPage}
                  aria-label="Select all follow-ups on this page"
                  className="h-4 w-4 accent-[#E31C79]"
                />
                <span>Lead</span>
                <span>Follow-up</span>
                <span>Due</span>
                <span>Agent</span>
                <span>Status</span>
                <span className="text-right">Actions</span>
              </div>

              {pageRows.map((f) => (
                <FollowupRow
                  key={f.id}
                  followup={f}
                  selected={selected}
                  onToggle={toggleRow}
                  onView={() => setViewingId(f.id)}
                  onEdit={() => setEditingFollowup(f)}
                  onComplete={() => handleComplete(f)}
                  onDelete={() => setConfirmDelete(f)}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {filtered.length > 0 && activeView !== 'calendar' && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-lilac bg-white px-4 py-3 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.15)]">
              <p className="text-xs text-brand-ink/60">
                Showing <span className="font-bold text-brand-ink">{startIdx + 1}–{endIdx}</span> of{' '}
                <span className="font-bold text-brand-magenta">{filtered.length}</span> follow-ups
              </p>

              {totalPages > 1 && (
                <nav aria-label="Pagination" className="flex items-center gap-1">
                  <button type="button" onClick={() => setPage(1)} disabled={safePage === 1} aria-label="First page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 transition-all hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40">
                    <ChevronsLeft size={14} />
                  </button>
                  <button type="button" onClick={() => setPage(Math.max(1, safePage - 1))} disabled={safePage === 1} aria-label="Previous page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 transition-all hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40">
                    <ChevronLeft size={14} />
                  </button>

                  {getPageNumbers(safePage, totalPages).map((p, i) =>
                    p === '…' ? (
                      <span key={`dots-${i}`} className="px-1.5 text-xs font-bold text-brand-ink/40">…</span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPage(p)}
                        aria-current={p === safePage ? 'page' : undefined}
                        className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-bold transition-all ${
                          p === safePage
                            ? 'bg-gradient-to-r from-brand-magenta to-brand-purple text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)]'
                            : 'border border-brand-lilac bg-white text-brand-ink/70 hover:border-brand-magenta/40 hover:text-brand-magenta'
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}

                  <button type="button" onClick={() => setPage(Math.min(totalPages, safePage + 1))} disabled={safePage === totalPages} aria-label="Next page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 transition-all hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40">
                    <ChevronRight size={14} />
                  </button>
                  <button type="button" onClick={() => setPage(totalPages)} disabled={safePage === totalPages} aria-label="Last page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 transition-all hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40">
                    <ChevronsRight size={14} />
                  </button>
                </nav>
              )}
            </div>
          )}
        </Panel>

        {/* MODALS & DRAWERS */}
        {editingFollowup && (
          <EditFollowupModal
            followup={editingFollowup}
            agents={agents}
            onClose={() => setEditingFollowup(null)}
            onSubmit={(data) => {
              if (editingFollowup.id) handleEditFollowup(editingFollowup.id, data);
              else {
                const newFu = { ...data, id: `FU-${Date.now()}`, websiteId: activeWebsiteId, leadId: null, leadName: data.leadName || 'New follow-up', leadPhone: '', leadEmail: '', leadSource: 'Manual Entry' };
                setFollowups((prev) => [newFu, ...prev]);
                setEditingFollowup(null);
                showToast('Follow-up scheduled successfully');
              }
            }}
          />
        )}

        {viewingFollowup && (
          <FollowupDetailDrawer
            followup={viewingFollowup}
            onClose={() => setViewingId(null)}
            onEdit={() => { setEditingFollowup(viewingFollowup); setViewingId(null); }}
            onComplete={() => { handleComplete(viewingFollowup); setViewingId(null); }}
            onReschedule={(d) => { handleReschedule(viewingFollowup, d); setViewingId(null); }}
            onCancel={() => { handleCancelFollowup(viewingFollowup); setViewingId(null); }}
          />
        )}

        {confirmDelete && (
          <ConfirmDialog
            title={`Delete follow-up for "${confirmDelete.leadName}"?`}
            message="This will permanently delete this follow-up. This action cannot be undone."
            confirmLabel="Delete Follow-up"
            onCancel={() => setConfirmDelete(null)}
            onConfirm={() => handleDeleteFollowup(confirmDelete.id)}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   FOLLOW-UP CARD (GRID)
   ═══════════════════════════════════════════════════════════════ */
function FollowupCard({ followup: f, onView, onEdit, onComplete, onDelete }) {
  const status = computeStatus(f);
  const meta = FOLLOWUP_STATUSES[status] || FOLLOWUP_STATUSES.pending;
  const prio = priorityMeta(f.priority);
  const type = typeMeta(f.type);
  const TypeIcon = type.icon;
  const ch = channelOf(f.leadSource);
  const ChIcon = ch.icon;

  return (
    <div className="group relative flex flex-col rounded-2xl border-2 border-brand-lilac/80 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:border-brand-magenta/50 hover:shadow-[0_20px_45px_-15px_rgba(227,28,121,0.25)]">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 rounded-t-2xl bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />

      <div className="relative flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-md transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3">
            {initials(f.leadName)}
          </div>
          <div className="min-w-0 flex-1">
            <button type="button" onClick={onView} className="block w-full truncate text-left font-display text-base font-semibold text-brand-ink hover:text-brand-magenta">
              {f.leadName || 'Unnamed lead'}
            </button>
            <p className="truncate text-[11px] text-brand-ink/50">{f.leadPhone || f.leadEmail || '—'}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ring-1 ${TONES[meta.tone]}`}>
            {meta.label}
          </span>
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-brand-lilac/60 bg-gradient-to-br from-brand-mist/80 to-brand-mist/40 p-3 text-xs">
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <TypeIcon size={11} className="shrink-0 text-brand-ink/50" />
            <span className="truncate text-brand-ink/50">Type</span>
            <span className="truncate text-right font-semibold text-brand-ink">{type.label}</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <CalendarDays size={11} className="shrink-0 text-brand-ink/50" />
            <span className="truncate text-brand-ink/50">Due</span>
            <span className="truncate text-right font-semibold text-brand-ink">{formatDate(f.dueAt)}</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <Clock size={11} className="shrink-0 text-brand-ink/50" />
            <span className="truncate text-brand-ink/50">Time</span>
            <span className="truncate text-right font-semibold text-brand-ink">{formatTime(f.dueAt)}</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <UserCheck size={11} className="shrink-0 text-brand-ink/50" />
            <span className="truncate text-brand-ink/50">Agent</span>
            <span className="truncate text-right font-semibold text-brand-ink">{isAssigned(f.assignedAgent) ? f.assignedAgent : 'Unassigned'}</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <ChIcon size={11} className="shrink-0 text-brand-ink/50" />
            <span className="truncate text-brand-ink/50">Source</span>
            <span className="truncate text-right font-semibold text-brand-ink">{ch.label}</span>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between rounded-xl border border-brand-lilac/60 bg-brand-mist/40 px-3 py-2">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">Priority</p>
            <p className="font-display text-sm font-bold text-brand-ink">{prio.label}</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${prio.chip}`}>
            <Flag size={10} />
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onView} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white px-2 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta" title="View details">
            <Eye size={12} className="shrink-0" /> <span className="truncate">View</span>
          </button>
          <button type="button" onClick={onEdit} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple px-2 py-2 text-xs font-semibold text-white shadow-card transition-all hover:brightness-110" title="Edit follow-up">
            <Pencil size={12} className="shrink-0" /> <span className="truncate">Edit</span>
          </button>
          {status !== 'completed' && status !== 'cancelled' && (
            <button type="button" onClick={onComplete} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-2 text-xs font-semibold text-emerald-600 transition-all hover:bg-emerald-100" title="Mark completed">
              <CheckCircle2 size={12} className="shrink-0" /> <span className="truncate">Complete</span>
            </button>
          )}
          <button type="button" onClick={onDelete} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2 py-2 text-xs font-semibold text-rose-500 transition-all hover:bg-rose-100" title="Delete follow-up">
            <Trash2 size={12} className="shrink-0" /> <span className="truncate">Delete</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   FOLLOW-UP ROW (LIST)
   ═══════════════════════════════════════════════════════════════ */
function FollowupRow({ followup: f, selected, onToggle, onView, onEdit, onComplete, onDelete }) {
  const status = computeStatus(f);
  const meta = FOLLOWUP_STATUSES[status] || FOLLOWUP_STATUSES.pending;
  const type = typeMeta(f.type);
  const TypeIcon = type.icon;
  const isSelected = selected.has(f.id);

  return (
    <div className={`${LIST_GRID} border-b border-brand-lilac/50 px-4 py-3 text-xs transition-colors last:border-b-0 hover:bg-brand-mist/50 ${isSelected ? 'bg-brand-magenta/[0.04]' : ''}`}>
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => onToggle(f.id)}
        aria-label={`Select follow-up for ${f.leadName}`}
        className="h-4 w-4 accent-[#E31C79]"
      />

      {/* Lead */}
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-[11px] font-bold text-white shadow-sm">
          {initials(f.leadName)}
        </span>
        <div className="min-w-0">
          <button type="button" onClick={onView} className="block max-w-full truncate text-left text-sm font-semibold text-brand-ink hover:text-brand-magenta">
            {f.leadName || 'Unnamed lead'}
          </button>
          <p className="truncate text-[11px] text-brand-ink/50">{f.leadPhone || f.leadEmail || '—'}</p>
        </div>
      </div>

      {/* Follow-up */}
      <div className="flex min-w-0 items-center gap-1.5">
        <TypeIcon size={12} className="shrink-0 text-brand-magenta" />
        <span className="truncate font-medium text-brand-ink/80">{type.label}</span>
      </div>

      {/* Due */}
      <div className="min-w-0">
        <p className="truncate font-medium text-brand-ink/80">{formatDate(f.dueAt)}</p>
        <p className="truncate text-[11px] text-brand-ink/50">{formatTime(f.dueAt)}</p>
      </div>

      {/* Agent */}
      <div className="truncate font-medium text-brand-ink/70">
        {isAssigned(f.assignedAgent) ? f.assignedAgent : 'Unassigned'}
      </div>

      {/* Status */}
      <div>
        <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ring-1 ${TONES[meta.tone]}`}>
          {meta.label}
        </span>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-1.5">
        <button type="button" onClick={onView} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-lilac bg-white px-2.5 text-[11px] font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta" title="View details">
          <Eye size={12} /> View
        </button>
        <button type="button" onClick={onEdit} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-magenta to-brand-purple px-2.5 text-[11px] font-semibold text-white shadow-card transition-all hover:brightness-110" title="Edit follow-up">
          <Pencil size={12} /> Edit
        </button>
        {status !== 'completed' && status !== 'cancelled' && (
          <button type="button" onClick={onComplete} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-600 transition-all hover:bg-emerald-100" title="Mark completed">
            <CheckCircle2 size={12} /> Done
          </button>
        )}
        <button type="button" onClick={onDelete} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-500 transition-all hover:bg-rose-100" title="Delete follow-up">
          <Trash2 size={12} /> Delete
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   FOLLOW-UP CALENDAR (simple month grid)
   ═══════════════════════════════════════════════════════════════ */
function FollowupCalendar({ followups, onView }) {
  const [month, setMonth] = useState(() => {
    const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d;
  });

  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const today = startOfToday();

  const byDay = useMemo(() => {
    const map = {};
    followups.forEach((f) => {
      const t = toTime(f.dueAt);
      if (Number.isNaN(t)) return;
      const d = new Date(t);
      if (d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth()) {
        const key = d.getDate();
        if (!map[key]) map[key] = [];
        map[key].push(f);
      }
    });
    return map;
  }, [followups, month]);

  const monthLabel = month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const changeMonth = (delta) => setMonth((m) => {
    const d = new Date(m); d.setMonth(d.getMonth() + delta); return d;
  });

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-bold text-brand-ink">{monthLabel}</h3>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => changeMonth(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 hover:border-brand-magenta/40 hover:text-brand-magenta">
            <ChevronLeft size={14} />
          </button>
          <button type="button" onClick={() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); setMonth(d); }} className="rounded-lg border border-brand-lilac bg-white px-3 py-1.5 text-xs font-semibold text-brand-ink hover:border-brand-magenta/40">
            Today
          </button>
          <button type="button" onClick={() => changeMonth(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 hover:border-brand-magenta/40 hover:text-brand-magenta">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="py-1 text-center font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">{d}</div>
        ))}
        {cells.map((day, idx) => {
          if (day === null) return <div key={`empty-${idx}`} className="min-h-[80px] rounded-xl bg-brand-mist/20" />;
          const dayTs = new Date(month.getFullYear(), month.getMonth(), day).getTime();
          const isToday = dayTs === today;
          const items = byDay[day] || [];
          return (
            <div key={day} className={`min-h-[80px] rounded-xl border p-1.5 ${isToday ? 'border-brand-magenta/40 bg-brand-magenta/[0.04]' : 'border-brand-lilac/60 bg-white'}`}>
              <div className="mb-1 flex items-center justify-between">
                <span className={`text-[11px] font-bold ${isToday ? 'text-brand-magenta' : 'text-brand-ink/70'}`}>{day}</span>
                {items.length > 0 && (
                  <span className="rounded-full bg-brand-lilac/70 px-1.5 py-0.5 font-mono text-[8px] font-bold text-brand-purple">{items.length}</span>
                )}
              </div>
              <div className="space-y-1">
                {items.slice(0, 2).map((f) => {
                  const s = computeStatus(f);
                  const meta = FOLLOWUP_STATUSES[s] || FOLLOWUP_STATUSES.pending;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onView(f.id)}
                      className={`block w-full truncate rounded-md border px-1.5 py-0.5 text-left text-[9px] font-semibold ${TONES[meta.tone]}`}
                      title={`${f.leadName} — ${formatTime(f.dueAt)}`}
                    >
                      {formatTime(f.dueAt)} · {f.leadName}
                    </button>
                  );
                })}
                {items.length > 2 && (
                  <p className="px-1 text-[9px] font-semibold text-brand-ink/40">+{items.length - 2} more</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EDIT FOLLOW-UP MODAL
   ═══════════════════════════════════════════════════════════════ */
function EditSection({ icon: Icon, title, children }) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
          <Icon size={12} />
        </span>
        <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">{title}</h4>
      </div>
      {children}
    </div>
  );
}

function EditFollowupModal({ followup, agents, onClose, onSubmit }) {
  useLockBodyScroll();

  const toLocalInput = (iso) => {
    const t = toTime(iso);
    if (Number.isNaN(t)) return '';
    const d = new Date(t);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const [form, setForm] = useState({
    leadName: followup.leadName || '',
    dueAt: toLocalInput(followup.dueAt) || toLocalInput(new Date().toISOString()),
    type: followup.type || 'Call',
    priority: followup.priority || 'Medium',
    status: followup.status || 'pending',
    reminder: followup.reminder || 'none',
    assignedAgent: isAssigned(followup.assignedAgent) ? followup.assignedAgent : '',
    notes: followup.notes || '',
  });
  const [error, setError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.leadName.trim()) return setError('Lead name is required');
    if (!form.dueAt) return setError('Follow-up date & time is required');
    setError('');
    onSubmit({
      leadName: form.leadName.trim(),
      dueAt: new Date(form.dueAt).toISOString(),
      type: form.type,
      priority: form.priority,
      status: form.status,
      reminder: form.reminder,
      assignedAgent: form.assignedAgent || 'Unassigned',
      notes: form.notes.trim(),
    });
  };

  const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
  const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit follow-up">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <CalendarClock size={15} />
            </span>
            <h2 className="font-display text-[15px] font-bold text-brand-ink">
              {followup.id ? 'Edit Follow-up' : 'Schedule Follow-up'}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-6 overflow-y-auto overscroll-contain p-6">
          <EditSection icon={User} title="Lead Information">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className={labelCls}>Lead Name *</span>
                <input value={form.leadName} onChange={set('leadName')} placeholder="Lead name" className={inputCls} autoFocus />
              </label>
            </div>
          </EditSection>

          <EditSection icon={CalendarDays} title="Schedule">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Date & Time *</span>
                <input type="datetime-local" value={form.dueAt} onChange={set('dueAt')} className={inputCls} />
              </label>
              <label className="block">
                <span className={labelCls}>Follow-up Type</span>
                <select value={form.type} onChange={set('type')} className={inputCls}>
                  {FOLLOWUP_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Reminder</span>
                <select value={form.reminder} onChange={set('reminder')} className={inputCls}>
                  {REMINDER_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Assign to Agent</span>
                <select value={form.assignedAgent} onChange={set('assignedAgent')} className={inputCls}>
                  <option value="">Unassigned</option>
                  {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
                </select>
              </label>
            </div>
          </EditSection>

          <EditSection icon={Flag} title="Priority & Status">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Priority</span>
                <select value={form.priority} onChange={set('priority')} className={inputCls}>
                  {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Status</span>
                <select value={form.status} onChange={set('status')} className={inputCls}>
                  {Object.entries(FOLLOWUP_STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </label>
            </div>
          </EditSection>

          <EditSection icon={MessageSquare} title="Notes">
            <textarea value={form.notes} onChange={set('notes')} placeholder="Add any context..." rows={3} className={`${inputCls} resize-none`} />
          </EditSection>

          {error && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle size={13} /> {error}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-brand-lilac/70 bg-brand-mist/40 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">
            Cancel
          </button>
          <button type="submit" className="rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] hover:-translate-y-0.5">
            {followup.id ? 'Save Changes' : 'Schedule Follow-up'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   FOLLOW-UP DETAIL DRAWER
   ═══════════════════════════════════════════════════════════════ */
function FollowupDetailDrawer({ followup: f, onClose, onEdit, onComplete, onReschedule, onCancel }) {
  const status = computeStatus(f);
  const meta = FOLLOWUP_STATUSES[status] || FOLLOWUP_STATUSES.pending;
  const prio = priorityMeta(f.priority);
  const type = typeMeta(f.type);
  const TypeIcon = type.icon;
  const ch = channelOf(f.leadSource);
  const [rescheduleDate, setRescheduleDate] = useState('');

  useLockBodyScroll();

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Follow-up details" className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/40 backdrop-blur-sm">
      <div className="h-full w-full max-w-2xl animate-slide-in-right overflow-y-auto overscroll-contain bg-white shadow-panel">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-brand-lilac bg-gradient-to-r from-brand-mist/60 to-white px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-sm font-bold text-white shadow-sm">
              {initials(f.leadName)}
            </span>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">{f.id}</p>
              <h3 className="font-display text-base font-bold text-brand-ink">{f.leadName}</h3>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-brand-ink/50 hover:bg-brand-lilac" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${TONES[meta.tone]}`}>
              {meta.label}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${prio.chip}`}>
              <Flag size={12} /> {prio.label}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-lilac/60 px-3 py-1.5 text-xs font-bold text-brand-purple">
              <TypeIcon size={12} /> {type.label}
            </span>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-brand-mist/60 to-white p-5">
            <span className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-brand-magenta/10 blur-3xl" />
            <div className="relative flex items-start gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-magenta to-brand-purple text-xl font-bold text-white shadow-md">
                {initials(f.leadName)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold text-brand-ink">{f.leadName}</p>
                <p className="font-mono text-[11px] text-brand-ink/50">{f.id}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-brand-ink/70">
                  {f.leadPhone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={11} className="text-brand-magenta" /> {f.leadPhone}
                    </span>
                  )}
                  {f.leadEmail && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail size={11} className="text-brand-magenta" /> {f.leadEmail}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="card !p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                <CalendarDays size={12} />
              </span>
              <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Follow-up Information</h4>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <InfoRow icon={Calendar}     label="Date"         value={formatDate(f.dueAt)} />
              <InfoRow icon={Clock}        label="Time"         value={formatTime(f.dueAt)} />
              <InfoRow icon={TypeIcon}     label="Type"         value={type.label} />
              <InfoRow icon={Bell}         label="Reminder"     value={REMINDER_OPTIONS.find((r) => r.value === f.reminder)?.label || 'No reminder'} />
              <InfoRow icon={UserCheck}    label="Assigned To"  value={isAssigned(f.assignedAgent) ? f.assignedAgent : 'Unassigned'} />
              <InfoRow icon={Flag}         label="Priority"     value={prio.label} />
              <InfoRow icon={ch.icon}      label="Lead Source"  value={ch.label} />
              <InfoRow icon={Activity}     label="Status"       value={meta.label} />
            </div>
          </div>

          {f.notes && (
            <div className="card !p-5">
              <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                  <MessageSquare size={12} />
                </span>
                <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Notes</h4>
              </div>
              <p className="mt-3 whitespace-pre-line rounded-xl border border-brand-lilac/60 bg-brand-mist/40 p-3 text-sm text-brand-ink/80">
                {f.notes}
              </p>
            </div>
          )}

          {/* Reschedule */}
          {status !== 'completed' && status !== 'cancelled' && (
            <div className="card !p-5">
              <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                  <RotateCcw size={12} />
                </span>
                <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Reschedule</h4>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="datetime-local"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="rounded-xl border border-brand-lilac bg-white px-3 py-2 text-xs text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                />
                <button
                  type="button"
                  disabled={!rescheduleDate}
                  onClick={() => onReschedule(new Date(rescheduleDate).toISOString())}
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <CalendarClock size={12} /> Reschedule
                </button>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="card !p-5">
            <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                <Activity size={12} />
              </span>
              <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Actions</h4>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {status !== 'completed' && status !== 'cancelled' && (
                <>
                  <button onClick={onComplete} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600">
                    <CheckCircle2 size={12} /> Mark Completed
                  </button>
                  <button onClick={onCancel} className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-600">
                    <Ban size={12} /> Cancel Follow-up
                  </button>
                </>
              )}
              {status === 'completed' && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                  <CheckCircle2 size={13} /> This follow-up has been completed.
                </p>
              )}
              {status === 'cancelled' && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink/50">
                  <Ban size={13} /> This follow-up was cancelled.
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onEdit} className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple py-2.5 text-xs font-semibold text-white shadow-card hover:brightness-110">
              <Pencil size={13} /> Edit Follow-up
            </button>
            <button type="button" onClick={onClose} className="flex items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white py-2.5 text-xs font-semibold text-brand-ink hover:bg-brand-lilac/40">
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-lilac/50 text-brand-magenta">
        <Icon size={14} />
      </span>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
        <span className="shrink-0 text-brand-ink/50">{label}</span>
        <span className="truncate font-semibold text-brand-ink">{value}</span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CONFIRM DIALOG
   ═══════════════════════════════════════════════════════════════ */
function ConfirmDialog({ title, message, confirmLabel, onCancel, onConfirm }) {
  useLockBodyScroll();
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-panel">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-500">
            <AlertCircle size={18} />
          </div>
          <h3 className="font-display text-base font-semibold text-brand-ink">{title}</h3>
        </div>
        <p className="mb-5 text-sm text-brand-ink/60">{message}</p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-brand-lilac py-2.5 text-sm font-semibold text-brand-ink hover:bg-brand-lilac/40">
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className="flex-1 rounded-xl bg-rose-500 py-2.5 text-sm font-semibold text-white hover:bg-rose-600">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAF COMPONENTS
   ═══════════════════════════════════════════════════════════════ */
const STAT_THEMES = {
  purple:  { border: 'border-violet-200 hover:border-violet-400', bg: 'bg-violet-50', fg: 'text-brand-purple', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(139,47,214,0.55)]', bar: 'from-brand-purple to-brand-magenta' },
  emerald: { border: 'border-emerald-200 hover:border-emerald-400', bg: 'bg-emerald-50', fg: 'text-emerald-600', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(16,185,129,0.5)]', bar: 'from-emerald-500 to-emerald-400' },
  amber:   { border: 'border-amber-200 hover:border-amber-400', bg: 'bg-amber-50', fg: 'text-amber-600', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(245,158,11,0.5)]', bar: 'from-amber-500 to-orange-400' },
  rose:    { border: 'border-rose-200 hover:border-rose-400', bg: 'bg-rose-50', fg: 'text-brand-magenta', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(227,28,121,0.55)]', bar: 'from-brand-magenta to-brand-purple' },
};

const StatCard = memo(function StatCard({ icon: Icon, label, value, color = 'purple' }) {
  const t = STAT_THEMES[color] || STAT_THEMES.purple;
  return (
    <div className={`group relative flex flex-col items-start gap-2 overflow-hidden rounded-2xl border-2 bg-gradient-to-br from-white via-white to-brand-mist/40 p-4 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.12)] transition-all duration-300 hover:-translate-y-1.5 animate-fade-slide-in ${t.border} ${t.glow}`}>
      <span className={`absolute inset-x-0 top-0 h-1.5 origin-left scale-x-0 bg-gradient-to-r ${t.bar} transition-transform duration-500 group-hover:scale-x-100`} />
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${t.border} ${t.bg} ${t.fg} shadow-sm transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6`}>
        <Icon size={16} />
      </span>
      <div>
        <p className="font-display text-2xl font-bold leading-tight tabular-nums text-brand-ink">{(value || 0).toLocaleString('en-IN')}</p>
        <p className="text-xs font-semibold text-brand-ink/75">{label}</p>
      </div>
    </div>
  );
});

const Panel = memo(function Panel({ title, subtitle, action, icon: Icon, className = '', children }) {
  return (
    <div className={`group/panel relative min-w-0 overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.15)] transition-all duration-300 hover:border-brand-magenta/35 hover:shadow-[0_14px_36px_-16px_rgba(227,28,121,0.28)] ${className}`}>
      <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-brand-magenta/40 to-transparent opacity-70 transition-opacity duration-500 group-hover/panel:opacity-100" />
      <div className="flex items-start justify-between gap-3 border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/60 to-transparent px-5 py-4">
        <div className="flex items-start gap-3">
          {Icon && (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)] transition-transform group-hover/panel:scale-110 group-hover/panel:rotate-3">
              <Icon size={15} />
            </span>
          )}
          <div>
            <h2 className="font-display text-[15px] font-bold leading-tight text-brand-ink">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[11px] font-medium text-brand-ink/60">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
});

const SelectBox = memo(function SelectBox({ icon: Icon, value, onChange, label, children }) {
  return (
    <div className="relative">
      {Icon && <Icon size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-magenta" />}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        className={`max-w-[190px] rounded-full border border-brand-lilac bg-white py-2 pr-7 text-xs font-semibold text-brand-ink hover:bg-brand-lilac/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20 ${Icon ? 'pl-8' : 'pl-3'}`}
      >
        {children}
      </select>
    </div>
  );
});

const EmptyState = memo(function EmptyState({ message }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-lilac text-brand-magenta">
        <Calendar size={22} />
      </span>
      <p className="font-display text-base font-semibold text-brand-ink">{message}</p>
      <p className="max-w-sm text-sm text-brand-ink/50">Scheduled follow-ups will appear here.</p>
    </div>
  );
});

const Toast = memo(function Toast({ message, type }) {
  return (
    <div className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2">
      <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-panel ${
        type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-600'
        : type === 'info' ? 'border-amber-200 bg-amber-50 text-amber-600'
        : 'border-emerald-200 bg-emerald-50 text-emerald-600'
      }`}>
        {type === 'error' ? <AlertCircle size={16} /> : type === 'info' ? <Clock size={16} /> : <CheckCircle2 size={16} />}
        {message}
      </div>
    </div>
  );
});