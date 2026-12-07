// src/pages/leadmanager/LMPipeline.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X, Filter,
  CheckCircle2, AlertCircle, Building2, Eye, Phone, Mail, Globe, Megaphone,
  Target, MessageSquare, Briefcase, Users, MapPin, Calendar, Layers, User,
  Flag, GitPullRequest, Sparkles, PhoneCall, ThumbsUp, Clock, BadgeCheck,
  TrendingUp, Trophy, PhoneOff, Hourglass, ThumbsDown, Ban, XCircle, Archive,
  Pencil, Settings2, Grid3x3, List, UserPlus, Activity,
  Percent, Inbox,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const PAGE_SIZE_OPTIONS = [10, 25, 50];

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');
const isAssigned = (l) => !!l.assignedAgent && norm(l.assignedAgent) !== 'unassigned';

/* Main journey: NEW → ... → CUSTOMER */
const MAIN_STAGES = [
  { key: 'new',        label: 'New',        tone: 'purple',  icon: Sparkles,   desc: 'Fresh lead, not yet touched' },
  { key: 'contacted',  label: 'Contacted',  tone: 'sky',     icon: PhoneCall,  desc: 'First contact has been made' },
  { key: 'interested', label: 'Interested', tone: 'indigo',  icon: ThumbsUp,   desc: 'Lead has shown interest' },
  { key: 'followup',   label: 'Follow-Up',  tone: 'amber',   icon: Clock,      desc: 'Awaiting next follow-up' },
  { key: 'qualified',  label: 'Qualified',  tone: 'teal',    icon: BadgeCheck, desc: 'Meets budget & requirement criteria' },
  { key: 'conversion', label: 'Conversion', tone: 'emerald', icon: TrendingUp, desc: 'Deal is being closed' },
  { key: 'customer',   label: 'Customer',   tone: 'green',   icon: Trophy,     desc: 'Successfully converted' },
];

/* Alternative outcomes */
const ALT_STAGES = [
  { key: 'noanswer',      label: 'No Answer',      tone: 'slate', icon: PhoneOff,   desc: 'Unreachable after attempts' },
  { key: 'busy',          label: 'Busy',           tone: 'amber', icon: Hourglass,  desc: 'Asked to call back later' },
  { key: 'notinterested', label: 'Not Interested', tone: 'rose',  icon: ThumbsDown, desc: 'Declined the offer' },
  { key: 'invalid',       label: 'Invalid',        tone: 'slate', icon: Ban,        desc: 'Wrong number or bad data' },
  { key: 'lost',          label: 'Lost',           tone: 'rose',  icon: XCircle,    desc: 'Went with a competitor / dropped' },
  { key: 'closed',        label: 'Closed',         tone: 'slate', icon: Archive,    desc: 'Closed with no further action' },
];

const ALL_STAGES = [...MAIN_STAGES, ...ALT_STAGES];
const STAGE_BY_KEY = Object.fromEntries(ALL_STAGES.map((s) => [s.key, s]));
const MAIN_KEYS = MAIN_STAGES.map((s) => s.key);
const ALT_KEYS = ALT_STAGES.map((s) => s.key);
const CONVERTED_KEYS = ['conversion', 'customer'];

const PRIORITIES = [
  { value: 'High',   label: 'High Priority',   dot: 'bg-rose-500',    chip: 'bg-rose-50 text-rose-600 border-rose-200' },
  { value: 'Medium', label: 'Medium Priority', dot: 'bg-amber-500',   chip: 'bg-amber-50 text-amber-600 border-amber-200' },
  { value: 'Low',    label: 'Low Priority',    dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
];
const priorityMeta = (p) => PRIORITIES.find((x) => norm(x.value) === norm(p)) || PRIORITIES[1];

const SOURCE_ICONS = {
  'Website': Globe, 'Landing Page': Globe, 'Google Ads': Target, 'Meta Ads': Megaphone,
  'Facebook': Megaphone, 'Instagram': Megaphone, 'YouTube': Megaphone, 'WhatsApp': MessageSquare,
  'LinkedIn': Briefcase, 'Referral': Users, 'Offline Campaign': MapPin, 'Event': Calendar,
  'Promotional Campaign': Megaphone, 'Manual Entry': User, 'Excel/CSV Import': Layers,
};
const channelOf = (lead) => {
  const src = lead.leadSource || 'Manual Entry';
  return { icon: SOURCE_ICONS[src] || Globe, label: src };
};

const TONES = {
  purple:  { chip: 'bg-violet-100 text-brand-purple ring-violet-200',  bar: 'from-brand-purple to-brand-magenta', soft: 'bg-violet-50 text-brand-purple border-violet-200' },
  sky:     { chip: 'bg-sky-100 text-sky-700 ring-sky-200',             bar: 'from-sky-500 to-sky-400',            soft: 'bg-sky-50 text-sky-600 border-sky-200' },
  indigo:  { chip: 'bg-indigo-100 text-indigo-700 ring-indigo-200',    bar: 'from-indigo-500 to-violet-400',      soft: 'bg-indigo-50 text-indigo-600 border-indigo-200' },
  amber:   { chip: 'bg-amber-100 text-amber-700 ring-amber-200',       bar: 'from-amber-500 to-orange-400',       soft: 'bg-amber-50 text-amber-600 border-amber-200' },
  teal:    { chip: 'bg-teal-100 text-teal-700 ring-teal-200',          bar: 'from-teal-500 to-emerald-400',       soft: 'bg-teal-50 text-teal-600 border-teal-200' },
  emerald: { chip: 'bg-emerald-100 text-emerald-700 ring-emerald-200', bar: 'from-emerald-500 to-emerald-400',    soft: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
  green:   { chip: 'bg-green-100 text-green-700 ring-green-200',       bar: 'from-green-600 to-emerald-400',      soft: 'bg-green-50 text-green-700 border-green-200' },
  rose:    { chip: 'bg-rose-100 text-brand-magenta ring-rose-200',     bar: 'from-brand-magenta to-brand-purple', soft: 'bg-rose-50 text-rose-600 border-rose-200' },
  slate:   { chip: 'bg-slate-100 text-slate-600 ring-slate-200',       bar: 'from-slate-400 to-slate-300',        soft: 'bg-slate-50 text-slate-600 border-slate-200' },
};

const LIST_GRID =
  'grid items-center gap-4 grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,1.2fr)_150px_150px]';

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadSource = (l) => l.leadSource || 'Unknown';
const leadCampaign = (l) => l.campaign || '';
const leadDate = (l) => l.createdAt ?? l.capturedAt ?? l.date ?? null;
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
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

const resolveStage = (l) => {
  const raw = norm(l.pipelineStage ?? l.stage ?? l.status);
  return STAGE_BY_KEY[raw] ? raw : 'new';
};

const seedLeads = (websiteId) =>
  (LEADS || [])
    .filter((l) => l.websiteId === websiteId)
    .map((l) => ({ ...l, pipelineStage: resolveStage(l), priority: l.priority || 'Medium' }));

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

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LMPipeline() {
  const { activeWebsiteId, activeWebsite } = useAuth();

  const agents = useMemo(
    () => (AGENTS || []).filter((a) => a.websiteId === activeWebsiteId),
    [activeWebsiteId]
  );

  const [leads, setLeads] = useState(() => seedLeads(activeWebsiteId));
  const [stageConfig, setStageConfig] = useState(() =>
    Object.fromEntries(ALL_STAGES.map((s) => [s.key, { label: s.label, enabled: true }]))
  );
  const [activeTab, setActiveTab] = useState('all'); // 'all' | stage key | 'outcomes'
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [agentFilter, setAgentFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [viewMode, setViewMode] = useState('list');
  const [viewingId, setViewingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [showStageManager, setShowStageManager] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    setLeads(seedLeads(activeWebsiteId));
    setViewingId(null);
    setEditingId(null);
    setPage(1);
  }, [activeWebsiteId]);
  useEffect(() => { setPage(1); }, [activeTab, search, priorityFilter, sourceFilter, agentFilter, sortBy, pageSize]);
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const stageLabel = useCallback((key) => stageConfig[key]?.label || STAGE_BY_KEY[key]?.label || key, [stageConfig]);
  const enabledMain = useMemo(() => MAIN_STAGES.filter((s) => stageConfig[s.key].enabled), [stageConfig]);
  const enabledAlt = useMemo(() => ALT_STAGES.filter((s) => stageConfig[s.key].enabled), [stageConfig]);
  const enabledAll = useMemo(() => [...enabledMain, ...enabledAlt], [enabledMain, enabledAlt]);
  const enabledKeys = useMemo(() => new Set(enabledAll.map((s) => s.key)), [enabledAll]);

  const sources = useMemo(() => Array.from(new Set(leads.map(leadSource))).sort(), [leads]);

  /* Funnel & conversion tracking (all leads, unfiltered) */
  const funnel = useMemo(() => {
    const counts = Object.fromEntries(ALL_STAGES.map((s) => [s.key, 0]));
    leads.forEach((l) => { counts[l.pipelineStage] = (counts[l.pipelineStage] || 0) + 1; });
    const reached = MAIN_KEYS.map((_, i) => MAIN_KEYS.slice(i).reduce((sum, k) => sum + counts[k], 0));
    const total = leads.length;
    const converted = CONVERTED_KEYS.reduce((s, k) => s + counts[k], 0);
    const outcomes = ALT_KEYS.reduce((s, k) => s + counts[k], 0);
    return {
      counts, reached, total, converted, outcomes,
      active: total - outcomes - counts.customer,
      customers: counts.customer,
      winRate: pct(counts.customer, total),
      conversionRate: pct(converted, total),
      lostRate: pct(counts.lost + counts.notinterested, total),
    };
  }, [leads]);

  /* Tab counts */
  const tabs = useMemo(() => ([
    { key: 'all', label: 'All Leads', icon: Layers, count: leads.length },
    ...enabledMain.map((s) => ({ key: s.key, label: stageLabel(s.key), icon: s.icon, count: funnel.counts[s.key] })),
    ...(enabledAlt.length ? [{ key: 'outcomes', label: 'Other Outcomes', icon: Archive, count: enabledAlt.reduce((n, s) => n + funnel.counts[s.key], 0) }] : []),
  ]), [leads.length, enabledMain, enabledAlt, funnel, stageLabel]);

  const currentTabLabel = tabs.find((t) => t.key === activeTab)?.label || 'All Leads';

  /* Filtering */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = leads.filter((l) => {
      if (!enabledKeys.has(l.pipelineStage)) return false;
      if (activeTab === 'outcomes') { if (!ALT_KEYS.includes(l.pipelineStage)) return false; }
      else if (activeTab !== 'all' && l.pipelineStage !== activeTab) return false;
      if (priorityFilter !== 'all' && l.priority !== priorityFilter) return false;
      if (sourceFilter !== 'all' && leadSource(l) !== sourceFilter) return false;
      if (agentFilter === 'unassigned' && isAssigned(l)) return false;
      if (agentFilter !== 'all' && agentFilter !== 'unassigned' && l.assignedAgent !== agentFilter) return false;
      if (!q) return true;
      return (
        String(l.name ?? '').toLowerCase().includes(q) ||
        String(leadPhone(l)).toLowerCase().includes(q) ||
        String(leadEmail(l)).toLowerCase().includes(q) ||
        String(leadCampaign(l)).toLowerCase().includes(q)
      );
    });

    const sorted = [...rows];
    if (sortBy === 'name') sorted.sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
    else if (sortBy === 'source') sorted.sort((a, b) => leadSource(a).localeCompare(leadSource(b)));
    else if (sortBy === 'stage') sorted.sort((a, b) => ALL_STAGES.findIndex((s) => s.key === a.pipelineStage) - ALL_STAGES.findIndex((s) => s.key === b.pipelineStage));
    else {
      const hasDates = sorted.some((l) => !Number.isNaN(toTime(leadDate(l))));
      if (hasDates) sorted.sort((a, b) => (toTime(leadDate(b)) || 0) - (toTime(leadDate(a)) || 0));
      else sorted.reverse();
    }
    return sorted;
  }, [leads, enabledKeys, activeTab, search, priorityFilter, sourceFilter, agentFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(safePage * pageSize, filtered.length);
  const pageRows = filtered.slice(startIdx, startIdx + pageSize);

  /* ========== ACTIONS ========== */
  const handleAgentChange = (lead, value) => {
    setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, assignedAgent: value || 'Unassigned' } : l)));
    showToast(value ? `${lead.name} assigned to ${value}` : `${lead.name} unassigned`);
  };

  const handleSaveLead = (lead, updates) => {
    const stageChanged = updates.pipelineStage !== lead.pipelineStage;
    setLeads((prev) => prev.map((l) => (
      l.id === lead.id
        ? { ...l, ...updates, ...(stageChanged ? { stageUpdatedAt: new Date().toISOString() } : {}) }
        : l
    )));
    setEditingId(null);
    showToast(`${updates.name} updated successfully`);
  };

  const handleSaveStages = (config) => {
    setStageConfig(config);
    if ((activeTab !== 'all' && activeTab !== 'outcomes') && !config[activeTab]?.enabled) setActiveTab('all');
    setShowStageManager(false);
    showToast('Stage workflow updated');
  };

  const clearFilters = () => { setSearch(''); setPriorityFilter('all'); setSourceFilter('all'); setAgentFilter('all'); };
  const filtersActive = search || priorityFilter !== 'all' || sourceFilter !== 'all' || agentFilter !== 'all';

  const viewingLead = viewingId ? leads.find((l) => l.id === viewingId) : null;
  const editingLead = editingId ? leads.find((l) => l.id === editingId) : null;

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Pipeline</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <GitPullRequest size={13} className="text-brand-magenta" />
              Visualize the complete lead journey
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowStageManager(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:text-brand-magenta"
            >
              <Settings2 size={14} /> Manage Stages
            </button>
            {activeWebsite?.name && (
              <div className="flex items-center gap-2 rounded-full border border-brand-magenta/25 bg-gradient-to-r from-brand-magenta/[0.12] to-brand-purple/[0.10] px-4 py-2 text-xs font-semibold text-brand-purple shadow-sm">
                <Building2 size={14} /> {activeWebsite.name}
              </div>
            )}
          </div>
        </div>

        {/* SNAPSHOT */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-5 w-1 rounded-full bg-gradient-to-b from-brand-magenta to-brand-purple" />
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Pipeline Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {funnel.active} lead{funnel.active === 1 ? '' : 's'} actively moving through the pipeline
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Layers}   label="Total Leads"     value={funnel.total}          color="purple" />
            <StatCard icon={Activity} label="In Pipeline"     value={funnel.active}         color="amber" />
            <StatCard icon={Trophy}   label="Customers"       value={funnel.customers}      color="emerald" />
            <StatCard icon={Percent}  label="Conversion Rate" value={funnel.conversionRate} suffix="%" color="emerald" />
            <StatCard icon={XCircle}  label="Lost / Declined" value={funnel.counts.lost + funnel.counts.notinterested} color="rose" />
          </div>
        </div>

        {/* STAGE TABS */}
        <div className="card !p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveTab(t.key)}
                  className={`group inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-gradient-to-r from-brand-magenta to-brand-purple text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] scale-[1.02]'
                      : 'text-brand-ink/60 hover:bg-brand-lilac/50 hover:text-brand-magenta'
                  }`}
                >
                  <Icon size={13} />
                  {t.label}
                  <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${active ? 'bg-white/25 text-white' : 'bg-brand-lilac/60 text-brand-ink/60'}`}>
                    {t.count}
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
          title={activeTab === 'all' ? 'Pipeline Leads' : currentTabLabel}
          subtitle={`${filtered.length} lead${filtered.length === 1 ? '' : 's'} in view`}
          icon={GitPullRequest}
        >
          {/* Toolbar */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, email or campaign"
                className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
              />
            </div>

            <SelectBox icon={Flag} value={priorityFilter} onChange={setPriorityFilter} label="Priority">
              <option value="all">All priorities</option>
              {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </SelectBox>

            <SelectBox icon={Filter} value={sourceFilter} onChange={setSourceFilter} label="Source">
              <option value="all">All sources</option>
              {sources.map((s) => <option key={s} value={s}>{s}</option>)}
            </SelectBox>

            <SelectBox icon={UserPlus} value={agentFilter} onChange={setAgentFilter} label="Agent">
              <option value="all">All agents</option>
              <option value="unassigned">Unassigned</option>
              {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
            </SelectBox>

            <SelectBox value={sortBy} onChange={setSortBy} label="Sort">
              <option value="newest">Newest first</option>
              <option value="name">Name A–Z</option>
              <option value="source">Source</option>
              <option value="stage">Stage order</option>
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

          {/* Content */}
          {filtered.length === 0 ? (
            <EmptyState message={filtersActive ? 'No leads match your filters' : `No leads in ${currentTabLabel.toLowerCase()} yet`} />
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {pageRows.map((l) => (
                <LeadCard
                  key={l.id}
                  lead={l}
                  stageLabel={stageLabel}
                  onView={() => setViewingId(l.id)}
                  onEdit={() => setEditingId(l.id)}
                />
              ))}
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-brand-lilac/70 bg-white">
              <div className={`${LIST_GRID} border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50`}>
                <span>Lead</span>
                <span>Contact</span>
                <span>Source</span>
                <span>Stage</span>
                <span className="text-right">Actions</span>
              </div>

              {pageRows.map((l) => (
                <LeadRow
                  key={l.id}
                  lead={l}
                  stageLabel={stageLabel}
                  onView={() => setViewingId(l.id)}
                  onEdit={() => setEditingId(l.id)}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {filtered.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-lilac bg-white px-4 py-3 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.15)]">
              <p className="text-xs text-brand-ink/60">
                Showing <span className="font-bold text-brand-ink">{startIdx + 1}–{endIdx}</span> of{' '}
                <span className="font-bold text-brand-magenta">{filtered.length}</span> leads
              </p>

              {totalPages > 1 && (
                <nav aria-label="Pagination" className="flex items-center gap-1">
                  <PageBtn label="First page" disabled={safePage === 1} onClick={() => setPage(1)}><ChevronsLeft size={14} /></PageBtn>
                  <PageBtn label="Previous page" disabled={safePage === 1} onClick={() => setPage(Math.max(1, safePage - 1))}><ChevronLeft size={14} /></PageBtn>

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

                  <PageBtn label="Next page" disabled={safePage === totalPages} onClick={() => setPage(Math.min(totalPages, safePage + 1))}><ChevronRight size={14} /></PageBtn>
                  <PageBtn label="Last page" disabled={safePage === totalPages} onClick={() => setPage(totalPages)}><ChevronsRight size={14} /></PageBtn>
                </nav>
              )}
            </div>
          )}
        </Panel>

        {/* MODALS & DRAWERS */}
        {viewingLead && (
          <LeadDetailDrawer
            lead={viewingLead}
            agents={agents}
            mainStages={enabledMain}
            stageLabel={stageLabel}
            onClose={() => setViewingId(null)}
            onAgentChange={(v) => handleAgentChange(viewingLead, v)}
          />
        )}

        {editingLead && (
          <EditLeadModal
            lead={editingLead}
            agents={agents}
            sources={sources}
            mainStages={enabledMain}
            altStages={enabledAlt}
            stageLabel={stageLabel}
            onClose={() => setEditingId(null)}
            onSave={(updates) => handleSaveLead(editingLead, updates)}
          />
        )}

        {showStageManager && (
          <StageManagerModal
            config={stageConfig}
            counts={funnel.counts}
            onClose={() => setShowStageManager(false)}
            onSave={handleSaveStages}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   STAGE BADGE + ACTION BUTTONS (shared by row + card)
   ═══════════════════════════════════════════════════════════════ */
function StageBadge({ lead, stageLabel }) {
  const stage = STAGE_BY_KEY[lead.pipelineStage] || STAGE_BY_KEY.new;
  return (
    <span title={stageLabel(stage.key)} className={`inline-flex h-8 w-32 shrink-0 items-center justify-center gap-1.5 rounded-full px-2 text-[11px] font-bold ring-1 ${TONES[stage.tone].chip}`}>
      <stage.icon size={11} className="shrink-0" /> <span className="truncate">{stageLabel(stage.key)}</span>
    </span>
  );
}

function ActionButtons({ onView, onEdit }) {
  return (
    <div className="flex items-center justify-end gap-1.5">
      <button type="button" onClick={onView} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-lilac bg-white px-3 text-[11px] font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta" title="View details">
        <Eye size={12} /> View
      </button>
      <button type="button" onClick={onEdit} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-magenta to-brand-purple px-3 text-[11px] font-semibold text-white shadow-card transition-all hover:brightness-110" title="Edit lead">
        <Pencil size={12} /> Edit
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD CARD (GRID)
   ═══════════════════════════════════════════════════════════════ */
function LeadCard({ lead: l, stageLabel, onView, onEdit }) {
  const ch = channelOf(l);
  const ChIcon = ch.icon;
  const prio = priorityMeta(l.priority);

  return (
    <div className="group relative flex flex-col rounded-2xl border-2 border-brand-lilac/80 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:border-brand-magenta/50 hover:shadow-[0_20px_45px_-15px_rgba(227,28,121,0.25)]">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 rounded-t-2xl bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />

      <div className="relative flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-md transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3">
            {initials(l.name)}
          </div>
          <div className="min-w-0 flex-1">
            <button type="button" onClick={onView} className="block w-full truncate text-left font-display text-base font-semibold text-brand-ink hover:text-brand-magenta">
              {l.name || 'Unnamed lead'}
            </button>
            <span className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${prio.chip}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${prio.dot}`} /> {l.priority}
            </span>
          </div>
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-brand-lilac/60 bg-gradient-to-br from-brand-mist/80 to-brand-mist/40 p-3 text-xs">
          <InfoLine icon={Phone}     label="Phone"    value={leadPhone(l) || '—'} />
          <InfoLine icon={Mail}      label="Email"    value={leadEmail(l) || '—'} />
          <InfoLine icon={ChIcon}    label="Source"   value={leadSource(l)} />
          <InfoLine icon={UserPlus}  label="Agent"    value={isAssigned(l) ? l.assignedAgent : 'Unassigned'} />
        </div>

        <div className="mt-3 rounded-xl border border-brand-lilac/60 bg-brand-mist/40 px-3 py-2">
          <p className="font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">Captured</p>
          <p className="truncate font-display text-sm font-bold text-brand-ink">{formatDate(leadDate(l))}</p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <StageBadge lead={l} stageLabel={stageLabel} />
          <ActionButtons onView={onView} onEdit={onEdit} />
        </div>
      </div>
    </div>
  );
}

function InfoLine({ icon: Icon, label, value }) {
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
      <Icon size={11} className="shrink-0 text-brand-ink/50" />
      <span className="truncate text-brand-ink/50">{label}</span>
      <span className="truncate text-right font-semibold text-brand-ink" title={String(value)}>{value}</span>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD ROW (LIST)
   ═══════════════════════════════════════════════════════════════ */
function LeadRow({ lead: l, stageLabel, onView, onEdit }) {
  const ch = channelOf(l);
  const ChIcon = ch.icon;

  return (
    <div className={`${LIST_GRID} border-b border-brand-lilac/50 px-4 py-3 text-xs transition-colors last:border-b-0 hover:bg-brand-mist/50`}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-[11px] font-bold text-white shadow-sm">
          {initials(l.name)}
        </span>
        <div className="min-w-0">
          <button type="button" onClick={onView} className="block max-w-full truncate text-left text-sm font-semibold text-brand-ink hover:text-brand-magenta">
            {l.name || 'Unnamed lead'}
          </button>
          <p className="truncate text-[11px] text-brand-ink/50">{isAssigned(l) ? l.assignedAgent : 'Unassigned'}</p>
        </div>
      </div>

      <div className="min-w-0">
        <p className="truncate font-medium text-brand-ink/80">{leadPhone(l) || '—'}</p>
        {leadEmail(l) && <p className="truncate text-[11px] text-brand-ink/50">{leadEmail(l)}</p>}
      </div>

      <div className="flex min-w-0 items-center gap-1.5 text-brand-ink/70">
        <ChIcon size={12} className="shrink-0 text-brand-magenta" />
        <span className="truncate font-medium">{leadSource(l)}</span>
      </div>

      <div>
        <StageBadge lead={l} stageLabel={stageLabel} />
      </div>

      <ActionButtons onView={onView} onEdit={onEdit} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EDIT LEAD MODAL — contact, lead details, stage and message
   ═══════════════════════════════════════════════════════════════ */
const INPUT_CLS = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';

function Field({ label, className = '', children }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">{label}</span>
      {children}
    </label>
  );
}

function EditLeadModal({ lead, agents, sources, mainStages, altStages, stageLabel, onClose, onSave }) {
  useLockBodyScroll();
  const [form, setForm] = useState({
    name: lead.name || '',
    phone: String(leadPhone(lead)),
    email: leadEmail(lead),
    city: lead.city || '',
    leadSource: lead.leadSource || 'Manual Entry',
    campaign: lead.campaign || '',
    project: lead.project || '',
    priority: priorityMeta(lead.priority).value,
    assignedAgent: isAssigned(lead) ? lead.assignedAgent : '',
    pipelineStage: lead.pipelineStage,
    notes: lead.notes || lead.message || '',
  });
  const [error, setError] = useState('');

  const set = (key) => (e) => { setError(''); setForm((f) => ({ ...f, [key]: e.target.value })); };

  const sourceOptions = Array.from(new Set([...Object.keys(SOURCE_ICONS), ...sources, form.leadSource])).sort();

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const validate = () => {
    if (!form.name.trim()) return 'Name is required';
    if (!form.phone.trim() && !form.email.trim()) return 'Add a phone number or an email';
    if (form.phone.trim() && form.phone.replace(/\D/g, '').length < 7) return 'Enter a valid phone number';
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) return 'Enter a valid email address';
    return '';
  };

  const submit = (e) => {
    e.preventDefault();
    const err = validate();
    if (err) return setError(err);
    onSave({
      ...form,
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      city: form.city.trim(),
      campaign: form.campaign.trim(),
      project: form.project.trim(),
      assignedAgent: form.assignedAgent || 'Unassigned',
      notes: form.notes.trim(),
    });
  };

  const renderGroup = (title, stages) => stages.length > 0 && (
    <div>
      <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">{title}</p>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {stages.map((s) => (
          <StageChip key={s.key} stage={s} label={stageLabel(s.key)} active={s.key === form.pipelineStage} onClick={() => setForm((f) => ({ ...f, pipelineStage: s.key }))} />
        ))}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit lead">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form noValidate onSubmit={submit} className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-brand-lilac bg-white shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between gap-3 border-b border-brand-lilac/70 px-5 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-bold text-brand-ink">Edit Lead</h2>
            <p className="truncate text-[11px] text-brand-ink/50">{lead.name}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-6 overflow-y-auto overscroll-contain p-5">
          <div className="space-y-3">
            <DrawerHeading icon={User} title="Contact Details" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Name *"><input value={form.name} onChange={set('name')} placeholder="Full name" className={INPUT_CLS} autoFocus /></Field>
              <Field label="Phone"><input value={form.phone} onChange={set('phone')} placeholder="+91 98765 43210" inputMode="tel" className={INPUT_CLS} /></Field>
              <Field label="Email"><input type="email" value={form.email} onChange={set('email')} placeholder="name@email.com" className={INPUT_CLS} /></Field>
              <Field label="City"><input value={form.city} onChange={set('city')} placeholder="City" className={INPUT_CLS} /></Field>
            </div>
          </div>

          <div className="space-y-3">
            <DrawerHeading icon={Briefcase} title="Lead Details" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Source">
                <select value={form.leadSource} onChange={set('leadSource')} className={INPUT_CLS}>
                  {sourceOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Campaign"><input value={form.campaign} onChange={set('campaign')} placeholder="Campaign name" className={INPUT_CLS} /></Field>
              <Field label="Project"><input value={form.project} onChange={set('project')} placeholder="Project name" className={INPUT_CLS} /></Field>
              <Field label="Priority">
                <select value={form.priority} onChange={set('priority')} className={INPUT_CLS}>
                  {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </Field>
              <Field label="Assigned agent" className="sm:col-span-2">
                <select value={form.assignedAgent} onChange={set('assignedAgent')} className={INPUT_CLS}>
                  <option value="">Unassigned</option>
                  {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
                </select>
              </Field>
            </div>
          </div>

          <div className="space-y-3">
            <DrawerHeading icon={GitPullRequest} title="Stage" />
            {renderGroup('Main journey', mainStages)}
            {renderGroup('Alternative outcomes', altStages)}
          </div>

          <div className="space-y-3">
            <DrawerHeading icon={MessageSquare} title="Message" />
            <textarea value={form.notes} onChange={set('notes')} rows={4} aria-label="Message" placeholder="Write a message or note about this lead…" className={`${INPUT_CLS} resize-none`} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-brand-lilac/70 bg-brand-mist/40 px-5 py-3">
          {error && (
            <p role="alert" className="mr-auto flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle size={13} /> {error}
            </p>
          )}
          <button type="button" onClick={onClose} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">
            Cancel
          </button>
          <button type="submit" className="rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)]">
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   STAGE MANAGER MODAL
   ═══════════════════════════════════════════════════════════════ */
function StageManagerModal({ config, counts, onClose, onSave }) {
  useLockBodyScroll();
  const [draft, setDraft] = useState(() => JSON.parse(JSON.stringify(config)));
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const setLabel = (key, label) => setDraft((d) => ({ ...d, [key]: { ...d[key], label } }));
  const toggle = (key) => {
    if (draft[key].enabled && counts[key] > 0) {
      setError(`Move the ${counts[key]} lead${counts[key] > 1 ? 's' : ''} out of "${draft[key].label}" before hiding it.`);
      return;
    }
    if (key === 'new' && draft[key].enabled) {
      setError('The "New" stage is the pipeline entry point and cannot be hidden.');
      return;
    }
    setError('');
    setDraft((d) => ({ ...d, [key]: { ...d[key], enabled: !d[key].enabled } }));
  };

  const submit = (e) => {
    e.preventDefault();
    if (ALL_STAGES.some((s) => !draft[s.key].label.trim())) return setError('Stage names cannot be empty.');
    onSave(Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, { ...v, label: v.label.trim() }])));
  };

  const reset = () => {
    setError('');
    setDraft(Object.fromEntries(ALL_STAGES.map((s) => [s.key, { label: s.label, enabled: true }])));
  };

  const renderGroup = (title, stages) => (
    <div>
      <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand-magenta">{title}</p>
      <div className="space-y-2">
        {stages.map((s) => {
          const Icon = s.icon;
          const on = draft[s.key].enabled;
          return (
            <div key={s.key} className={`flex items-center gap-3 rounded-xl border bg-white px-3 py-2 transition-opacity ${on ? 'border-brand-lilac' : 'border-brand-lilac/60 opacity-60'}`}>
              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${TONES[s.tone].soft}`}><Icon size={14} /></span>
              <input
                value={draft[s.key].label}
                onChange={(e) => setLabel(s.key, e.target.value)}
                aria-label={`${s.label} stage name`}
                className="min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-brand-ink hover:border-brand-lilac focus:border-brand-magenta/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
              />
              <span className="shrink-0 font-mono text-[10px] text-brand-ink/50">{counts[s.key]} lead{counts[s.key] === 1 ? '' : 's'}</span>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                aria-label={`${on ? 'Hide' : 'Show'} ${s.label}`}
                onClick={() => toggle(s.key)}
                className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${on ? 'bg-gradient-to-r from-brand-magenta to-brand-purple' : 'bg-slate-300'}`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Manage stages">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={submit}
        className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <Settings2 size={15} />
            </span>
            <div>
              <h2 className="font-display text-[15px] font-bold text-brand-ink">Stage Management</h2>
              <p className="text-[11px] text-brand-ink/50">Rename stages or hide the ones your project doesn't use</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-6 overflow-y-auto overscroll-contain p-6">
          {renderGroup('Main Journey', MAIN_STAGES)}
          {renderGroup('Alternative Outcomes', ALT_STAGES)}
          {error && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle size={13} /> {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-brand-lilac/70 bg-brand-mist/40 px-5 py-3">
          <button type="button" onClick={reset} className="text-xs font-semibold text-brand-ink/60 hover:text-brand-magenta">
            Reset to default
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">
              Cancel
            </button>
            <button type="submit" className="rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] hover:-translate-y-0.5">
              Save Workflow
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD DETAIL DRAWER
   ═══════════════════════════════════════════════════════════════ */
function LeadDetailDrawer({ lead: l, agents, mainStages, stageLabel, onClose, onAgentChange }) {
  const stage = STAGE_BY_KEY[l.pipelineStage] || STAGE_BY_KEY.new;
  const prio = priorityMeta(l.priority);
  const ch = channelOf(l);
  const mainIdx = MAIN_KEYS.indexOf(l.pipelineStage);

  useLockBodyScroll();
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Lead details" className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/40 backdrop-blur-sm">
      <div className="h-full w-full max-w-lg animate-slide-in-right overflow-y-auto overflow-x-hidden overscroll-contain bg-white shadow-panel">
        <div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-brand-lilac bg-gradient-to-r from-brand-mist to-white px-5 py-4 shadow-sm">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-sm font-bold text-white shadow-sm">
              {initials(l.name)}
            </span>
            <div className="min-w-0">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">{l.id}</p>
              <h3 className="truncate font-display text-base font-bold text-brand-ink">{l.name}</h3>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-brand-ink/50 hover:bg-brand-lilac" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${TONES[stage.tone].chip}`}>
              <stage.icon size={12} /> {stageLabel(stage.key)}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${prio.chip}`}>
              <Flag size={12} /> {prio.label}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-lilac/60 px-3 py-1.5 text-xs font-bold text-brand-purple">
              <ch.icon size={12} /> {leadSource(l)}
            </span>
          </div>

          {/* Journey tracker (wraps, no sideways scroll) */}
          <div className="card !p-5">
            <DrawerHeading icon={GitPullRequest} title="Journey Progress" />
            <ol className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4">
              {mainStages.map((s) => {
                const idx = MAIN_KEYS.indexOf(s.key);
                const done = mainIdx >= 0 && idx < mainIdx;
                const current = s.key === l.pipelineStage;
                return (
                  <li key={s.key}>
                    <div className="flex w-full flex-col items-center gap-1">
                      <span className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all ${
                        current ? 'border-brand-magenta bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-md'
                        : done ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta'
                        : 'border-brand-lilac bg-white text-brand-ink/40'
                      }`}>
                        {done ? <CheckCircle2 size={15} /> : <s.icon size={14} />}
                      </span>
                      <span className={`w-full truncate text-center text-[10px] font-semibold ${current ? 'text-brand-magenta' : 'text-brand-ink/50'}`}>
                        {stageLabel(s.key)}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
            {mainIdx < 0 && (
              <p className="mt-3 rounded-xl border border-brand-lilac/60 bg-brand-mist/40 px-3 py-2 text-[11px] text-brand-ink/60">
                This lead is in an alternative outcome. Use Edit to move it back into the main journey.
              </p>
            )}
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-brand-mist/60 to-white p-5">
            <span className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-brand-magenta/10 blur-3xl" />
            <div className="relative flex items-start gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-magenta to-brand-purple text-xl font-bold text-white shadow-md">
                {initials(l.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold text-brand-ink">{l.name}</p>
                <p className="font-mono text-[11px] text-brand-ink/50">{l.id}</p>
                <div className="mt-2 space-y-1.5 text-xs text-brand-ink/70">
                  {leadPhone(l) && <span className="flex items-center gap-1.5"><Phone size={11} className="shrink-0 text-brand-magenta" /> {leadPhone(l)}</span>}
                  {leadEmail(l) && <span className="flex items-center gap-1.5 break-all"><Mail size={11} className="shrink-0 text-brand-magenta" /> {leadEmail(l)}</span>}
                  {l.city && <span className="flex items-center gap-1.5"><MapPin size={11} className="shrink-0 text-brand-magenta" /> {l.city}</span>}
                </div>
              </div>
            </div>
          </div>

          <div className="card !p-5 space-y-3">
            <DrawerHeading icon={Briefcase} title="Lead Information" />
            <div className="grid grid-cols-1 gap-3">
              <InfoRow icon={Globe}     label="Source"   value={leadSource(l)} />
              <InfoRow icon={Megaphone} label="Campaign" value={leadCampaign(l) || '—'} />
              <InfoRow icon={Briefcase} label="Project"  value={l.project || '—'} />
              <InfoRow icon={Calendar}  label="Captured" value={formatDate(leadDate(l))} />
              <InfoRow icon={Flag}      label="Priority" value={prio.label} />
              <InfoRow icon={Activity}  label="Stage"    value={stageLabel(stage.key)} />
            </div>
          </div>

          <div className="card !p-5">
            <DrawerHeading icon={UserPlus} title="Assignment" />
            <div className="mt-3">
              <label className="block">
                <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">Assigned agent</span>
                <select
                  value={isAssigned(l) ? l.assignedAgent : ''}
                  onChange={(e) => onAgentChange(e.target.value)}
                  className="w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                >
                  <option value="">Unassigned</option>
                  {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
                </select>
              </label>
            </div>
          </div>

          {(l.notes || l.message) && (
            <div className="card !p-5">
              <DrawerHeading icon={MessageSquare} title="Message" />
              <p className="mt-3 whitespace-pre-line rounded-xl border border-brand-lilac/60 bg-brand-mist/40 p-3 text-sm text-brand-ink/80">{l.notes ?? l.message}</p>
            </div>
          )}

          <button type="button" onClick={onClose} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white py-2.5 text-xs font-semibold text-brand-ink hover:bg-brand-lilac/40">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function DrawerHeading({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
        <Icon size={12} />
      </span>
      <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">{title}</h4>
    </div>
  );
}

function StageChip({ stage, label, active, onClick }) {
  const Icon = stage.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={active}
      aria-pressed={active}
      className={`inline-flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-2 text-[11px] font-bold transition-all ${
        active ? `${TONES[stage.tone].soft} cursor-default ring-2 ring-brand-magenta/30` : 'border-brand-lilac bg-white text-brand-ink/70 hover:border-brand-magenta/40 hover:text-brand-magenta'
      }`}
    >
      <Icon size={11} /> {label}
    </button>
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
        <span className="min-w-0 break-words text-right font-semibold text-brand-ink" title={String(value)}>{value}</span>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAF COMPONENTS
   ═══════════════════════════════════════════════════════════════ */
const STAT_THEMES = {
  purple:  { border: 'border-violet-200 hover:border-violet-400',   bg: 'bg-violet-50',  fg: 'text-brand-purple',  glow: 'hover:shadow-[0_16px_36px_-14px_rgba(139,47,214,0.55)]', bar: 'from-brand-purple to-brand-magenta' },
  emerald: { border: 'border-emerald-200 hover:border-emerald-400', bg: 'bg-emerald-50', fg: 'text-emerald-600',   glow: 'hover:shadow-[0_16px_36px_-14px_rgba(16,185,129,0.5)]',  bar: 'from-emerald-500 to-emerald-400' },
  amber:   { border: 'border-amber-200 hover:border-amber-400',     bg: 'bg-amber-50',   fg: 'text-amber-600',     glow: 'hover:shadow-[0_16px_36px_-14px_rgba(245,158,11,0.5)]',  bar: 'from-amber-500 to-orange-400' },
  rose:    { border: 'border-rose-200 hover:border-rose-400',       bg: 'bg-rose-50',    fg: 'text-brand-magenta', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(227,28,121,0.55)]', bar: 'from-brand-magenta to-brand-purple' },
};

const StatCard = memo(function StatCard({ icon: Icon, label, value, suffix = '', color = 'purple' }) {
  const t = STAT_THEMES[color] || STAT_THEMES.purple;
  return (
    <div className={`group relative flex flex-col items-start gap-2 overflow-hidden rounded-2xl border-2 bg-gradient-to-br from-white via-white to-brand-mist/40 p-4 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.12)] transition-all duration-300 hover:-translate-y-1.5 animate-fade-slide-in ${t.border} ${t.glow}`}>
      <span className={`absolute inset-x-0 top-0 h-1.5 origin-left scale-x-0 bg-gradient-to-r ${t.bar} transition-transform duration-500 group-hover:scale-x-100`} />
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${t.border} ${t.bg} ${t.fg} shadow-sm transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6`}>
        <Icon size={16} />
      </span>
      <div>
        <p className="font-display text-2xl font-bold leading-tight tabular-nums text-brand-ink">
          {(value || 0).toLocaleString('en-IN')}{suffix}
        </p>
        <p className="text-xs font-semibold text-brand-ink/75">{label}</p>
      </div>
    </div>
  );
});

function PageBtn({ label, disabled, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 transition-all hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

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
        <Inbox size={22} />
      </span>
      <p className="font-display text-base font-semibold text-brand-ink">{message}</p>
      <p className="max-w-sm text-sm text-brand-ink/50">Leads routed from the inbox will appear here as they enter the pipeline.</p>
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