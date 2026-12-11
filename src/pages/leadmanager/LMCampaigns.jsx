// src/pages/leadmanager/LMCampaigns.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X, Filter,
  CheckCircle2, AlertCircle, Building2, Eye, Phone, PhoneCall, PhoneIncoming,
  Mail, Globe, Megaphone, Target, MessageSquare, Briefcase, Users, MapPin,
  Calendar, Layers, User, Flag, Clock, Zap, Trophy, Archive, Grid3x3, List,
  UserPlus, Activity, ThumbsUp, CalendarClock, Percent, Inbox, Pencil,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const PAGE_SIZE_OPTIONS = [10, 25, 50];

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const isAssigned = (l) => !!l.assignedAgent && norm(l.assignedAgent) !== 'unassigned';
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

/* Pipeline stages a campaign lead can sit in (shared vocabulary with LMPipeline) */
const KNOWN_STAGES = [
  'new', 'contacted', 'interested', 'followup', 'qualified', 'conversion', 'customer',
  'noanswer', 'busy', 'notinterested', 'invalid', 'lost', 'closed',
];
const INTERESTED_STAGES = ['interested', 'followup', 'qualified', 'conversion', 'customer'];
const CONVERTED_STAGES = ['conversion', 'customer'];
const CLOSED_STAGES = ['notinterested', 'invalid', 'lost', 'closed'];

/* Campaign lead statuses → tabs */
const CAMPAIGN_STATUSES = {
  active:    { label: 'Active',    tone: 'purple',  icon: Zap,     desc: 'Being worked by an agent' },
  pending:   { label: 'Pending',   tone: 'amber',   icon: Clock,   desc: 'Not yet called or not yet assigned' },
  converted: { label: 'Converted', tone: 'emerald', icon: Trophy,  desc: 'Became a customer' },
  closed:    { label: 'Closed',    tone: 'slate',   icon: Archive, desc: 'Lost, invalid or declined' },
};

const VIEWS = [
  { key: 'all',         label: 'All Campaign Leads',  icon: Megaphone, subtitle: 'Every lead generated from marketing campaigns' },
  { key: 'active',      label: 'Active Campaign Leads', icon: Zap,     subtitle: 'Campaign leads currently being worked' },
  { key: 'pending',     label: 'Pending Campaign Leads', icon: Clock,  subtitle: 'Campaign leads waiting for a call or an agent' },
  { key: 'conversions', label: 'Campaign Conversions', icon: Trophy,   subtitle: 'Campaign leads that converted into customers' },
];

/* Sources that count as campaign-generated even without a campaign tag */
const CAMPAIGN_SOURCES = [
  'Google Ads', 'Meta Ads', 'Facebook', 'Instagram', 'YouTube', 'Promotional Campaign',
  'Offline Campaign', 'Landing Page', 'Event', 'WhatsApp', 'LinkedIn', 'Referral',
].map(norm);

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

const PRIORITIES = [
  { value: 'High',   label: 'High Priority',   dot: 'bg-rose-500',    chip: 'bg-rose-50 text-rose-600 border-rose-200' },
  { value: 'Medium', label: 'Medium Priority', dot: 'bg-amber-500',   chip: 'bg-amber-50 text-amber-600 border-amber-200' },
  { value: 'Low',    label: 'Low Priority',    dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
];
const priorityMeta = (p) => PRIORITIES.find((x) => norm(x.value) === norm(p)) || PRIORITIES[1];

const TONES = {
  purple:  'bg-violet-100 text-brand-purple ring-violet-200',
  emerald: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  amber:   'bg-amber-100 text-amber-700 ring-amber-200',
  rose:    'bg-rose-100 text-brand-magenta ring-rose-200',
  slate:   'bg-slate-100 text-slate-600 ring-slate-200',
  sky:     'bg-sky-100 text-sky-700 ring-sky-200',
};

const METRIC_TONES = {
  purple:  'bg-violet-50 text-brand-purple border-violet-200',
  sky:     'bg-sky-50 text-sky-600 border-sky-200',
  indigo:  'bg-indigo-50 text-indigo-600 border-indigo-200',
  amber:   'bg-amber-50 text-amber-600 border-amber-200',
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  rose:    'bg-rose-50 text-rose-600 border-rose-200',
};

const LIST_GRID =
  'grid items-center gap-4 grid-cols-[20px_minmax(0,1.6fr)_minmax(0,1.6fr)_minmax(0,1.2fr)_110px_150px]';

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadSource = (l) => l.leadSource || 'Unknown';
const leadCampaign = (l) => l.campaign || 'Untagged Campaign';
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
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

const resolveStage = (l) => {
  const raw = norm(l.pipelineStage ?? l.stage ?? l.status);
  return KNOWN_STAGES.includes(raw) ? raw : 'new';
};

const isCampaignLead = (l) =>
  !!String(l.campaign ?? '').trim() || CAMPAIGN_SOURCES.includes(norm(l.leadSource));

/* Normalise a raw lead into campaign-tracking fields */
const enrich = (l) => {
  const calls = num(l.callsCompleted ?? l.callCount ?? l.callsMade ?? (Array.isArray(l.calls) ? l.calls.length : 0));
  const connectedRaw = num(
    l.connectedCalls ??
    (Array.isArray(l.calls) ? l.calls.filter((c) => c?.connected || norm(c?.status) === 'connected').length : 0)
  );
  return {
    ...l,
    pipelineStage: resolveStage(l),
    priority: l.priority || 'Medium',
    callsCompleted: calls,
    connectedCalls: Math.min(connectedRaw, calls),
    followUpCount: num(l.followUpCount ?? (Array.isArray(l.followUps) ? l.followUps.length : 0)),
    interestedFlag: l.interested === true,
  };
};

const seedLeads = (websiteId) =>
  (LEADS || []).filter((l) => l.websiteId === websiteId && isCampaignLead(l)).map(enrich);

const isInterested = (l) => l.interestedFlag || INTERESTED_STAGES.includes(l.pipelineStage);
const hasFollowUp = (l) => l.followUpCount > 0 || l.pipelineStage === 'followup';
const isConverted = (l) => CONVERTED_STAGES.includes(l.pipelineStage);

const campaignStatus = (l) => {
  if (isConverted(l)) return 'converted';
  if (CLOSED_STAGES.includes(l.pipelineStage)) return 'closed';
  if ((l.pipelineStage === 'new' && l.callsCompleted === 0) || !isAssigned(l)) return 'pending';
  return 'active';
};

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
export default function LMCampaigns({ view: initialView = 'all' }) {
  const { activeWebsiteId, activeWebsite } = useAuth();

  const agents = useMemo(
    () => (AGENTS || []).filter((a) => a.websiteId === activeWebsiteId),
    [activeWebsiteId]
  );

  const [leads, setLeads] = useState(() => seedLeads(activeWebsiteId));
  const [activeView, setActiveView] = useState(initialView);
  const [search, setSearch] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [agentFilter, setAgentFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkAgent, setBulkAgent] = useState('');
  const [viewingId, setViewingId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [viewMode, setViewMode] = useState('list');
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    setLeads(seedLeads(activeWebsiteId));
    setSelected(new Set());
    setViewingId(null);
    setEditingId(null);
    setCampaignFilter('all');
    setSearch('');
    setSourceFilter('all');
    setAgentFilter('all');
    setBulkAgent('');
    setPage(1);
  }, [activeWebsiteId]);

  useEffect(() => { setActiveView(initialView); }, [initialView]);
  useEffect(() => { setPage(1); setSelected(new Set()); }, [activeView, search, campaignFilter, sourceFilter, agentFilter, sortBy, pageSize]);
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const currentView = VIEWS.find((v) => v.key === activeView) || VIEWS[0];
  const ViewIcon = currentView.icon;

  const campaigns = useMemo(() => Array.from(new Set(leads.map(leadCampaign))).sort(), [leads]);
  const sources = useMemo(() => Array.from(new Set(leads.map(leadSource))).sort(), [leads]);

  /* Tab counts */
  const viewCounts = useMemo(() => ({
    all: leads.length,
    active: leads.filter((l) => campaignStatus(l) === 'active').length,
    pending: leads.filter((l) => campaignStatus(l) === 'pending').length,
    conversions: leads.filter((l) => campaignStatus(l) === 'converted').length,
  }), [leads]);

  /* Overall totals */
  const totals = useMemo(() => {
    const calls = leads.reduce((s, l) => s + l.callsCompleted, 0);
    const connected = leads.reduce((s, l) => s + l.connectedCalls, 0);
    const converted = leads.filter(isConverted).length;
    return {
      campaigns: campaigns.length,
      leads: leads.length,
      calls,
      connected,
      interested: leads.filter(isInterested).length,
      followUps: leads.filter(hasFollowUp).length,
      converted,
      connectRate: pct(connected, calls),
      conversionRate: pct(converted, leads.length),
    };
  }, [leads, campaigns]);

  /* Filtering */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = leads.filter((l) => {
      const st = campaignStatus(l);
      if (activeView === 'active' && st !== 'active') return false;
      if (activeView === 'pending' && st !== 'pending') return false;
      if (activeView === 'conversions' && st !== 'converted') return false;
      if (campaignFilter !== 'all' && leadCampaign(l) !== campaignFilter) return false;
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
    else if (sortBy === 'campaign') sorted.sort((a, b) => leadCampaign(a).localeCompare(leadCampaign(b)));
    else if (sortBy === 'calls') sorted.sort((a, b) => b.callsCompleted - a.callsCompleted);
    else {
      const hasDates = sorted.some((l) => !Number.isNaN(toTime(leadDate(l))));
      if (hasDates) sorted.sort((a, b) => (toTime(leadDate(b)) || 0) - (toTime(leadDate(a)) || 0));
      else sorted.reverse();
    }
    return sorted;
  }, [leads, activeView, search, campaignFilter, sourceFilter, agentFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(safePage * pageSize, filtered.length);
  const pageRows = filtered.slice(startIdx, startIdx + pageSize);
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((l) => selected.has(l.id));

  /* ========== ACTIONS ========== */
  const updateLead = useCallback((id, fn) => {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, ...(typeof fn === 'function' ? fn(l) : fn) } : l)));
  }, []);

  const handleAgentChange = (lead, value) => {
    updateLead(lead.id, { assignedAgent: value || 'Unassigned' });
    showToast(value ? `${lead.name} assigned to ${value}` : `${lead.name} unassigned`);
  };

  const handleLogCall = (lead, connected) => {
    updateLead(lead.id, (l) => ({
      callsCompleted: l.callsCompleted + 1,
      connectedCalls: l.connectedCalls + (connected ? 1 : 0),
      pipelineStage: connected
        ? (['new', 'noanswer', 'busy'].includes(l.pipelineStage) ? 'contacted' : l.pipelineStage)
        : (l.pipelineStage === 'new' ? 'noanswer' : l.pipelineStage),
    }));
    showToast(connected ? `Connected call logged for ${lead.name}` : `Unanswered call logged for ${lead.name}`, connected ? 'success' : 'error');
  };

  const handleMarkInterested = (lead) => {
    updateLead(lead.id, (l) => ({
      interestedFlag: true,
      pipelineStage: ['new', 'contacted', 'noanswer', 'busy'].includes(l.pipelineStage) ? 'interested' : l.pipelineStage,
    }));
    showToast(`${lead.name} marked as interested`);
  };

  const handleAddFollowUp = (lead) => {
    updateLead(lead.id, (l) => ({
      followUpCount: l.followUpCount + 1,
      pipelineStage: ['new', 'contacted', 'interested', 'noanswer', 'busy'].includes(l.pipelineStage) ? 'followup' : l.pipelineStage,
    }));
    showToast(`Follow-up scheduled for ${lead.name}`);
  };

  const handleConvert = (lead) => {
    updateLead(lead.id, { pipelineStage: 'conversion', interestedFlag: true });
    showToast(`${lead.name} converted 🎉`);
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
      if (allOnPageSelected) pageRows.forEach((l) => next.delete(l.id));
      else pageRows.forEach((l) => next.add(l.id));
      return next;
    });
  };

  const handleBulkAssign = () => {
    if (!bulkAgent || selected.size === 0) return;
    setLeads((prev) => prev.map((l) => (selected.has(l.id) ? { ...l, assignedAgent: bulkAgent } : l)));
    showToast(`${selected.size} lead${selected.size > 1 ? 's' : ''} assigned to ${bulkAgent}`);
    setSelected(new Set());
    setBulkAgent('');
  };

  const clearFilters = () => { setSearch(''); setCampaignFilter('all'); setSourceFilter('all'); setAgentFilter('all'); };
  const filtersActive = search || campaignFilter !== 'all' || sourceFilter !== 'all' || agentFilter !== 'all';

  const viewingLead = viewingId ? leads.find((l) => l.id === viewingId) : null;
  const editingLead = editingId ? leads.find((l) => l.id === editingId) : null;

  const handleSaveLead = (updates) => {
    updateLead(editingId, {
      ...updates,
      interestedFlag: INTERESTED_STAGES.includes(updates.pipelineStage),
    });
    setEditingId(null);
    showToast(`${updates.name} updated successfully`);
  };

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Campaign Leads</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Megaphone size={13} className="text-brand-magenta" />
              {activeView === 'all' ? 'Manage leads generated from marketing campaigns' : currentView.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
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
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Campaign Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {totals.leads} lead{totals.leads === 1 ? '' : 's'} across {totals.campaigns} campaign{totals.campaigns === 1 ? '' : 's'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Megaphone}     label="Campaigns"        value={totals.campaigns}  color="purple" />
            <StatCard icon={Users}         label="Campaign Leads"   value={totals.leads}      color="rose" />
            <StatCard icon={PhoneCall}     label="Calls Completed"  value={totals.calls}      color="amber" />
            <StatCard icon={PhoneIncoming} label="Connected Calls"  value={totals.connected}  color="emerald" />
            <StatCard icon={Percent}       label="Conversion Rate"  value={totals.conversionRate} suffix="%" color="emerald" />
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
        <div>
          <Panel
            title={activeView === 'all' ? 'Campaign Leads' : currentView.label}
            subtitle={`${filtered.length} lead${filtered.length === 1 ? '' : 's'}${campaignFilter !== 'all' ? ` · ${campaignFilter}` : ''}`}
            icon={ViewIcon}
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

              <SelectBox icon={Megaphone} value={campaignFilter} onChange={setCampaignFilter} label="Campaign">
                <option value="all">All campaigns</option>
                {campaigns.map((c) => <option key={c} value={c}>{c}</option>)}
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
                <option value="campaign">Campaign</option>
                <option value="calls">Most calls</option>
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
                  aria-label="Assign selected leads to agent"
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
                  onClick={() => setSelected(new Set())}
                  className="ml-auto text-xs font-semibold text-brand-ink/60 hover:text-brand-magenta"
                >
                  Clear selection
                </button>
              </div>
            )}

            {/* Content */}
            {filtered.length === 0 ? (
              <EmptyState message={filtersActive ? 'No campaign leads match your filters' : `No ${currentView.label.toLowerCase()} yet`} />
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {pageRows.map((l) => (
                  <LeadCard key={l.id} lead={l} onView={() => setViewingId(l.id)} onEdit={() => setEditingId(l.id)} />
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-brand-lilac/70 bg-white">
                <div className={`${LIST_GRID} border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50`}>
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleAllOnPage}
                    aria-label="Select all leads on this page"
                    className="h-4 w-4 accent-[#E31C79]"
                  />
                  <span>Lead</span>
                  <span>Campaign</span>
                  <span>Agent</span>
                  <span>Status</span>
                  <span className="text-right">Actions</span>
                </div>

                {pageRows.map((l) => (
                  <LeadRow
                    key={l.id}
                    lead={l}
                    selected={selected}
                    onToggle={toggleRow}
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
                  <span className="font-bold text-brand-magenta">{filtered.length}</span> campaign leads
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
        </div>

        {/* DRAWER */}
        {viewingLead && (
          <LeadDetailDrawer
            lead={viewingLead}
            agents={agents}
            onClose={() => setViewingId(null)}
            onAgentChange={(v) => handleAgentChange(viewingLead, v)}
            onLogCall={(connected) => handleLogCall(viewingLead, connected)}
            onInterested={() => handleMarkInterested(viewingLead)}
            onFollowUp={() => handleAddFollowUp(viewingLead)}
            onConvert={() => handleConvert(viewingLead)}
          />
        )}

        {editingLead && (
          <EditLeadModal
            lead={editingLead}
            agents={agents}
            onClose={() => setEditingId(null)}
            onSave={handleSaveLead}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}
/* ═══════════════════════════════════════════════════════════════
   LEAD CARD (GRID)
   ═══════════════════════════════════════════════════════════════ */
function LeadCard({ lead: l, onView, onEdit }) {
  const st = CAMPAIGN_STATUSES[campaignStatus(l)];
  const ch = channelOf(l);
  const ChIcon = ch.icon;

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
            <p className="truncate text-[11px] text-brand-ink/50">{leadCampaign(l)}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ring-1 ${TONES[st.tone]}`}>
            {st.label}
          </span>
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-brand-lilac/60 bg-gradient-to-br from-brand-mist/80 to-brand-mist/40 p-3 text-xs">
          <InfoLine icon={Phone}    label="Phone"  value={leadPhone(l) || '—'} />
          <InfoLine icon={Mail}     label="Email"  value={leadEmail(l) || '—'} />
          <InfoLine icon={ChIcon}   label="Source" value={leadSource(l)} />
          <InfoLine icon={UserPlus} label="Agent"  value={isAssigned(l) ? l.assignedAgent : 'Unassigned'} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onView} className="flex items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:text-brand-magenta" title="View details">
            <Eye size={12} /> View
          </button>
          <button type="button" onClick={onEdit} className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple py-2 text-xs font-semibold text-white shadow-card transition-all hover:brightness-110" title="Edit lead">
            <Pencil size={12} /> Edit
          </button>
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
function LeadRow({ lead: l, selected, onToggle, onView, onEdit }) {
  const st = CAMPAIGN_STATUSES[campaignStatus(l)];
  const ch = channelOf(l);
  const ChIcon = ch.icon;
  const isSelected = selected.has(l.id);

  return (
    <div className={`${LIST_GRID} border-b border-brand-lilac/50 px-4 py-3 text-xs transition-colors last:border-b-0 hover:bg-brand-mist/50 ${isSelected ? 'bg-brand-magenta/[0.04]' : ''}`}>
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => onToggle(l.id)}
        aria-label={`Select ${l.name}`}
        className="h-4 w-4 accent-[#E31C79]"
      />

      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-[11px] font-bold text-white shadow-sm">
          {initials(l.name)}
        </span>
        <div className="min-w-0">
          <button type="button" onClick={onView} className="block max-w-full truncate text-left text-sm font-semibold text-brand-ink hover:text-brand-magenta">
            {l.name || 'Unnamed lead'}
          </button>
          <p className="truncate text-[11px] text-brand-ink/50">{leadPhone(l) || leadEmail(l) || '—'}</p>
        </div>
      </div>

      <div className="min-w-0">
        <p className="truncate font-semibold text-brand-ink/80" title={leadCampaign(l)}>{leadCampaign(l)}</p>
        <p className="flex items-center gap-1 truncate text-[11px] text-brand-ink/50">
          <ChIcon size={10} className="shrink-0 text-brand-magenta" /> {leadSource(l)}
        </p>
      </div>

      <p className="truncate font-semibold text-brand-ink/80">
        {isAssigned(l) ? l.assignedAgent : 'Unassigned'}
      </p>

      <div>
        <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ring-1 ${TONES[st.tone]}`}>
          {st.label}
        </span>
      </div>

      <div className="flex items-center justify-end gap-1.5">
        <button type="button" onClick={onView} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-lilac bg-white px-2.5 text-[11px] font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta" title="View details">
          <Eye size={12} /> View
        </button>
        <button type="button" onClick={onEdit} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-magenta to-brand-purple px-2.5 text-[11px] font-semibold text-white shadow-card transition-all hover:brightness-110" title="Edit lead">
          <Pencil size={12} /> Edit
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD DETAIL DRAWER
   ═══════════════════════════════════════════════════════════════ */
function LeadDetailDrawer({ lead: l, agents, onClose, onAgentChange, onLogCall, onInterested, onFollowUp, onConvert }) {
  const st = CAMPAIGN_STATUSES[campaignStatus(l)];
  const prio = priorityMeta(l.priority);
  const ch = channelOf(l);
  const converted = isConverted(l);
  const closed = CLOSED_STAGES.includes(l.pipelineStage);

  useLockBodyScroll();
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const steps = [
    { label: 'Campaign',  icon: Megaphone,     done: true },
    { label: 'Lead',      icon: User,          done: true },
    { label: 'Call',      icon: PhoneCall,     done: l.callsCompleted > 0 },
    { label: 'Follow-up', icon: CalendarClock, done: hasFollowUp(l) },
    { label: 'Conversion', icon: Trophy,       done: converted },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Campaign lead details"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/40 backdrop-blur-sm"
    >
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
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${TONES[st.tone]}`}>
              <st.icon size={12} /> {st.label}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold ${prio.chip}`}>
              <Flag size={12} /> {prio.label}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-lilac/60 px-3 py-1.5 text-xs font-bold text-brand-purple">
              <ch.icon size={12} /> {leadSource(l)}
            </span>
          </div>

          {/* Campaign journey */}
          <div className="card !p-5">
            <DrawerHeading icon={Megaphone} title="Campaign Journey" />
            <ol className="mt-4 grid grid-cols-5 gap-2">
              {steps.map((s) => (
                <li key={s.label} className="flex flex-col items-center gap-1">
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full border-2 ${
                    s.done ? 'border-brand-magenta bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-md' : 'border-brand-lilac bg-white text-brand-ink/35'
                  }`}>
                    {s.done ? <CheckCircle2 size={15} /> : <s.icon size={14} />}
                  </span>
                  <span className={`w-full truncate text-center text-[10px] font-semibold ${s.done ? 'text-brand-magenta' : 'text-brand-ink/50'}`}>{s.label}</span>
                </li>
              ))}
            </ol>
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
            <DrawerHeading icon={Briefcase} title="Campaign Details" />
            <div className="grid grid-cols-1 gap-3">
              <InfoRow icon={Megaphone}     label="Campaign"  value={leadCampaign(l)} />
              <InfoRow icon={Globe}         label="Source"    value={leadSource(l)} />
              <InfoRow icon={Briefcase}     label="Project"   value={l.project || '—'} />
              <InfoRow icon={UserPlus}      label="Assigned"  value={isAssigned(l) ? l.assignedAgent : 'Unassigned'} />
              <InfoRow icon={Calendar}      label="Captured"  value={formatDate(leadDate(l))} />
              <InfoRow icon={Activity}      label="Stage"     value={l.pipelineStage} />
              <InfoRow icon={PhoneCall}     label="Calls"     value={l.callsCompleted} />
              <InfoRow icon={PhoneIncoming} label="Connected" value={l.connectedCalls} />
              <InfoRow icon={CalendarClock} label="Follow-ups" value={l.followUpCount || (l.pipelineStage === 'followup' ? 1 : 0)} />
              <InfoRow icon={Trophy}        label="Converted" value={converted ? 'Yes' : 'No'} />
            </div>
          </div>

          {/* Actions */}
          <div className="card !p-5">
            <DrawerHeading icon={Zap} title="Lead Actions" />
            <div className="mt-3 space-y-4">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => onLogCall(true)} className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-600">
                  <PhoneIncoming size={12} /> Log Connected Call
                </button>
                <button type="button" onClick={() => onLogCall(false)} className="inline-flex items-center gap-1.5 rounded-full bg-slate-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-600">
                  <PhoneCall size={12} /> Log No Answer
                </button>
                <button type="button" onClick={onInterested} disabled={isInterested(l)} className="inline-flex items-center gap-1.5 rounded-full bg-violet-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-600 disabled:cursor-not-allowed disabled:opacity-40">
                  <ThumbsUp size={12} /> Mark Interested
                </button>
                <button type="button" onClick={onFollowUp} className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600">
                  <CalendarClock size={12} /> Add Follow-up
                </button>
                <button type="button" onClick={onConvert} disabled={converted || closed} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40">
                  <Trophy size={12} /> Mark Converted
                </button>
              </div>
            </div>
          </div>

          {l.notes && (
            <div className="card !p-5">
              <DrawerHeading icon={MessageSquare} title="Message" />
              <p className="mt-3 whitespace-pre-line rounded-xl border border-brand-lilac/60 bg-brand-mist/40 p-3 text-sm text-brand-ink/80">{l.notes}</p>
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
      <p className="max-w-sm text-sm text-brand-ink/50">Leads generated from marketing campaigns will appear here automatically.</p>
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

/* ═══════════════════════════════════════════════════════════════
   EDIT LEAD MODAL
   ═══════════════════════════════════════════════════════════════ */
function EditLeadModal({ lead, agents, onClose, onSave }) {
  useLockBodyScroll();
  const [form, setForm] = useState({
    name: lead.name || '',
    phone: String(leadPhone(lead)),
    email: leadEmail(lead),
    city: lead.city || '',
    campaign: lead.campaign || '',
    leadSource: lead.leadSource || 'Manual Entry',
    project: lead.project || '',
    priority: priorityMeta(lead.priority).value,
    assignedAgent: isAssigned(lead) ? lead.assignedAgent : '',
    pipelineStage: lead.pipelineStage,
    notes: lead.notes || '',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (key) => (e) => { setError(''); setForm((f) => ({ ...f, [key]: e.target.value })); };

  const submit = (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const phone = form.phone.trim();
    const email = form.email.trim();
    if (!name) return setError('Name is required');
    if (!phone && !email) return setError('Add a phone number or an email');
    if (phone && phone.replace(/\D/g, '').length < 7) return setError('Enter a valid phone number');
    if (email && !/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address');
    onSave({ ...form, name, phone, email, assignedAgent: form.assignedAgent || 'Unassigned', notes: form.notes.trim() });
  };

  const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
  const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';
  const sourceOptions = Array.from(new Set([...Object.keys(SOURCE_ICONS), form.leadSource]));

  const textField = (key, label, type = 'text') => (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <input type={type} value={form[key]} onChange={set(key)} className={inputCls} />
    </label>
  );

  const selectField = (key, label, options) => (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <select value={form[key]} onChange={set(key)} className={inputCls}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </label>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit lead">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form noValidate onSubmit={submit} className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-brand-lilac bg-white shadow-panel">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <h2 className="font-display text-[15px] font-bold text-brand-ink">Edit Lead</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto overscroll-contain p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {textField('name', 'Name *')}
            {textField('phone', 'Phone', 'tel')}
            {textField('email', 'Email', 'email')}
            {textField('city', 'City')}
            {textField('campaign', 'Campaign')}
            {selectField('leadSource', 'Source', sourceOptions.map((s) => [s, s]))}
            {textField('project', 'Project')}
            {selectField('priority', 'Priority', PRIORITIES.map((p) => [p.value, p.label]))}
            {selectField('assignedAgent', 'Assigned agent', [['', 'Unassigned'], ...agents.map((a) => [a.name, a.name])])}
            {selectField('pipelineStage', 'Stage', KNOWN_STAGES.map((s) => [s, STAGE_NAMES[s] || s]))}
          </div>
          <label className="mt-4 block">
            <span className={labelCls}>Message</span>
            <textarea rows={4} value={form.notes} onChange={set('notes')} placeholder="Write a message or note about this lead…" className={`${inputCls} resize-none`} />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-brand-lilac/70 bg-brand-mist/40 px-5 py-3">
          {error && (
            <p role="alert" className="mr-auto flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle size={13} /> {error}
            </p>
          )}
          <button type="button" onClick={onClose} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70">
            Cancel
          </button>
          <button type="submit" className="rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white">
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}

const STAGE_NAMES = {
  new: 'New', contacted: 'Contacted', interested: 'Interested', followup: 'Follow-Up',
  qualified: 'Qualified', conversion: 'Conversion', customer: 'Customer',
  noanswer: 'No Answer', busy: 'Busy', notinterested: 'Not Interested',
  invalid: 'Invalid', lost: 'Lost', closed: 'Closed',
};