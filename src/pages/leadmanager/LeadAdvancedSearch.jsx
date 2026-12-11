// src/pages/leadmanager/LeadAdvancedSearch.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, X, Filter, SlidersHorizontal, Save, Bookmark,
  Calendar, CalendarDays, Clock, Phone, Mail, User, Users, Globe, Layers,
  Megaphone, Activity, Target, ChevronRight, ChevronLeft,
  ChevronsLeft, ChevronsRight, Eye, Check,
  Building2, Briefcase, Star, Flame,
  ArrowRightCircle, AlertCircle, CheckCircle2, Inbox, RotateCcw, Hash,
  MessageSquare, UserCheck, MapPin,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const PAGE_SIZE_OPTIONS = [10, 25, 50];

const norm = (v) => String(v ?? '').toLowerCase().trim();
const digitsOnly = (v) => String(v ?? '').replace(/\D/g, '');
const isAssigned = (l) => !!l.assignedAgent && norm(l.assignedAgent) !== 'unassigned';

/* Searchable fields */
const SEARCH_FIELDS = [
  { key: 'id',         label: 'Lead ID',         icon: Hash,      placeholder: 'LD-1001' },
  { key: 'name',       label: 'Customer Name',   icon: User,      placeholder: 'Aarav Sharma' },
  { key: 'phone',      label: 'Phone',           icon: Phone,     placeholder: '+91 98765 43210' },
  { key: 'email',      label: 'Email',           icon: Mail,      placeholder: 'name@email.com' },
  { key: 'agent',      label: 'Agent',           icon: UserCheck, placeholder: 'Assigned agent' },
  { key: 'source',     label: 'Source',          icon: Layers,    placeholder: 'Google Ads' },
  { key: 'campaign',   label: 'Campaign',        icon: Megaphone, placeholder: 'Diwali Offer' },
  { key: 'status',     label: 'Status',          icon: Activity,  placeholder: 'New' },
  { key: 'stage',      label: 'Stage',           icon: Target,    placeholder: 'Qualified' },
  { key: 'category',   label: 'Category',        icon: Star,      placeholder: 'Hot Lead' },
];

/* Status & Stage options */
const STATUS_OPTIONS = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];
const STAGE_OPTIONS = ['Enquiry', 'Qualified', 'Site Visit', 'Proposal Sent', 'Negotiation', 'Booked', 'Dropped'];
const CONVERSION_OPTIONS = [
  { value: 'all',      label: 'All leads' },
  { value: 'won',      label: 'Converted' },
  { value: 'lost',     label: 'Lost' },
  { value: 'pending',  label: 'Pending' },
];
const PRIORITIES = [
  { value: 'High',   label: 'High Priority',   dot: 'bg-rose-500' },
  { value: 'Medium', label: 'Medium Priority', dot: 'bg-amber-500' },
  { value: 'Low',    label: 'Low Priority',    dot: 'bg-emerald-500' },
];

const SOURCE_ICONS = {
  'Website': Globe, 'Landing Page': Globe, 'Google Ads': Target, 'Meta Ads': Megaphone,
  'Facebook': Megaphone, 'Instagram': Megaphone, 'YouTube': Megaphone, 'WhatsApp': MessageSquare,
  'LinkedIn': Briefcase, 'Referral': Users, 'Offline Campaign': MapPin, 'Event': Calendar,
  'Promotional Campaign': Megaphone, 'Manual Entry': User, 'Excel/CSV Import': Layers,
};

const TONES = {
  purple:  'bg-violet-100 text-brand-purple ring-violet-200',
  emerald: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  amber:   'bg-amber-100 text-amber-700 ring-amber-200',
  rose:    'bg-rose-100 text-brand-magenta ring-rose-200',
  slate:   'bg-slate-100 text-slate-600 ring-slate-200',
  sky:     'bg-sky-100 text-sky-700 ring-sky-200',
};

const LIST_GRID =
  'grid items-center gap-4 grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,1fr)_120px_140px]';

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadName = (l) => l.name || 'Unnamed lead';
const leadSource = (l) => l.leadSource || 'Unknown';
const leadCampaign = (l) => l.campaign || '';
const leadDate = (l) => l.createdAt ?? l.capturedAt ?? l.date ?? null;
const lastContactDate = (l) => l.lastContactDate ?? l.lastContact ?? null;
const nextFollowUp = (l) => l.nextFollowUp ?? l.followUpDate ?? null;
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
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };
/* yyyy-mm-dd from <input type="date"> → local day start / end */
const dayStart = (v) => new Date(`${v}T00:00:00`).getTime();
const dayEnd = (v) => new Date(`${v}T23:59:59.999`).getTime();
const inRange = (t, from, to) => {
  if (!from && !to) return true;
  if (Number.isNaN(t)) return false;
  if (from && t < dayStart(from)) return false;
  if (to && t > dayEnd(to)) return false;
  return true;
};

/* Lock background page scroll while a drawer is open */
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

/* Page numbers with ellipsis */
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

/* Default empty filter state */
const emptyFilters = () => ({
  search: '',
  searchFields: SEARCH_FIELDS.map((f) => f.key), // which fields to search by default
  status: 'all',
  stage: 'all',
  priority: 'all',
  source: 'all',
  campaign: 'all',
  agent: 'all',
  team: 'all',
  conversion: 'all',
  createdFrom: '',
  createdTo: '',
  lastContactFrom: '',
  lastContactTo: '',
  followUpFrom: '',
  followUpTo: '',
  tags: [],
});

const filtersActive = (f) =>
  f.search || f.status !== 'all' || f.stage !== 'all' || f.priority !== 'all' ||
  f.source !== 'all' || f.campaign !== 'all' || f.agent !== 'all' || f.team !== 'all' ||
  f.conversion !== 'all' || f.createdFrom || f.createdTo || f.lastContactFrom ||
  f.lastContactTo || f.followUpFrom || f.followUpTo || f.tags.length > 0;

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LeadAdvancedSearch() {
  const { activeWebsiteId, activeWebsite } = useAuth();

  const agents = useMemo(
    () => (AGENTS || []).filter((a) => a.websiteId === activeWebsiteId),
    [activeWebsiteId]
  );

  const allLeads = useMemo(
    () => (LEADS || []).filter((l) => l.websiteId === activeWebsiteId).map((l) => ({
      ...l,
      priority: l.priority || 'Medium',
      status: l.status || 'New',
      stage: l.stage || 'Enquiry',
      team: l.team || 'Sales',
      tags: l.tags || [],
    })),
    [activeWebsiteId]
  );

  const [filters, setFilters] = useState(emptyFilters);
  const [draft, setDraft] = useState(emptyFilters); // applied for expanded filter panel
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [savedViews, setSavedViews] = useState([]);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [viewingId, setViewingId] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => { setPage(1); }, [filters, sortBy, pageSize]);

  useEffect(() => {
    setFilters(emptyFilters());
    setDraft(emptyFilters());
    setViewingId(null);
  }, [activeWebsiteId]);

  /* Filter options derived from data */
  const sources = useMemo(() => Array.from(new Set(allLeads.map(leadSource))).sort(), [allLeads]);
  const campaigns = useMemo(() => Array.from(new Set(allLeads.map(leadCampaign).filter(Boolean))).sort(), [allLeads]);
  const teams = useMemo(() => Array.from(new Set(allLeads.map((l) => l.team).filter(Boolean))).sort(), [allLeads]);
  const allTags = useMemo(() => Array.from(new Set(allLeads.flatMap((l) => l.tags))).sort(), [allLeads]);

  /* The core matcher */
  const matches = useCallback((l, f) => {
    const q = norm(f.search);
    if (q) {
      const enabled = new Set(f.searchFields.length > 0 ? f.searchFields : SEARCH_FIELDS.map((x) => x.key));
      const qDigits = digitsOnly(q);
      const checks = [];
      if (enabled.has('id')) checks.push(norm(l.id).includes(q));
      if (enabled.has('name')) checks.push(norm(l.name).includes(q));
      if (enabled.has('phone') && qDigits) checks.push(digitsOnly(leadPhone(l)).includes(qDigits));
      if (enabled.has('email')) checks.push(norm(leadEmail(l)).includes(q));
      if (enabled.has('agent')) checks.push(norm(l.assignedAgent).includes(q));
      if (enabled.has('source')) checks.push(norm(leadSource(l)).includes(q));
      if (enabled.has('campaign')) checks.push(norm(leadCampaign(l)).includes(q));
      if (enabled.has('status')) checks.push(norm(l.status).includes(q));
      if (enabled.has('stage')) checks.push(norm(l.stage).includes(q));
      if (enabled.has('category')) checks.push(norm(l.category).includes(q));
      if (!checks.some(Boolean)) return false;
    }
    if (f.status !== 'all' && l.status !== f.status) return false;
    if (f.stage !== 'all' && l.stage !== f.stage) return false;
    if (f.priority !== 'all' && l.priority !== f.priority) return false;
    if (f.source !== 'all' && leadSource(l) !== f.source) return false;
    if (f.campaign !== 'all' && leadCampaign(l) !== f.campaign) return false;
    if (f.agent !== 'all') {
      if (f.agent === 'unassigned' && isAssigned(l)) return false;
      if (f.agent !== 'unassigned' && l.assignedAgent !== f.agent) return false;
    }
    if (f.team !== 'all' && l.team !== f.team) return false;
    if (f.conversion !== 'all') {
      const won = norm(l.status) === 'won';
      const lost = norm(l.status) === 'lost';
      if (f.conversion === 'won' && !won) return false;
      if (f.conversion === 'lost' && !lost) return false;
      if (f.conversion === 'pending' && (won || lost)) return false;
    }
    if (!inRange(toTime(leadDate(l)), f.createdFrom, f.createdTo)) return false;
    if (!inRange(toTime(lastContactDate(l)), f.lastContactFrom, f.lastContactTo)) return false;
    if (!inRange(toTime(nextFollowUp(l)), f.followUpFrom, f.followUpTo)) return false;
    if (f.tags.length > 0 && !f.tags.some((t) => l.tags.includes(t))) return false;
    return true;
  }, []);

  const filtered = useMemo(() => {
    const rows = allLeads.filter((l) => matches(l, filters));
    const sorted = [...rows];
    if (sortBy === 'name') sorted.sort((a, b) => leadName(a).localeCompare(leadName(b)));
    else if (sortBy === 'priority') {
      const order = { High: 0, Medium: 1, Low: 2 };
      sorted.sort((a, b) => (order[a.priority] ?? 1) - (order[b.priority] ?? 1));
    } else if (sortBy === 'followUp') {
      sorted.sort((a, b) => (toTime(nextFollowUp(a)) || Infinity) - (toTime(nextFollowUp(b)) || Infinity));
    } else {
      sorted.sort((a, b) => (toTime(leadDate(b)) || 0) - (toTime(leadDate(a)) || 0));
    }
    return sorted;
  }, [allLeads, filters, sortBy, matches]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(safePage * pageSize, filtered.length);
  const pageRows = filtered.slice(startIdx, startIdx + pageSize);

  /* Stats */
  const stats = useMemo(() => {
    const today = startOfToday();
    let high = 0, overdue = 0, assigned = 0;
    filtered.forEach((l) => {
      if (l.priority === 'High') high += 1;
      if (isAssigned(l)) assigned += 1;
      const fu = toTime(nextFollowUp(l));
      if (!Number.isNaN(fu) && fu < today) overdue += 1;
    });
    return { total: filtered.length, high, overdue, assigned };
  }, [filtered]);

  /* Apply / reset */
  const applyFilters = () => { setFilters((f) => ({ ...draft, search: f.search })); };
  const resetFilters = () => {
    const empty = emptyFilters();
    setDraft(empty); setFilters(empty); setPage(1);
    showToast('Filters cleared');
  };
  const quickSearch = (val) => setFilters((f) => ({ ...f, search: val }));

  const updateDraft = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const toggleTag = (tag) => {
    setDraft((d) => {
      const has = d.tags.includes(tag);
      return { ...d, tags: has ? d.tags.filter((t) => t !== tag) : [...d.tags, tag] };
    });
  };
  const toggleSearchField = (key) => {
    setDraft((d) => {
      const has = d.searchFields.includes(key);
      return { ...d, searchFields: has ? d.searchFields.filter((k) => k !== key) : [...d.searchFields, key] };
    });
  };

  /* Saved views */
  const saveCurrentView = (name) => {
    const view = {
      id: `view_${Date.now()}`,
      name: name.trim(),
      filters: { ...filters },
      sortBy,
      createdAt: new Date().toISOString(),
    };
    setSavedViews((prev) => [view, ...prev]);
    setShowSaveModal(false);
    showToast(`View "${view.name}" saved`);
  };
  const applySavedView = (view) => {
    setFilters(view.filters);
    setDraft(view.filters);
    setSortBy(view.sortBy || 'newest');
    setPage(1);
    showToast(`Applied view "${view.name}"`);
  };
  const deleteSavedView = (id) => {
    const v = savedViews.find((x) => x.id === id);
    setSavedViews((prev) => prev.filter((x) => x.id !== id));
    showToast(`View "${v?.name}" deleted`, 'error');
  };

  /* Active filter pills — clearing updates both applied filters and the draft form */
  const activePills = useMemo(() => {
    const clearKey = (patch) => () => {
      setFilters((x) => ({ ...x, ...patch }));
      setDraft((x) => ({ ...x, ...patch }));
    };
    const clearTag = (t) => () => {
      setFilters((x) => ({ ...x, tags: x.tags.filter((y) => y !== t) }));
      setDraft((x) => ({ ...x, tags: x.tags.filter((y) => y !== t) }));
    };
    const pills = [];
    const f = filters;
    if (f.status !== 'all') pills.push({ key: 'status', label: `Status: ${f.status}`, clear: clearKey({ status: 'all' }) });
    if (f.stage !== 'all') pills.push({ key: 'stage', label: `Stage: ${f.stage}`, clear: clearKey({ stage: 'all' }) });
    if (f.priority !== 'all') pills.push({ key: 'priority', label: `Priority: ${f.priority}`, clear: clearKey({ priority: 'all' }) });
    if (f.source !== 'all') pills.push({ key: 'source', label: `Source: ${f.source}`, clear: clearKey({ source: 'all' }) });
    if (f.campaign !== 'all') pills.push({ key: 'campaign', label: `Campaign: ${f.campaign}`, clear: clearKey({ campaign: 'all' }) });
    if (f.agent !== 'all') pills.push({ key: 'agent', label: `Agent: ${f.agent}`, clear: clearKey({ agent: 'all' }) });
    if (f.team !== 'all') pills.push({ key: 'team', label: `Team: ${f.team}`, clear: clearKey({ team: 'all' }) });
    if (f.conversion !== 'all') pills.push({ key: 'conversion', label: `Conversion: ${f.conversion}`, clear: clearKey({ conversion: 'all' }) });
    if (f.createdFrom) pills.push({ key: 'createdFrom', label: `Created ≥ ${f.createdFrom}`, clear: clearKey({ createdFrom: '' }) });
    if (f.createdTo) pills.push({ key: 'createdTo', label: `Created ≤ ${f.createdTo}`, clear: clearKey({ createdTo: '' }) });
    if (f.lastContactFrom) pills.push({ key: 'lcFrom', label: `Contact ≥ ${f.lastContactFrom}`, clear: clearKey({ lastContactFrom: '' }) });
    if (f.lastContactTo) pills.push({ key: 'lcTo', label: `Contact ≤ ${f.lastContactTo}`, clear: clearKey({ lastContactTo: '' }) });
    if (f.followUpFrom) pills.push({ key: 'fuFrom', label: `Follow-up ≥ ${f.followUpFrom}`, clear: clearKey({ followUpFrom: '' }) });
    if (f.followUpTo) pills.push({ key: 'fuTo', label: `Follow-up ≤ ${f.followUpTo}`, clear: clearKey({ followUpTo: '' }) });
    f.tags.forEach((t) => pills.push({ key: `tag:${t}`, label: `Tag: ${t}`, clear: clearTag(t) }));
    return pills;
  }, [filters]);

  const viewingLead = viewingId ? allLeads.find((l) => l.id === viewingId) : null;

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">
              Lead Search & Advanced Filters
            </h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Search size={13} className="text-brand-magenta" />
              Find leads using advanced search criteria and filters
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
              onClick={() => setShowSaveModal(true)}
              disabled={!filtersActive(filters)}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Bookmark size={14} /> Save View
            </button>
          </div>
        </div>

        {/* SNAPSHOT */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-5 w-1 rounded-full bg-gradient-to-b from-brand-magenta to-brand-purple" />
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Search Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {stats.total} lead{stats.total === 1 ? '' : 's'} matching current filters
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            <StatCard icon={Inbox}      label="Results"         value={stats.total}     color="purple" />
            <StatCard icon={Flame}      label="High Priority"   value={stats.high}      color="rose" />
            <StatCard icon={Clock}      label="Overdue Follow-up" value={stats.overdue} color="amber" />
            <StatCard icon={UserCheck}  label="Assigned"        value={stats.assigned}  color="emerald" />
          </div>
        </div>

        {/* QUICK SEARCH + TOGGLES */}
        <div className="card !p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[240px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
              <input
                value={filters.search}
                onChange={(e) => quickSearch(e.target.value)}
                placeholder="Search by ID, name, phone, email, agent, source, campaign, status, stage or category…"
                className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-all ${
                showAdvanced
                  ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta'
                  : 'border-brand-lilac bg-white text-brand-ink/60 hover:border-brand-magenta/40'
              }`}
            >
              <SlidersHorizontal size={13} /> Advanced
              {activePills.length > 0 && (
                <span className="rounded-full bg-brand-magenta px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                  {activePills.length}
                </span>
              )}
            </button>
            <SelectBox icon={Activity} value={sortBy} onChange={setSortBy} label="Sort by">
              <option value="newest">Newest first</option>
              <option value="name">Name A–Z</option>
              <option value="priority">Priority</option>
              <option value="followUp">Next follow-up</option>
            </SelectBox>
            <SelectBox icon={Layers} value={String(pageSize)} onChange={(v) => setPageSize(Number(v))} label="Rows per page">
              {PAGE_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{n} rows</option>)}
            </SelectBox>
            {filtersActive(filters) && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-brand-magenta hover:bg-brand-magenta/10"
              >
                <RotateCcw size={12} /> Reset
              </button>
            )}
          </div>

          {activePills.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {activePills.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={p.clear}
                  className="inline-flex items-center gap-1 rounded-full border border-brand-magenta/30 bg-brand-magenta/5 px-2.5 py-1 text-[11px] font-semibold text-brand-magenta hover:bg-brand-magenta/10"
                >
                  {p.label} <X size={10} />
                </button>
              ))}
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-brand-ink/50 hover:text-brand-magenta"
              >
                Clear all
              </button>
            </div>
          )}
        </div>

        {/* ADVANCED FILTER PANEL */}
        {showAdvanced && (
          <div className="card !p-5">
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-brand-lilac/60 pb-2">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                  <Filter size={12} />
                </span>
                <h3 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Advanced Filters</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setDraft(emptyFilters()); }}
                  className="text-xs font-semibold text-brand-ink/50 hover:text-brand-magenta"
                >
                  Clear form
                </button>
                <button
                  type="button"
                  onClick={applyFilters}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] hover:-translate-y-0.5"
                >
                  <Check size={12} /> Apply
                </button>
              </div>
            </div>

            {/* Search-in-fields */}
            <div className="mb-4">
              <p className="mb-2 font-mono text-[9px] uppercase tracking-wider text-brand-ink/40">Search in fields</p>
              <div className="flex flex-wrap gap-1.5">
                {SEARCH_FIELDS.map((f) => {
                  const Icon = f.icon;
                  const active = draft.searchFields.includes(f.key);
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => toggleSearchField(f.key)}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                        active
                          ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta'
                          : 'border-brand-lilac bg-white text-brand-ink/50 hover:border-brand-magenta/40'
                      }`}
                    >
                      <Icon size={10} /> {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              <Field label="Status">
                <select value={draft.status} onChange={(e) => updateDraft({ status: e.target.value })} className={inputCls}>
                  <option value="all">All statuses</option>
                  {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Stage">
                <select value={draft.stage} onChange={(e) => updateDraft({ stage: e.target.value })} className={inputCls}>
                  <option value="all">All stages</option>
                  {STAGE_OPTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Priority">
                <select value={draft.priority} onChange={(e) => updateDraft({ priority: e.target.value })} className={inputCls}>
                  <option value="all">All priorities</option>
                  {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </Field>
              <Field label="Conversion">
                <select value={draft.conversion} onChange={(e) => updateDraft({ conversion: e.target.value })} className={inputCls}>
                  {CONVERSION_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </Field>
              <Field label="Agent">
                <select value={draft.agent} onChange={(e) => updateDraft({ agent: e.target.value })} className={inputCls}>
                  <option value="all">All agents</option>
                  <option value="unassigned">Unassigned</option>
                  {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
                </select>
              </Field>
              <Field label="Team">
                <select value={draft.team} onChange={(e) => updateDraft({ team: e.target.value })} className={inputCls}>
                  <option value="all">All teams</option>
                  {teams.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </Field>
              <Field label="Lead Source">
                <select value={draft.source} onChange={(e) => updateDraft({ source: e.target.value })} className={inputCls}>
                  <option value="all">All sources</option>
                  {sources.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Campaign">
                <select value={draft.campaign} onChange={(e) => updateDraft({ campaign: e.target.value })} className={inputCls}>
                  <option value="all">All campaigns</option>
                  {campaigns.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
            </div>

            {/* Date ranges */}
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
              <DateRange
                label="Created Date"
                icon={Calendar}
                from={draft.createdFrom}
                to={draft.createdTo}
                onFrom={(v) => updateDraft({ createdFrom: v })}
                onTo={(v) => updateDraft({ createdTo: v })}
              />
              <DateRange
                label="Last Contact Date"
                icon={Phone}
                from={draft.lastContactFrom}
                to={draft.lastContactTo}
                onFrom={(v) => updateDraft({ lastContactFrom: v })}
                onTo={(v) => updateDraft({ lastContactTo: v })}
              />
              <DateRange
                label="Next Follow-up"
                icon={CalendarDays}
                from={draft.followUpFrom}
                to={draft.followUpTo}
                onFrom={(v) => updateDraft({ followUpFrom: v })}
                onTo={(v) => updateDraft({ followUpTo: v })}
              />
            </div>

            {/* Tags */}
            {allTags.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 font-mono text-[9px] uppercase tracking-wider text-brand-ink/40">Tags</p>
                <div className="flex flex-wrap gap-1.5">
                  {allTags.map((t) => {
                    const active = draft.tags.includes(t);
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => toggleTag(t)}
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                          active
                            ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta'
                            : 'border-brand-lilac bg-white text-brand-ink/50 hover:border-brand-magenta/40'
                        }`}
                      >
                        {active && <Check size={10} />} {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SAVED VIEWS */}
        {savedViews.length > 0 && (
          <div className="card !p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-brand-ink/40">
                <Bookmark size={11} className="text-brand-magenta" /> Saved views
              </span>
              {savedViews.map((v) => (
                <div key={v.id} className="group inline-flex items-center gap-1 rounded-full border border-brand-lilac bg-white pl-3 pr-1 py-1 text-[11px] font-semibold text-brand-ink/70 hover:border-brand-magenta/40">
                  <button type="button" onClick={() => applySavedView(v)} className="hover:text-brand-magenta">
                    {v.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSavedView(v.id)}
                    className="rounded-full p-0.5 text-brand-ink/40 hover:bg-rose-50 hover:text-rose-500"
                    title="Delete view"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* RESULTS PANEL */}
        <Panel
          title="Search Results"
          subtitle={`${filtered.length} lead${filtered.length === 1 ? '' : 's'} found`}
          icon={Search}
        >
          {filtered.length === 0 ? (
            <EmptyState
              message="No leads match your filters"
              hint="Try relaxing some filters or clearing the search."
              onReset={resetFilters}
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-brand-lilac/70 bg-white">
              <div className={`${LIST_GRID} border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50`}>
                <span>Lead</span>
                <span>Contact</span>
                <span>Source / Campaign</span>
                <span>Status / Stage</span>
                <span>Next Follow-up</span>
                <span className="text-right">Actions</span>
              </div>
              {pageRows.map((l) => (
                <LeadRow key={l.id} lead={l} onView={() => setViewingId(l.id)} />
              ))}
            </div>
          )}

          {filtered.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-lilac bg-white px-4 py-3 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.15)]">
              <p className="text-xs text-brand-ink/60">
                Showing <span className="font-bold text-brand-ink">{startIdx + 1}–{endIdx}</span> of{' '}
                <span className="font-bold text-brand-magenta">{filtered.length}</span> leads
              </p>

              {totalPages > 1 && (
                <nav aria-label="Pagination" className="flex items-center gap-1">
                  <button type="button" onClick={() => setPage(1)} disabled={safePage === 1} aria-label="First page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40">
                    <ChevronsLeft size={14} />
                  </button>
                  <button type="button" onClick={() => setPage(Math.max(1, safePage - 1))} disabled={safePage === 1} aria-label="Previous page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40">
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
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40">
                    <ChevronRight size={14} />
                  </button>
                  <button type="button" onClick={() => setPage(totalPages)} disabled={safePage === totalPages} aria-label="Last page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40">
                    <ChevronsRight size={14} />
                  </button>
                </nav>
              )}
            </div>
          )}
        </Panel>

        {/* MODALS */}
        {showSaveModal && (
          <SaveViewModal
            onClose={() => setShowSaveModal(false)}
            onSave={saveCurrentView}
            existingNames={savedViews.map((v) => v.name)}
          />
        )}

        {viewingLead && (
          <LeadPreviewDrawer lead={viewingLead} onClose={() => setViewingId(null)} />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD ROW
   ═══════════════════════════════════════════════════════════════ */
function LeadRow({ lead: l, onView }) {
  const chIcon = SOURCE_ICONS[leadSource(l)] || Globe;
  const ChIcon = chIcon;
  const prio = PRIORITIES.find((p) => p.value === l.priority) || PRIORITIES[1];
  const fu = toTime(nextFollowUp(l));
  const overdue = !Number.isNaN(fu) && fu < startOfToday();

  return (
    <div className={`${LIST_GRID} border-b border-brand-lilac/50 px-4 py-3 text-xs transition-colors last:border-b-0 hover:bg-brand-mist/50`}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-[11px] font-bold text-white shadow-sm">
          {initials(l.name)}
        </span>
        <div className="min-w-0">
          <button type="button" onClick={onView} className="block max-w-full truncate text-left text-sm font-semibold text-brand-ink hover:text-brand-magenta">
            {leadName(l)}
          </button>
          <p className="truncate font-mono text-[10px] text-brand-ink/40">{l.id}</p>
        </div>
      </div>

      <div className="min-w-0">
        <p className="truncate font-medium text-brand-ink/80">{leadPhone(l) || '—'}</p>
        {leadEmail(l) && <p className="truncate text-[11px] text-brand-ink/50">{leadEmail(l)}</p>}
      </div>

      <div className="min-w-0">
        <p className="flex items-center gap-1 truncate font-medium text-brand-ink/80">
          <ChIcon size={11} className="shrink-0 text-brand-magenta" />
          <span className="truncate">{leadSource(l)}</span>
        </p>
        <p className="truncate text-[11px] text-brand-ink/50">{leadCampaign(l) || '—'}</p>
      </div>

      <div className="min-w-0">
        <p className="truncate font-medium text-brand-ink/80">{l.status}</p>
        <p className="flex items-center gap-1 truncate text-[11px] text-brand-ink/50">
          <span className={`inline-block h-1.5 w-1.5 rounded-full ${prio.dot}`} />
          {l.stage}
        </p>
      </div>

      <div className="min-w-0">
        <p className={`truncate text-[12px] font-semibold ${overdue ? 'text-rose-600' : 'text-brand-ink/70'}`}>
          {formatDate(nextFollowUp(l))}
        </p>
        {overdue && <p className="text-[10px] font-bold uppercase text-rose-500">Overdue</p>}
      </div>

      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onView}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-lilac bg-white px-2.5 text-[11px] font-semibold text-brand-ink hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta"
          title="View lead"
        >
          <Eye size={12} /> View
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SAVE VIEW MODAL
   ═══════════════════════════════════════════════════════════════ */
function SaveViewModal({ onClose, onSave, existingNames }) {
  useLockBodyScroll();
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('View name is required');
    if (existingNames.some((n) => norm(n) === norm(name))) return setError('A view with this name already exists');
    onSave(name);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Save view">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form onSubmit={submit} className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <Bookmark size={15} />
            </span>
            <h2 className="font-display text-[15px] font-bold text-brand-ink">Save Current View</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>
        <div className="space-y-3 p-5">
          <label className="block">
            <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">View Name *</span>
            <input
              value={name}
              onChange={(e) => { setName(e.target.value); if (error) setError(''); }}
              placeholder="e.g. High Priority — Chennai"
              className={inputCls}
              autoFocus
              maxLength={50}
            />
          </label>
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
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] hover:-translate-y-0.5">
            <Save size={12} /> Save View
          </button>
        </div>
      </form>
    </div>
  );
}

/* LEAD PREVIEW DRAWER */
function LeadPreviewDrawer({ lead: l, onClose }) {
  useLockBodyScroll();
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const prio = PRIORITIES.find((p) => p.value === l.priority) || PRIORITIES[1];
  const ChIcon = SOURCE_ICONS[leadSource(l)] || Globe;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lead preview"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/40 backdrop-blur-sm"
    >
      <div className="h-full w-full max-w-lg animate-slide-in-right overflow-y-auto overscroll-contain bg-white shadow-panel">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-brand-lilac bg-gradient-to-r from-brand-mist/60 to-white px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-sm font-bold text-white shadow-sm">
              {initials(l.name)}
            </span>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">{l.id}</p>
              <h3 className="font-display text-base font-bold text-brand-ink">{leadName(l)}</h3>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-brand-ink/50 hover:bg-brand-lilac" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${TONES.purple}`}>
              {l.status}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${TONES.sky}`}>
              {l.stage}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${TONES.amber}`}>
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${prio.dot}`} /> {prio.label}
            </span>
          </div>

          <div className="card !p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                <User size={12} />
              </span>
              <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Contact</h4>
            </div>
            <div className="space-y-2">
              <InfoRow icon={Phone} label="Phone" value={leadPhone(l) || '—'} />
              <InfoRow icon={Mail} label="Email" value={leadEmail(l) || '—'} />
              <InfoRow icon={UserCheck} label="Assigned To" value={isAssigned(l) ? l.assignedAgent : 'Unassigned'} />
              <InfoRow icon={Briefcase} label="Team" value={l.team || '—'} />
            </div>
          </div>

          <div className="card !p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                <Layers size={12} />
              </span>
              <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Source & Campaign</h4>
            </div>
            <div className="space-y-2">
              <InfoRow icon={ChIcon} label="Source" value={leadSource(l)} />
              <InfoRow icon={Megaphone} label="Campaign" value={leadCampaign(l) || '—'} />
              <InfoRow icon={Calendar} label="Created" value={formatDate(leadDate(l))} />
              <InfoRow icon={Clock} label="Last Contact" value={formatDate(lastContactDate(l))} />
              <InfoRow icon={CalendarDays} label="Next Follow-up" value={formatDate(nextFollowUp(l))} />
            </div>
          </div>

          {l.tags.length > 0 && (
            <div className="card !p-5">
              <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                  <Star size={12} />
                </span>
                <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Tags</h4>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {l.tags.map((t) => (
                  <span key={t} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ${TONES.amber}`}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onClose} className="flex items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white py-2.5 text-xs font-semibold text-brand-ink hover:bg-brand-lilac/40">
              Close
            </button>
            <button type="button" onClick={onClose} className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple py-2.5 text-xs font-semibold text-white shadow-card hover:brightness-110">
              <ArrowRightCircle size={13} /> Open Lead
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
   SMALL BUILDING BLOCKS
   ═══════════════════════════════════════════════════════════════ */
const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">{label}</span>
      {children}
    </label>
  );
}

function DateRange({ label, icon: Icon, from, to, onFrom, onTo }) {
  return (
    <div className="rounded-xl border border-brand-lilac/60 bg-brand-mist/30 p-3">
      <p className="mb-2 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">
        <Icon size={11} className="text-brand-magenta" /> {label}
      </p>
      <div className="space-y-2">
        <input type="date" value={from} onChange={(e) => onFrom(e.target.value)} className={inputCls} />
        <input type="date" value={to} onChange={(e) => onTo(e.target.value)} className={inputCls} />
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
    <div className={`group relative flex flex-col items-start gap-2 overflow-hidden rounded-2xl border-2 bg-gradient-to-br from-white via-white to-brand-mist/40 p-4 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.12)] transition-all duration-300 hover:-translate-y-1.5 ${t.border} ${t.glow}`}>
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

const EmptyState = memo(function EmptyState({ message, hint, onReset }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-lilac text-brand-magenta">
        <Search size={22} />
      </span>
      <p className="font-display text-base font-semibold text-brand-ink">{message}</p>
      {hint && <p className="max-w-sm text-sm text-brand-ink/50">{hint}</p>}
      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40 hover:text-brand-magenta"
        >
          <RotateCcw size={13} /> Reset filters
        </button>
      )}
    </div>
  );
});

const Toast = memo(function Toast({ message, type }) {
  return (
    <div className="fixed bottom-6 left-1/2 z-[100] -translate-x-1/2">
      <div className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold shadow-panel ${
        type === 'error' ? 'border-rose-200 bg-rose-50 text-rose-600' : 'border-emerald-200 bg-emerald-50 text-emerald-600'
      }`}>
        {type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
        {message}
      </div>
    </div>
  );
});