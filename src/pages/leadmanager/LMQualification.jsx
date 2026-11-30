// src/pages/leadmanager/LMQualification.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, ChevronLeft, ChevronRight, X, Star, Layers, Globe, Megaphone,
  Phone, Mail, Filter, CheckCircle2, AlertCircle, Building2, CalendarDays,
  Users, Clock, Zap, Eye, Pencil, Trash2, Grid3x3, List, UserCheck,
  UserPlus, Briefcase, Activity, MessageSquare, User, MapPin, Calendar,
  Sparkles, Target, ShieldAlert, Copy, Ban, ArrowRightCircle, Flag,
  CircleSlash, ShieldCheck, ChevronsLeft, ChevronsRight, Settings2,
  ArrowRight, TrendingUp, Award, ClipboardCheck, SlidersHorizontal,
  BadgeCheck, XCircle, ChevronDown, ChevronUp, Heart, Home, Shield,
  GraduationCap, Wallet, Baby, Ruler, Landmark, Key,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const PAGE_SIZE_OPTIONS = [10, 25, 50];

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');
const isAssigned = (l) => !!l.assignedAgent && norm(l.assignedAgent) !== 'unassigned';

/* Qualification stages — simplified flow into the pipeline */
const QUAL_STAGES = {
  new:            { label: 'New',            tone: 'purple',  icon: Sparkles,       desc: 'Freshly captured, not yet contacted',         step: 1 },
  contacted:      { label: 'Contacted',      tone: 'amber',   icon: Phone,          desc: 'Reached out — awaiting response',             step: 2 },
  interested:     { label: 'Interested',     tone: 'emerald', icon: Heart,          desc: 'Shown genuine interest in the offering',      step: 3 },
  qualified:      { label: 'Qualified',      tone: 'rose',    icon: BadgeCheck,     desc: 'Meets all criteria — ready for conversion',   step: 4 },
  not_qualified:  { label: 'Not Qualified',  tone: 'slate',   icon: XCircle,        desc: 'Does not meet the qualification criteria',    step: 0 },
};

const STAGE_FLOW = ['new', 'contacted', 'interested', 'qualified'];

const PRIORITIES = [
  { value: 'High',   label: 'High Priority',   tone: 'rose',    chip: 'bg-rose-50 text-rose-600 border-rose-200' },
  { value: 'Medium', label: 'Medium Priority', tone: 'amber',   chip: 'bg-amber-50 text-amber-600 border-amber-200' },
  { value: 'Low',    label: 'Low Priority',    tone: 'emerald', chip: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
];

const priorityMeta = (p) =>
  PRIORITIES.find((x) => norm(x.value) === norm(p)) || PRIORITIES[1];

const SOURCE_ICONS = {
  'Website': Globe, 'Landing Page': Globe, 'Google Ads': Target,
  'Meta Ads': Megaphone, 'Facebook': Megaphone, 'Instagram': Megaphone,
  'YouTube': Megaphone, 'WhatsApp': MessageSquare, 'LinkedIn': Briefcase,
  'Referral': Users, 'Offline Campaign': MapPin, 'Event': Calendar,
  'Promotional Campaign': Megaphone, 'Manual Entry': User, 'Excel/CSV Import': Layers,
};

const channelOf = (lead) => {
  const src = lead.leadSource || 'Manual Entry';
  return { icon: SOURCE_ICONS[src] || Globe, label: src };
};

/* Sidebar views */
const VIEWS = [
  { key: 'all',           label: 'All Leads',       icon: Star,          subtitle: 'Every lead in the qualification funnel' },
  { key: 'new',           label: 'New',             icon: Sparkles,      subtitle: 'Freshly captured leads awaiting first contact' },
  { key: 'contacted',     label: 'Contacted',       icon: Phone,         subtitle: 'Leads you have reached out to' },
  { key: 'interested',    label: 'Interested',      icon: Heart,         subtitle: 'Leads showing genuine interest' },
  { key: 'qualified',     label: 'Qualified',       icon: BadgeCheck,    subtitle: 'Leads ready for conversion' },
  { key: 'not_qualified', label: 'Not Qualified',   icon: XCircle,       subtitle: 'Leads that did not meet criteria' },
];

const TONES = {
  purple:  'bg-violet-100 text-brand-purple ring-violet-200',
  emerald: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  amber:   'bg-amber-100 text-amber-700 ring-amber-200',
  rose:    'bg-rose-100 text-brand-magenta ring-rose-200',
  slate:   'bg-slate-100 text-slate-600 ring-slate-200',
};

const LIST_GRID =
  'grid items-center gap-4 grid-cols-[20px_minmax(0,1.7fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_120px_140px_215px]';

/* Project-specific qualification field templates */
const QUALIFICATION_TEMPLATES = {
  Matrimony: {
    icon: Heart,
    tone: 'rose',
    fields: [
      { key: 'community',        label: 'Community',        type: 'text' },
      { key: 'age',              label: 'Age',              type: 'number' },
      { key: 'location',         label: 'Location',         type: 'text' },
      { key: 'education',        label: 'Education',        type: 'text' },
      { key: 'profession',       label: 'Profession',       type: 'text' },
      { key: 'maritalPreference',label: 'Marital Preference',type: 'text' },
    ],
  },
  Property: {
    icon: Home,
    tone: 'emerald',
    fields: [
      { key: 'propertyType', label: 'Property Type',      type: 'select', options: ['Apartment', 'Villa', 'Plot', 'Commercial'] },
      { key: 'budget',       label: 'Budget',             type: 'text' },
      { key: 'location',     label: 'Location',           type: 'text' },
      { key: 'bhk',          label: 'BHK',                type: 'select', options: ['1 BHK', '2 BHK', '3 BHK', '4+ BHK'] },
      { key: 'buyOrRent',    label: 'Buy / Rent',         type: 'select', options: ['Buy', 'Rent'] },
      { key: 'possession',   label: 'Possession Requirement', type: 'text' },
    ],
  },
  Insurance: {
    icon: Shield,
    tone: 'amber',
    fields: [
      { key: 'policyType',   label: 'Policy Type',        type: 'select', options: ['Life', 'Health', 'Motor', 'Term', 'Travel'] },
      { key: 'coverage',     label: 'Coverage Requirement', type: 'text' },
      { key: 'renewalDate',  label: 'Renewal Date',       type: 'date' },
      { key: 'existingPolicy', label: 'Existing Policy',  type: 'text' },
      { key: 'requirement',  label: 'Customer Requirement', type: 'text' },
    ],
  },
};

const TEMPLATE_KEYS = Object.keys(QUALIFICATION_TEMPLATES);

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadSource = (l) => l.leadSource || 'Unknown';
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

/* Score completeness of qualification fields (0-100) */
function qualificationScore(lead, fields) {
  if (!fields || fields.length === 0) return 0;
  const filled = fields.filter((f) => {
    const v = lead.qualification?.[f.key];
    return v != null && String(v).trim() !== '';
  }).length;
  return Math.round((filled / fields.length) * 100);
}

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LMQualification({ view: initialView = 'all' }) {
  const { activeWebsiteId, activeWebsite } = useAuth();

  const agents = useMemo(
    () => (AGENTS || []).filter((a) => a.websiteId === activeWebsiteId),
    [activeWebsiteId]
  );

  const [leads, setLeads] = useState(() =>
    (LEADS || []).filter((l) => l.websiteId === activeWebsiteId).map((l) => ({
      ...l,
      qualStage: l.qualStage || 'new',
      priority: l.priority || 'Medium',
      qualification: l.qualification || {},
    }))
  );

  const [activeView, setActiveView] = useState(initialView);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkStage, setBulkStage] = useState('');
  const [editingLead, setEditingLead] = useState(null);
  const [viewingId, setViewingId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [viewMode, setViewMode] = useState('list');
  const [toast, setToast] = useState(null);
  const [templateProject, setTemplateProject] = useState('Property');
  const toastTimerRef = useRef(null);

  /* Reset on project change */
  useEffect(() => {
    setLeads((LEADS || []).filter((l) => l.websiteId === activeWebsiteId).map((l) => ({
      ...l,
      qualStage: l.qualStage || 'new',
      priority: l.priority || 'Medium',
      qualification: l.qualification || {},
    })));
    setSelected(new Set());
    setPage(1);
  }, [activeWebsiteId]);

  useEffect(() => { setActiveView(initialView); }, [initialView]);
  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [activeView, search, priorityFilter, sourceFilter, sortBy, pageSize]);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const currentView = VIEWS.find((v) => v.key === activeView) || VIEWS[0];
  const ViewIcon = currentView.icon;

  const activeTemplate = QUALIFICATION_TEMPLATES[templateProject] || QUALIFICATION_TEMPLATES.Property;
  const activeFields = activeTemplate.fields;

  /* Counts for tabs */
  const viewCounts = useMemo(() => {
    const counts = {};
    VIEWS.forEach((v) => {
      if (v.key === 'all') counts[v.key] = leads.length;
      else counts[v.key] = leads.filter((l) => l.qualStage === v.key).length;
    });
    return counts;
  }, [leads]);

  /* Snapshot stats */
  const stats = useMemo(() => {
    const qualified = leads.filter((l) => l.qualStage === 'qualified').length;
    const interested = leads.filter((l) => l.qualStage === 'interested').length;
    const contacted = leads.filter((l) => l.qualStage === 'contacted').length;
    const notQualified = leads.filter((l) => l.qualStage === 'not_qualified').length;
    const highPriority = leads.filter((l) => l.priority === 'High' && l.qualStage !== 'not_qualified').length;
    const avgScore = leads.length
      ? Math.round(leads.reduce((sum, l) => sum + qualificationScore(l, activeFields), 0) / leads.length)
      : 0;
    return { qualified, interested, contacted, notQualified, highPriority, avgScore };
  }, [leads, activeFields]);

  const sources = useMemo(() => Array.from(new Set(leads.map(leadSource))).sort(), [leads]);

  /* Filtering */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = leads.filter((l) => {
      if (activeView !== 'all' && l.qualStage !== activeView) return false;
      if (priorityFilter !== 'all' && l.priority !== priorityFilter) return false;
      if (sourceFilter !== 'all' && leadSource(l) !== sourceFilter) return false;
      if (!q) return true;
      return (
        String(l.name ?? '').toLowerCase().includes(q) ||
        String(leadPhone(l)).toLowerCase().includes(q) ||
        String(leadEmail(l)).toLowerCase().includes(q)
      );
    });

    const sorted = [...rows];
    if (sortBy === 'name') sorted.sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
    else if (sortBy === 'score') {
      sorted.sort((a, b) => qualificationScore(b, activeFields) - qualificationScore(a, activeFields));
    } else if (sortBy === 'stage') {
      const rank = { new: 0, contacted: 1, interested: 2, qualified: 3, not_qualified: 4 };
      sorted.sort((a, b) => (rank[a.qualStage] ?? 5) - (rank[b.qualStage] ?? 5));
    } else {
      const hasDates = sorted.some((l) => !Number.isNaN(toTime(leadDate(l))));
      if (hasDates) sorted.sort((a, b) => (toTime(leadDate(b)) || 0) - (toTime(leadDate(a)) || 0));
      else sorted.reverse();
    }
    return sorted;
  }, [leads, activeView, search, priorityFilter, sourceFilter, sortBy, activeFields]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(safePage * pageSize, filtered.length);
  const pageRows = filtered.slice(startIdx, startIdx + pageSize);
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((l) => selected.has(l.id));

  /* ========== ACTIONS ========== */
  const updateLead = useCallback((id, patch) => {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  }, []);

  const handleStageChange = (lead, newStage) => {
    if (lead.qualStage === newStage) return;
    updateLead(lead.id, { qualStage: newStage });
    showToast(`${lead.name} moved to ${QUAL_STAGES[newStage].label}`, newStage === 'not_qualified' ? 'error' : 'success');
  };

  const advanceStage = (lead) => {
    const idx = STAGE_FLOW.indexOf(lead.qualStage);
    if (idx < 0 || idx >= STAGE_FLOW.length - 1) return;
    const next = STAGE_FLOW[idx + 1];
    updateLead(lead.id, { qualStage: next });
    showToast(`${lead.name} advanced to ${QUAL_STAGES[next].label}`);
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

  const handleBulkStage = () => {
    if (!bulkStage || selected.size === 0) return;
    setLeads((prev) => prev.map((l) => (selected.has(l.id) ? { ...l, qualStage: bulkStage } : l)));
    showToast(`${selected.size} lead${selected.size > 1 ? 's' : ''} moved to ${QUAL_STAGES[bulkStage].label}`);
    setSelected(new Set());
    setBulkStage('');
  };

  const handleEditLead = (id, updates) => {
    updateLead(id, updates);
    setEditingLead(null);
    showToast('Lead qualification updated successfully');
  };

  const handleDeleteLead = (id) => {
    setLeads((prev) => prev.filter((l) => l.id !== id));
    setSelected((prev) => { const next = new Set(prev); next.delete(id); return next; });
    setConfirmDelete(null);
    showToast('Lead deleted', 'error');
  };

  const clearFilters = () => { setSearch(''); setPriorityFilter('all'); setSourceFilter('all'); };
  const filtersActive = search || priorityFilter !== 'all' || sourceFilter !== 'all';

  const viewingLead = viewingId ? leads.find((l) => l.id === viewingId) : null;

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Qualification</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Star size={13} className="text-brand-magenta" />
              {activeView === 'all' ? 'Identify genuine and valuable leads' : currentView.subtitle}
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
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Qualification Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {leads.length} leads in the qualification funnel
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Phone}       label="Contacted"      value={stats.contacted}      color="amber" />
            <StatCard icon={Heart}       label="Interested"     value={stats.interested}     color="emerald" />
            <StatCard icon={BadgeCheck}  label="Qualified"      value={stats.qualified}      color="rose" />
            <StatCard icon={TrendingUp}  label="Avg Completeness" value={`${stats.avgScore}%`} color="purple" />
            <StatCard icon={Flag}        label="High Priority"  value={stats.highPriority}   color="rose" />
          </div>
        </div>

        {/* QUALIFICATION FLOW VISUAL */}
        <div className="card !p-4">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-sm">
              <TrendingUp size={13} />
            </span>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Qualification Flow</p>
              <h3 className="font-display text-sm font-semibold text-brand-ink">New → Contacted → Interested → Qualified → Conversion</h3>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {STAGE_FLOW.map((stage, i) => {
              const meta = QUAL_STAGES[stage];
              const Icon = meta.icon;
              const count = leads.filter((l) => l.qualStage === stage).length;
              const prevCount = i === 0 ? leads.length : leads.filter((l) => l.qualStage === STAGE_FLOW[i - 1]).length;
              const conv = prevCount > 0 ? Math.round((count / prevCount) * 100) : 0;
              return (
                <div key={stage} className="flex items-center gap-1.5">
                  <div className={`flex items-center gap-2 rounded-xl border-2 border-brand-lilac/80 bg-white px-3 py-2 ${i === STAGE_FLOW.length - 1 ? 'border-rose-200 bg-rose-50/50' : ''}`}>
                    <span className={`flex h-6 w-6 items-center justify-center rounded-lg ring-1 ${TONES[meta.tone]}`}>
                      <Icon size={12} />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold text-brand-ink">{meta.label}</p>
                      <p className="font-mono text-[9px] text-brand-ink/50">{count} leads</p>
                    </div>
                    {i > 0 && (
                      <span className="ml-1 rounded-full bg-brand-lilac/60 px-1.5 py-0.5 font-mono text-[9px] font-bold text-brand-purple">
                        {conv}%
                      </span>
                    )}
                  </div>
                  {i < STAGE_FLOW.length - 1 && <ArrowRight size={14} className="shrink-0 text-brand-ink/30" />}
                </div>
              );
            })}
            <div className="flex items-center gap-1.5">
              <ArrowRight size={14} className="shrink-0 text-brand-ink/30" />
              <div className="flex items-center gap-2 rounded-xl border-2 border-emerald-200 bg-emerald-50/50 px-3 py-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 ring-1 ring-emerald-200">
                  <Award size={12} />
                </span>
                <div>
                  <p className="text-[11px] font-bold text-brand-ink">Conversion</p>
                  <p className="font-mono text-[9px] text-brand-ink/50">ready to close</p>
                </div>
              </div>
            </div>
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
              <SelectBox icon={Settings2} value={templateProject} onChange={setTemplateProject} label="Qualification template">
                {TEMPLATE_KEYS.map((k) => <option key={k} value={k}>{k} fields</option>)}
              </SelectBox>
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
          title={activeView === 'all' ? 'Qualification Leads' : currentView.label}
          subtitle={`${filtered.length} lead${filtered.length === 1 ? '' : 's'} · ${templateProject} template`}
          icon={ViewIcon}
        >
          {/* Template fields preview */}
          <div className="mb-4 rounded-xl border border-brand-lilac/60 bg-gradient-to-r from-brand-mist/50 to-transparent px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-brand-magenta">
                <activeTemplate.icon size={11} /> {templateProject} fields
              </span>
              {activeFields.map((f) => (
                <span key={f.key} className="rounded-full border border-brand-lilac bg-white px-2 py-0.5 text-[10px] font-semibold text-brand-ink/70">
                  {f.label}
                </span>
              ))}
            </div>
          </div>

          {/* Toolbar */}
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone or email"
                className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
              />
            </div>

            <SelectBox icon={Flag} value={priorityFilter} onChange={setPriorityFilter} label="Priority">
              <option value="all">All priorities</option>
              {PRIORITIES.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
            </SelectBox>

            <SelectBox icon={Filter} value={sourceFilter} onChange={setSourceFilter} label="Source">
              <option value="all">All sources</option>
              {sources.map((s) => <option key={s} value={s}>{s}</option>)}
            </SelectBox>

            <SelectBox value={sortBy} onChange={setSortBy} label="Sort">
              <option value="newest">Newest first</option>
              <option value="name">Name A–Z</option>
              <option value="score">Qualification score</option>
              <option value="stage">Stage</option>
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
                value={bulkStage}
                onChange={(e) => setBulkStage(e.target.value)}
                aria-label="Move selected leads to stage"
                className="rounded-full border border-brand-lilac bg-white px-3 py-1.5 text-xs font-semibold text-brand-ink focus:outline-none focus:ring-2 focus:ring-brand-magenta/30"
              >
                <option value="">Move to stage…</option>
                {STAGE_FLOW.map((s) => <option key={s} value={s}>{QUAL_STAGES[s].label}</option>)}
                <option value="not_qualified">Not Qualified</option>
              </select>
              <button
                type="button"
                onClick={handleBulkStage}
                disabled={!bulkStage}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowRightCircle size={12} /> Apply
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
            <EmptyState message={filtersActive ? 'No leads match your filters' : `No ${currentView.label.toLowerCase()} leads yet`} />
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {pageRows.map((l) => (
                <QualificationCard
                  key={l.id}
                  lead={l}
                  fields={activeFields}
                  onView={() => setViewingId(l.id)}
                  onEdit={() => setEditingLead(l)}
                  onDelete={() => setConfirmDelete(l)}
                  onAdvance={() => advanceStage(l)}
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
                  aria-label="Select all leads on this page"
                  className="h-4 w-4 accent-[#E31C79]"
                />
                <span>Lead</span>
                <span>Contact</span>
                <span>Source</span>
                <span>Score</span>
                <span>Stage</span>
                <span className="text-right">Actions</span>
              </div>

              {pageRows.map((l) => (
                <QualificationRow
                  key={l.id}
                  lead={l}
                  fields={activeFields}
                  selected={selected}
                  onToggle={toggleRow}
                  onView={() => setViewingId(l.id)}
                  onEdit={() => setEditingLead(l)}
                  onDelete={() => setConfirmDelete(l)}
                  onAdvance={() => advanceStage(l)}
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
        {editingLead && (
          <EditQualificationModal
            lead={editingLead}
            agents={agents}
            fields={activeFields}
            templateProject={templateProject}
            onClose={() => setEditingLead(null)}
            onSubmit={(data) => handleEditLead(editingLead.id, data)}
          />
        )}

        {viewingLead && (
          <QualificationDetailDrawer
            lead={viewingLead}
            fields={activeFields}
            templateProject={templateProject}
            onClose={() => setViewingId(null)}
            onEdit={() => { setEditingLead(viewingLead); setViewingId(null); }}
            onStageChange={(s) => handleStageChange(viewingLead, s)}
            onAdvance={() => { advanceStage(viewingLead); setViewingId(null); }}
          />
        )}

        {confirmDelete && (
          <ConfirmDialog
            title={`Delete "${confirmDelete.name}"?`}
            message="This will permanently delete this lead. This action cannot be undone."
            confirmLabel="Delete Lead"
            onCancel={() => setConfirmDelete(null)}
            onConfirm={() => handleDeleteLead(confirmDelete.id)}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   QUALIFICATION CARD (GRID)
   ═══════════════════════════════════════════════════════════════ */
function QualificationCard({ lead: l, fields, onView, onEdit, onDelete, onAdvance }) {
  const meta = QUAL_STAGES[l.qualStage] || QUAL_STAGES.new;
  const prio = priorityMeta(l.priority);
  const ch = channelOf(l);
  const ChIcon = ch.icon;
  const score = qualificationScore(l, fields);
  const canAdvance = STAGE_FLOW.indexOf(l.qualStage) >= 0 && STAGE_FLOW.indexOf(l.qualStage) < STAGE_FLOW.length - 1;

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
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ring-1 ${TONES[meta.tone]}`}>
            {meta.label}
          </span>
        </div>

        {/* Qualification score bar */}
        <div className="mt-4 rounded-xl border border-brand-lilac/60 bg-gradient-to-br from-brand-mist/80 to-brand-mist/40 p-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">Qualification Completeness</span>
            <span className="font-display text-sm font-bold text-brand-ink">{score}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-brand-lilac/60">
            <div
              className={`h-full rounded-full transition-all duration-500 ${score >= 80 ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' : score >= 50 ? 'bg-gradient-to-r from-amber-500 to-orange-400' : 'bg-gradient-to-r from-brand-magenta to-brand-purple'}`}
              style={{ width: `${score}%` }}
            />
          </div>
        </div>

        <div className="mt-3 space-y-2 rounded-xl border border-brand-lilac/60 bg-gradient-to-br from-brand-mist/80 to-brand-mist/40 p-3 text-xs">
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <Phone size={11} className="shrink-0 text-brand-ink/50" />
            <span className="truncate text-brand-ink/50">Phone</span>
            <span className="truncate text-right font-semibold text-brand-ink">{leadPhone(l) || '—'}</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <Mail size={11} className="shrink-0 text-brand-ink/50" />
            <span className="truncate text-brand-ink/50">Email</span>
            <span className="truncate text-right font-semibold text-brand-ink" title={leadEmail(l)}>{leadEmail(l) || '—'}</span>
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
          <button type="button" onClick={onEdit} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple px-2 py-2 text-xs font-semibold text-white shadow-card transition-all hover:brightness-110" title="Edit qualification">
            <Pencil size={12} className="shrink-0" /> <span className="truncate">Edit</span>
          </button>
          {canAdvance && (
            <button type="button" onClick={onAdvance} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2 py-2 text-xs font-semibold text-emerald-600 transition-all hover:bg-emerald-100" title="Advance stage">
              <ArrowRightCircle size={12} className="shrink-0" /> <span className="truncate">Advance</span>
            </button>
          )}
          <button type="button" onClick={onDelete} className={`flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-2 py-2 text-xs font-semibold text-rose-500 transition-all hover:bg-rose-100 ${canAdvance ? '' : 'col-span-2'}`} title="Delete lead">
            <Trash2 size={12} className="shrink-0" /> <span className="truncate">Delete</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   QUALIFICATION ROW (LIST)
   ═══════════════════════════════════════════════════════════════ */
function QualificationRow({ lead: l, fields, selected, onToggle, onView, onEdit, onDelete, onAdvance }) {
  const meta = QUAL_STAGES[l.qualStage] || QUAL_STAGES.new;
  const ch = channelOf(l);
  const ChIcon = ch.icon;
  const isSelected = selected.has(l.id);
  const score = qualificationScore(l, fields);
  const canAdvance = STAGE_FLOW.indexOf(l.qualStage) >= 0 && STAGE_FLOW.indexOf(l.qualStage) < STAGE_FLOW.length - 1;

  return (
    <div className={`${LIST_GRID} border-b border-brand-lilac/50 px-4 py-3 text-xs transition-colors last:border-b-0 hover:bg-brand-mist/50 ${isSelected ? 'bg-brand-magenta/[0.04]' : ''}`}>
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => onToggle(l.id)}
        aria-label={`Select ${l.name}`}
        className="h-4 w-4 accent-[#E31C79]"
      />

      {/* Lead */}
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-[11px] font-bold text-white shadow-sm">
          {initials(l.name)}
        </span>
        <div className="min-w-0">
          <button type="button" onClick={onView} className="block max-w-full truncate text-left text-sm font-semibold text-brand-ink hover:text-brand-magenta">
            {l.name || 'Unnamed lead'}
          </button>
          <p className="truncate text-[11px] text-brand-ink/50">{formatDate(leadDate(l))}</p>
        </div>
      </div>

      {/* Contact */}
      <div className="min-w-0">
        <p className="truncate font-medium text-brand-ink/80">{leadPhone(l) || '—'}</p>
        {leadEmail(l) && <p className="truncate text-[11px] text-brand-ink/50">{leadEmail(l)}</p>}
      </div>

      {/* Source */}
      <div className="flex min-w-0 items-center gap-1.5 text-brand-ink/70">
        <ChIcon size={12} className="shrink-0 text-brand-magenta" />
        <span className="truncate font-medium">{ch.label}</span>
      </div>

      {/* Score */}
      <div className="flex items-center gap-2">
        <div className="h-1.5 w-12 overflow-hidden rounded-full bg-brand-lilac/60">
          <div
            className={`h-full rounded-full ${score >= 80 ? 'bg-emerald-500' : score >= 50 ? 'bg-amber-500' : 'bg-brand-magenta'}`}
            style={{ width: `${score}%` }}
          />
        </div>
        <span className="font-mono text-[11px] font-bold text-brand-ink">{score}%</span>
      </div>

      {/* Stage */}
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
        <button type="button" onClick={onEdit} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-magenta to-brand-purple px-2.5 text-[11px] font-semibold text-white shadow-card transition-all hover:brightness-110" title="Edit qualification">
          <Pencil size={12} /> Edit
        </button>
        {canAdvance && (
          <button type="button" onClick={onAdvance} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-600 transition-all hover:bg-emerald-100" title="Advance stage">
            <ArrowRightCircle size={12} /> Next
          </button>
        )}
        <button type="button" onClick={onDelete} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-500 transition-all hover:bg-rose-100" title="Delete lead">
          <Trash2 size={12} /> Delete
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EDIT QUALIFICATION MODAL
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

function EditQualificationModal({ lead, agents, fields, templateProject, onClose, onSubmit }) {
  useLockBodyScroll();

  const [form, setForm] = useState({
    name: lead.name || '',
    phone: leadPhone(lead),
    email: leadEmail(lead),
    priority: lead.priority || 'Medium',
    qualStage: lead.qualStage || 'new',
    assignedAgent: isAssigned(lead) ? lead.assignedAgent : '',
    notes: lead.notes || '',
  });
  const [qualification, setQualification] = useState({ ...(lead.qualification || {}) });
  const [error, setError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setQual = (key) => (e) => setQualification((q) => ({ ...q, [key]: e.target.value }));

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
    return null;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const err = validate();
    if (err) return setError(err);
    onSubmit({
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      priority: form.priority,
      qualStage: form.qualStage,
      assignedAgent: form.assignedAgent || 'Unassigned',
      notes: form.notes.trim(),
      qualification,
    });
  };

  const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
  const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit qualification">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <ClipboardCheck size={15} />
            </span>
            <h2 className="font-display text-[15px] font-bold text-brand-ink">Edit Qualification</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-6 overflow-y-auto overscroll-contain p-6">
          <EditSection icon={User} title="Contact Information">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Name *</span>
                <input value={form.name} onChange={set('name')} placeholder="Full name" className={inputCls} autoFocus />
              </label>
              <label className="block">
                <span className={labelCls}>Phone</span>
                <input value={form.phone} onChange={set('phone')} placeholder="+91 98765 43210" className={inputCls} inputMode="tel" />
              </label>
              <label className="block">
                <span className={labelCls}>Email</span>
                <input value={form.email} onChange={set('email')} placeholder="name@email.com" className={inputCls} type="email" />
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

          <EditSection icon={ClipboardCheck} title={`${templateProject} Qualification Fields`}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {fields.map((f) => (
                <label key={f.key} className="block">
                  <span className={labelCls}>{f.label}</span>
                  {f.type === 'select' ? (
                    <select value={qualification[f.key] || ''} onChange={setQual(f.key)} className={inputCls}>
                      <option value="">Select {f.label.toLowerCase()}…</option>
                      {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input
                      type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
                      value={qualification[f.key] || ''}
                      onChange={setQual(f.key)}
                      placeholder={`Enter ${f.label.toLowerCase()}`}
                      className={inputCls}
                    />
                  )}
                </label>
              ))}
            </div>
          </EditSection>

          <EditSection icon={Flag} title="Stage & Priority">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Qualification Stage</span>
                <select value={form.qualStage} onChange={set('qualStage')} className={inputCls}>
                  {Object.entries(QUAL_STAGES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Priority</span>
                <select value={form.priority} onChange={set('priority')} className={inputCls}>
                  {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </label>
            </div>
          </EditSection>

          <EditSection icon={MessageSquare} title="Notes">
            <textarea value={form.notes} onChange={set('notes')} placeholder="Add any context…" rows={3} className={`${inputCls} resize-none`} />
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
            Save Qualification
          </button>
        </div>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   QUALIFICATION DETAIL DRAWER
   ═══════════════════════════════════════════════════════════════ */
function QualificationDetailDrawer({ lead: l, fields, templateProject, onClose, onEdit, onStageChange, onAdvance }) {
  const meta = QUAL_STAGES[l.qualStage] || QUAL_STAGES.new;
  const prio = priorityMeta(l.priority);
  const ch = channelOf(l);
  const score = qualificationScore(l, fields);
  const canAdvance = STAGE_FLOW.indexOf(l.qualStage) >= 0 && STAGE_FLOW.indexOf(l.qualStage) < STAGE_FLOW.length - 1;
  const template = QUALIFICATION_TEMPLATES[templateProject];

  useLockBodyScroll();

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Lead qualification details" className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/40 backdrop-blur-sm">
      <div className="h-full w-full max-w-2xl animate-slide-in-right overflow-y-auto overscroll-contain bg-white shadow-panel">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-brand-lilac bg-gradient-to-r from-brand-mist/60 to-white px-6 py-4 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-sm font-bold text-white shadow-sm">
              {initials(l.name)}
            </span>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">{l.id}</p>
              <h3 className="font-display text-base font-bold text-brand-ink">{l.name}</h3>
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
              <ch.icon size={12} /> {ch.label}
            </span>
          </div>

          {/* Lead hero card */}
          <div className="relative overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-brand-mist/60 to-white p-5">
            <span className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-brand-magenta/10 blur-3xl" />
            <div className="relative flex items-start gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-magenta to-brand-purple text-xl font-bold text-white shadow-md">
                {initials(l.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold text-brand-ink">{l.name}</p>
                <p className="font-mono text-[11px] text-brand-ink/50">{l.id}</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs text-brand-ink/70">
                  {leadPhone(l) && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone size={11} className="text-brand-magenta" /> {leadPhone(l)}
                    </span>
                  )}
                  {leadEmail(l) && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail size={11} className="text-brand-magenta" /> {leadEmail(l)}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Qualification score */}
          <div className="card !p-5">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">
                <TrendingUp size={12} className="text-brand-magenta" /> Qualification Completeness
              </span>
              <span className="font-display text-lg font-bold text-brand-ink">{score}%</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-brand-lilac/60">
              <div
                className={`h-full rounded-full transition-all duration-500 ${score >= 80 ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' : score >= 50 ? 'bg-gradient-to-r from-amber-500 to-orange-400' : 'bg-gradient-to-r from-brand-magenta to-brand-purple'}`}
                style={{ width: `${score}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-brand-ink/50">
              {fields.filter((f) => l.qualification?.[f.key]).length} of {fields.length} {templateProject.toLowerCase()} fields completed
            </p>
          </div>

          {/* Stage progression */}
          <div className="card !p-5">
            <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                <TrendingUp size={12} />
              </span>
              <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Stage Progression</h4>
            </div>
            <div className="mt-3 space-y-1.5">
              {STAGE_FLOW.map((stage, i) => {
                const sm = QUAL_STAGES[stage];
                const Icon = sm.icon;
                const currentIdx = STAGE_FLOW.indexOf(l.qualStage);
                const done = l.qualStage === 'not_qualified' ? false : i <= currentIdx;
                const current = stage === l.qualStage;
                return (
                  <button
                    key={stage}
                    type="button"
                    onClick={() => onStageChange(stage)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-all ${
                      current ? 'border-brand-magenta bg-brand-magenta/[0.06]' : done ? 'border-emerald-200 bg-emerald-50/50' : 'border-brand-lilac/60 bg-white hover:border-brand-magenta/30'
                    }`}
                  >
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ${done ? TONES.emerald : TONES.slate}`}>
                      <Icon size={12} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-bold ${current ? 'text-brand-magenta' : 'text-brand-ink'}`}>{sm.label}</p>
                      <p className="truncate text-[10px] text-brand-ink/50">{sm.desc}</p>
                    </div>
                    {current && <span className="rounded-full bg-brand-magenta px-2 py-0.5 font-mono text-[9px] font-bold text-white">CURRENT</span>}
                    {done && !current && <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onStageChange('not_qualified')}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-all ${
                  l.qualStage === 'not_qualified' ? 'border-slate-400 bg-slate-100' : 'border-brand-lilac/60 bg-white hover:border-rose-300'
                }`}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ${l.qualStage === 'not_qualified' ? TONES.slate : TONES.slate}`}>
                  <XCircle size={12} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-brand-ink">Not Qualified</p>
                  <p className="truncate text-[10px] text-brand-ink/50">Does not meet the qualification criteria</p>
                </div>
                {l.qualStage === 'not_qualified' && <span className="rounded-full bg-slate-500 px-2 py-0.5 font-mono text-[9px] font-bold text-white">CURRENT</span>}
              </button>
            </div>
          </div>

          {/* Qualification fields */}
          <div className="card !p-5">
            <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                <template.icon size={12} />
              </span>
              <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">
                {templateProject} Qualification Fields
              </h4>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {fields.map((f) => (
                <InfoRow
                  key={f.key}
                  icon={SlidersHorizontal}
                  label={f.label}
                  value={l.qualification?.[f.key] || '—'}
                />
              ))}
            </div>
          </div>

          {l.notes && (
            <div className="card !p-5">
              <div className="flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                  <MessageSquare size={12} />
                </span>
                <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">Notes</h4>
              </div>
              <p className="mt-3 whitespace-pre-line rounded-xl border border-brand-lilac/60 bg-brand-mist/40 p-3 text-sm text-brand-ink/80">
                {l.notes}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            {canAdvance && (
              <button type="button" onClick={onAdvance} className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-white shadow-card hover:bg-emerald-600">
                <ArrowRightCircle size={13} /> Advance Stage
              </button>
            )}
            <button type="button" onClick={onEdit} className={`flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple py-2.5 text-xs font-semibold text-white shadow-card hover:brightness-110 ${canAdvance ? '' : 'col-span-2'}`}>
              <Pencil size={13} /> Edit Qualification
            </button>
            <button type="button" onClick={onClose} className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white py-2.5 text-xs font-semibold text-brand-ink hover:bg-brand-lilac/40">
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
  const display = typeof value === 'number' ? value.toLocaleString('en-IN') : value;
  return (
    <div className={`group relative flex flex-col items-start gap-2 overflow-hidden rounded-2xl border-2 bg-gradient-to-br from-white via-white to-brand-mist/40 p-4 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.12)] transition-all duration-300 hover:-translate-y-1.5 animate-fade-slide-in ${t.border} ${t.glow}`}>
      <span className={`absolute inset-x-0 top-0 h-1.5 origin-left scale-x-0 bg-gradient-to-r ${t.bar} transition-transform duration-500 group-hover:scale-x-100`} />
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${t.border} ${t.bg} ${t.fg} shadow-sm transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6`}>
        <Icon size={16} />
      </span>
      <div>
        <p className="font-display text-2xl font-bold leading-tight tabular-nums text-brand-ink">{display || 0}</p>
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
        className={`max-w-[200px] rounded-full border border-brand-lilac bg-white py-2 pr-7 text-xs font-semibold text-brand-ink hover:bg-brand-lilac/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20 ${Icon ? 'pl-8' : 'pl-3'}`}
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
        <Star size={22} />
      </span>
      <p className="font-display text-base font-semibold text-brand-ink">{message}</p>
      <p className="max-w-sm text-sm text-brand-ink/50">Leads will appear here as they enter the qualification funnel.</p>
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