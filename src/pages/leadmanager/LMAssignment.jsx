// src/pages/leadmanager/LMAssignment.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X, Layers, Globe,
  Megaphone, Phone, Mail, CheckCircle2, AlertCircle, Building2, Users, Eye, Grid3x3,
  List, UserCheck, UserPlus, UserMinus, Tag, MapPin, Repeat, Gauge, Shuffle,
  ArrowLeftRight, History, Zap, Clock, Activity, Calendar, Briefcase, Pencil,
  Filter, MessageSquare,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const PAGE_SIZE_OPTIONS = [10, 25, 50];
const DEFAULT_CAPACITY = 25;
const TEAM_NAMES = ['Team Alpha', 'Team Beta', 'Team Gamma'];
const CLOSED_STATUSES = ['won', 'lost', 'invalid'];
const ALL_STATUSES = ['Fresh', 'Follow Up', 'Qualified', 'Won', 'Lost', 'Missed'];

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');
const isAssigned = (l) => !!l.assignedAgent && norm(l.assignedAgent) !== 'unassigned';
const isOpen = (l) => !CLOSED_STATUSES.includes(norm(l.status));

const VIEWS = [
  { key: 'all',        label: 'Assign Leads',       icon: UserCheck, subtitle: 'Assign leads manually to the right agent or team' },
  { key: 'bulk',       label: 'Bulk Assignment',    icon: Layers,    subtitle: 'Distribute many leads at once using rules and automation' },
  { key: 'reassign',   label: 'Reassign Leads',     icon: Shuffle,   subtitle: 'Move assigned leads to a different agent or team' },
  { key: 'unassigned', label: 'Unassigned Leads',   icon: UserMinus, subtitle: 'Leads still waiting for an owner' },
  { key: 'agent',      label: 'Agent-wise Leads',   icon: Users,     subtitle: "Review every agent's workload and leads" },
  { key: 'team',       label: 'Team-wise Leads',    icon: Briefcase, subtitle: 'Balance workload across teams' },
  { key: 'history',    label: 'Assignment History', icon: History,   subtitle: 'Audit who received each lead and when' },
];
const LEAD_VIEWS = ['all', 'bulk', 'reassign', 'unassigned'];

const ACTIONS = {
  Assign:   { icon: UserPlus,       tone: 'emerald' },
  Reassign: { icon: Shuffle,        tone: 'purple' },
  Transfer: { icon: ArrowLeftRight, tone: 'amber' },
  Unassign: { icon: UserMinus,      tone: 'rose' },
};

const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadSource = (l) => l.leadSource || 'Unknown';
const leadCampaign = (l) => l.campaign || '';
const leadCategory = (l) => l.category || 'Other';
const leadCity = (l) => l.city || l.location || '';
const leadDate = (l) => l.createdAt ?? l.capturedAt ?? l.date ?? null;

/* Automatic distribution methods (round-robin, workload and key-based rules) */
const AUTO_METHODS = [
  { key: 'round-robin', label: 'Round-robin',    icon: Repeat,    desc: 'Rotate leads evenly across the agent pool' },
  { key: 'workload',    label: 'Workload-based', icon: Gauge,     desc: 'Each lead goes to the agent with the lightest load' },
  { key: 'campaign',    label: 'Campaign-based', icon: Megaphone, desc: 'Leads from one campaign stay with one agent', field: leadCampaign },
  { key: 'source',      label: 'Source-based',   icon: Globe,     desc: 'Leads from one source stay with one agent',   field: leadSource },
  { key: 'category',    label: 'Category-based', icon: Tag,       desc: 'Leads in one category stay with one agent',   field: leadCategory },
  { key: 'location',    label: 'Location-based', icon: MapPin,    desc: 'Leads from one city stay with one agent',     field: leadCity },
];

const TONES = {
  purple:  'bg-violet-100 text-brand-purple ring-violet-200',
  emerald: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  amber:   'bg-amber-100 text-amber-700 ring-amber-200',
  rose:    'bg-rose-100 text-brand-magenta ring-rose-200',
  slate:   'bg-slate-100 text-slate-600 ring-slate-200',
  blue:    'bg-blue-100 text-blue-700 ring-blue-200',
};

const STATUS_TONES = {
  Fresh: 'purple', 'Follow Up': 'amber', Qualified: 'blue',
  Won: 'emerald', Lost: 'slate', Missed: 'rose',
};

const BAR_COLORS = {
  purple: 'from-brand-purple to-brand-magenta',
  emerald: 'from-emerald-500 to-emerald-400',
  amber: 'from-amber-500 to-orange-400',
  rose: 'from-rose-500 to-rose-400',
};

const LIST_GRID =
  'grid items-center gap-4 grid-cols-[20px_minmax(0,1.8fr)_minmax(0,1.4fr)_minmax(0,1.6fr)_100px_190px]';

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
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
const formatDateTime = (d) => {
  const t = toTime(d);
  return Number.isNaN(t)
    ? '—'
    : new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const agentStatusTone = (s) => (s === 'Active' ? 'emerald' : s === 'Break' ? 'amber' : 'slate');

const workloadMeta = (open, capacity) => {
  const pct = capacity > 0 ? Math.round((open / capacity) * 100) : 0;
  if (pct >= 90) return { pct, tone: 'rose', label: 'Overloaded' };
  if (pct >= 60) return { pct, tone: 'amber', label: 'Busy' };
  return { pct, tone: 'emerald', label: 'Light' };
};

/* Every lead gets a guaranteed unique id so selection/keys never collide */
const buildLeads = (websiteId) =>
  (LEADS || [])
    .filter((l) => (l.websiteId ?? l.projectId) === websiteId)
    .map((l, i) => ({
      ...l,
      id: l.id ?? `lead-${i}`,
      status: l.status || 'Fresh',
      assignedAgent: l.assignedAgent || 'Unassigned',
    }));

/* Ref-counted scroll lock so stacked drawers/modals never leave the page locked */
let scrollLockCount = 0;
let scrollLockSaved = null;
function useLockBodyScroll() {
  useEffect(() => {
    if (scrollLockCount === 0) {
      scrollLockSaved = {
        y: window.scrollY,
        body: document.body.style.overflow,
        html: document.documentElement.style.overflow,
      };
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }
    scrollLockCount += 1;
    return () => {
      scrollLockCount -= 1;
      if (scrollLockCount === 0 && scrollLockSaved) {
        document.body.style.overflow = scrollLockSaved.body;
        document.documentElement.style.overflow = scrollLockSaved.html;
        window.scrollTo(0, scrollLockSaved.y);
        scrollLockSaved = null;
      }
    };
  }, []);
}

/* Latest-handler ref so the listener is attached once, and only the top-most layer reacts */
const escapeStack = [];
function useEscape(handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const token = {};
    escapeStack.push(token);
    const onKey = (e) => {
      if (e.key === 'Escape' && escapeStack[escapeStack.length - 1] === token) ref.current();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const i = escapeStack.indexOf(token);
      if (i >= 0) escapeStack.splice(i, 1);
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

/* Distribute leads across a pool of agents using the chosen method */
function planDistribution(leadList, pool, method, baseLoad) {
  if (!pool.length || !leadList.length) return [];
  const load = {};
  pool.forEach((a) => { load[a.id] = baseLoad[a.id] || 0; });
  const ratio = (a) => load[a.id] / (a.capacity || DEFAULT_CAPACITY);
  const pickLeast = () => pool.reduce((best, a) => (ratio(a) < ratio(best) ? a : best), pool[0]);
  const field = AUTO_METHODS.find((m) => m.key === method)?.field;
  const sticky = {};
  let rr = 0;

  return leadList.map((lead) => {
    let agent;
    if (method === 'round-robin') {
      agent = pool[rr % pool.length];
      rr += 1;
    } else if (field) {
      const key = norm(field(lead)) || '—';
      if (!sticky[key]) sticky[key] = pickLeast();
      agent = sticky[key];
    } else {
      agent = pickLeast();
    }
    load[agent.id] += 1;
    return { lead, agent };
  });
}

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LMAssignment({ view: initialView = 'all' }) {
  const { activeWebsiteId, activeWebsite, user } = useAuth();
  const actor = user?.name || 'Admin';

  /* Agents of the active project, with team + capacity defaults */
  const agents = useMemo(
    () =>
      (AGENTS || [])
        .filter((a) => (a.websiteId ?? a.projectId) === activeWebsiteId)
        .map((a, i) => ({
          ...a,
          team: a.team || TEAM_NAMES[i % TEAM_NAMES.length],
          capacity: a.capacity || DEFAULT_CAPACITY,
        })),
    [activeWebsiteId]
  );
  const teams = useMemo(() => Array.from(new Set(agents.map((a) => a.team))), [agents]);

  const [leads, setLeads] = useState(() => buildLeads(activeWebsiteId));
  const [history, setHistory] = useState([]);

  const [activeView, setActiveView] = useState(initialView);
  const [viewMode, setViewMode] = useState('list');
  const [search, setSearch] = useState('');
  const [agentFilter, setAgentFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [selected, setSelected] = useState(() => new Set());
  const [bulkAgent, setBulkAgent] = useState('');

  const [historySearch, setHistorySearch] = useState('');
  const [historyAction, setHistoryAction] = useState('all');
  const [historyPage, setHistoryPage] = useState(1);

  const [viewingId, setViewingId] = useState(null);
  const [workloadAgentId, setWorkloadAgentId] = useState(null);
  const [assignCtx, setAssignCtx] = useState(null);
  const [confirmUnassign, setConfirmUnassign] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  /* Reset on project change */
  useEffect(() => {
    setLeads(buildLeads(activeWebsiteId));
    setHistory([]);
    setSelected(new Set());
    setPage(1);
    setViewingId(null);
    setWorkloadAgentId(null);
    setAssignCtx(null);
    setConfirmUnassign(null);
    setAgentFilter('all');
    setTeamFilter('all');
    setSearch('');
    setSourceFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
    setBulkAgent('');
    setHistorySearch('');
    setHistoryAction('all');
    setHistoryPage(1);
  }, [activeWebsiteId]);

  useEffect(() => { setActiveView(initialView); }, [initialView]);
  useEffect(() => { setPage(1); setSelected(new Set()); },
    [activeView, search, agentFilter, teamFilter, sourceFilter, categoryFilter, statusFilter, sortBy, pageSize]);
  useEffect(() => { setHistoryPage(1); }, [historySearch, historyAction]);
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const currentView = VIEWS.find((v) => v.key === activeView) || VIEWS[0];
  const ViewIcon = currentView.icon;
  const isLeadView = LEAD_VIEWS.includes(activeView);

  /* ========== DERIVED DATA ========== */
  const agentOfLead = useCallback(
    (l) =>
      agents.find((a) => (l.assignedAgentId && a.id === l.assignedAgentId) || a.name === l.assignedAgent) || null,
    [agents]
  );

  const { workload, leadsByAgent } = useMemo(() => {
    const wl = {};
    const byAgent = {};
    agents.forEach((a) => { wl[a.id] = { total: 0, open: 0, byStatus: {} }; byAgent[a.id] = []; });
    leads.forEach((l) => {
      const a = agentOfLead(l);
      if (!a) return;
      const w = wl[a.id];
      w.total += 1;
      if (isOpen(l)) w.open += 1;
      const s = l.status || 'Fresh';
      w.byStatus[s] = (w.byStatus[s] || 0) + 1;
      byAgent[a.id].push(l);
    });
    return { workload: wl, leadsByAgent: byAgent };
  }, [leads, agents, agentOfLead]);

  const baseLoad = useMemo(
    () => Object.fromEntries(agents.map((a) => [a.id, workload[a.id]?.open || 0])),
    [agents, workload]
  );

  const unassignedLeads = useMemo(() => leads.filter((l) => !isAssigned(l)), [leads]);

  const stats = useMemo(() => {
    const assigned = leads.length - unassignedLeads.length;
    const openTotal = agents.reduce((s, a) => s + (workload[a.id]?.open || 0), 0);
    return {
      total: leads.length,
      assigned,
      unassigned: unassignedLeads.length,
      activeAgents: agents.filter((a) => a.status === 'Active').length,
      avgOpen: agents.length ? Math.round(openTotal / agents.length) : 0,
    };
  }, [leads, unassignedLeads, agents, workload]);

  const teamStats = useMemo(
    () =>
      teams.map((t) => {
        const members = agents.filter((a) => a.team === t);
        return {
          name: t,
          members,
          total: members.reduce((s, a) => s + (workload[a.id]?.total || 0), 0),
          open: members.reduce((s, a) => s + (workload[a.id]?.open || 0), 0),
          capacity: members.reduce((s, a) => s + a.capacity, 0),
        };
      }),
    [teams, agents, workload]
  );

  const viewCounts = {
    all: leads.length,
    bulk: leads.length,
    reassign: stats.assigned,
    unassigned: stats.unassigned,
    agent: agents.length,
    team: teams.length,
    history: history.length,
  };

  const sources = useMemo(() => Array.from(new Set(leads.map(leadSource))).sort(), [leads]);
  const categories = useMemo(() => Array.from(new Set(leads.map(leadCategory))).sort(), [leads]);

  /* ========== FILTERING ========== */
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = leads.filter((l) => {
      if (activeView === 'unassigned' && isAssigned(l)) return false;
      if (activeView === 'reassign' && !isAssigned(l)) return false;
      if (sourceFilter !== 'all' && leadSource(l) !== sourceFilter) return false;
      if (categoryFilter !== 'all' && leadCategory(l) !== categoryFilter) return false;
      if (statusFilter !== 'all' && (l.status || 'Fresh') !== statusFilter) return false;
      if (agentFilter !== 'all') {
        if (agentFilter === 'none') { if (isAssigned(l)) return false; }
        else if (agentOfLead(l)?.id !== agentFilter) return false;
      }
      if (teamFilter !== 'all' && agentOfLead(l)?.team !== teamFilter) return false;
      if (!q) return true;
      return [l.name, leadPhone(l), leadEmail(l), leadCampaign(l), leadSource(l), l.assignedAgent]
        .some((v) => String(v ?? '').toLowerCase().includes(q));
    });

    const sorted = [...rows];
    if (sortBy === 'name') sorted.sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
    else if (sortBy === 'source') sorted.sort((a, b) => leadSource(a).localeCompare(leadSource(b)));
    else if (sortBy === 'agent') sorted.sort((a, b) => String(a.assignedAgent ?? '').localeCompare(String(b.assignedAgent ?? '')));
    else {
      const hasDates = sorted.some((l) => !Number.isNaN(toTime(leadDate(l))));
      if (hasDates) sorted.sort((a, b) => (toTime(leadDate(b)) || 0) - (toTime(leadDate(a)) || 0));
      else sorted.reverse();
    }
    return sorted;
  }, [leads, activeView, search, agentFilter, teamFilter, sourceFilter, categoryFilter, statusFilter, sortBy, agentOfLead]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(safePage * pageSize, filtered.length);
  const pageRows = filtered.slice(startIdx, startIdx + pageSize);
  const allOnPageSelected = pageRows.length > 0 && pageRows.every((l) => selected.has(l.id));
  const selectedLeads = useMemo(() => leads.filter((l) => selected.has(l.id)), [leads, selected]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return history.filter((h) => {
      if (historyAction !== 'all' && h.action !== historyAction) return false;
      if (!q) return true;
      return [h.leadName, h.from, h.to, h.by, h.method, h.note].some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [history, historySearch, historyAction]);
  const historyPages = Math.max(1, Math.ceil(filteredHistory.length / 10));
  const safeHistoryPage = Math.min(historyPage, historyPages);
  const historyStart = (safeHistoryPage - 1) * 10;
  const historyEnd = Math.min(safeHistoryPage * 10, filteredHistory.length);
  const historyRows = filteredHistory.slice(historyStart, historyStart + 10);

  /* ========== CORE ASSIGNMENT ACTION ========== */
  const commitAssignments = useCallback(
    (plan, { method = 'Manual', note = '', actionOverride, verb } = {}) => {
      const changes = plan.filter(({ lead, agent }) =>
        agent
          ? !(isAssigned(lead) && (lead.assignedAgentId === agent.id || lead.assignedAgent === agent.name))
          : isAssigned(lead)
      );
      const skipped = plan.length - changes.length;
      if (changes.length === 0) {
        showToast('No changes — leads already have that owner', 'error');
        return 0;
      }

      const byId = new Map(changes.map((c) => [c.lead.id, c]));
      const now = new Date().toISOString();

      setLeads((prev) =>
        prev.map((l) => {
          const c = byId.get(l.id);
          if (!c) return l;
          return c.agent
            ? { ...l, assignedAgent: c.agent.name, assignedAgentId: c.agent.id, assignedAt: now }
            : { ...l, assignedAgent: 'Unassigned', assignedAgentId: '', assignedAt: null };
        })
      );

      const stamp = Date.now();
      const entries = changes.map((c, i) => {
        const wasAssigned = isAssigned(c.lead);
        const action = c.agent
          ? wasAssigned ? (actionOverride === 'Transfer' ? 'Transfer' : 'Reassign') : 'Assign'
          : 'Unassign';
        return {
          id: `ASN-${stamp}-${i}`,
          leadId: c.lead.id,
          leadName: c.lead.name || 'Unnamed lead',
          action,
          from: wasAssigned ? c.lead.assignedAgent : 'Unassigned',
          to: c.agent?.name || 'Unassigned',
          method,
          by: actor,
          at: now,
          note,
        };
      });
      setHistory((prev) => [...entries, ...prev]);
      setSelected(new Set());

      const n = changes.length;
      showToast(`${n} lead${n === 1 ? '' : 's'} ${verb || 'updated'}${skipped ? ` · ${skipped} unchanged` : ''}`);
      return n;
    },
    [actor, showToast]
  );

  /* ========== HANDLERS ========== */
  /* Opens the Edit Assignment modal (assign / reassign / transfer / unassign) */
  const openEdit = (leadList, opts = {}) => {
    setViewingId(null);
    setWorkloadAgentId(null);
    setAssignCtx({ leads: leadList, ...opts });
  };

  const requestUnassign = (leadList) => {
    setViewingId(null);
    setConfirmUnassign(leadList);
  };

  const handleBulkQuickAssign = () => {
    const agent = agents.find((a) => a.id === bulkAgent);
    if (!agent || selectedLeads.length === 0) return;
    commitAssignments(selectedLeads.map((lead) => ({ lead, agent })), {
      method: 'Bulk',
      verb: `assigned to ${agent.name}`,
    });
    setBulkAgent('');
  };

  const handleAssignN = (agent, n) => {
    const batch = unassignedLeads.slice(0, n);
    if (batch.length === 0) return;
    commitAssignments(batch.map((lead) => ({ lead, agent })), {
      method: 'Agent-wise',
      verb: `assigned to ${agent.name}`,
    });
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

  const viewLeadsForAgent = (agent) => {
    setWorkloadAgentId(null);
    setTeamFilter('all');
    setAgentFilter(agent.id);
    setActiveView('all');
  };

  const viewLeadsForTeam = (team) => {
    setAgentFilter('all');
    setTeamFilter(team);
    setActiveView('all');
  };

  const clearFilters = () => {
    setSearch(''); setAgentFilter('all'); setTeamFilter('all');
    setSourceFilter('all'); setCategoryFilter('all'); setStatusFilter('all');
  };
  const filtersActive =
    search || agentFilter !== 'all' || teamFilter !== 'all' ||
    sourceFilter !== 'all' || categoryFilter !== 'all' || statusFilter !== 'all';

  const viewingLead = viewingId ? leads.find((l) => l.id === viewingId) : null;
  const workloadAgent = workloadAgentId ? agents.find((a) => a.id === workloadAgentId) : null;

  const emptyMessage = filtersActive
    ? 'No leads match your filters'
    : activeView === 'unassigned'
    ? 'Every lead has an owner'
    : activeView === 'reassign'
    ? 'No assigned leads yet'
    : 'No leads yet';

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Assignment</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <UserCheck size={13} className="text-brand-magenta" />
              {activeView === 'all' ? 'Assign the right lead to the right agent' : currentView.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('bulk')}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5"
            >
              <Zap size={13} /> Auto Assign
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
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Assignment Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {stats.unassigned} lead{stats.unassigned === 1 ? '' : 's'} waiting for an owner
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Layers}    label="Total Leads"      value={stats.total}        color="purple" />
            <StatCard icon={UserCheck} label="Assigned"         value={stats.assigned}     color="emerald" />
            <StatCard icon={UserMinus} label="Unassigned"       value={stats.unassigned}   color="rose" />
            <StatCard icon={Users}     label="Active Agents"    value={stats.activeAgents} color="emerald" />
            <StatCard icon={Gauge}     label="Avg Open / Agent" value={stats.avgOpen}      color="amber" />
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

            {isLeadView && (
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
            )}
          </div>
        </div>

        {/* BULK AUTOMATION PANEL */}
        {activeView === 'bulk' && (
          <BulkPanel
            agents={agents}
            teams={teams}
            baseLoad={baseLoad}
            unassignedLeads={unassignedLeads}
            selectedLeads={selectedLeads}
            onRun={(plan, opts) => commitAssignments(plan, opts)}
          />
        )}

        {/* ============ LEAD VIEWS ============ */}
        {isLeadView && (
          <Panel
            title={activeView === 'bulk' ? 'Select Leads' : currentView.label}
            subtitle={`${filtered.length} lead${filtered.length === 1 ? '' : 's'}`}
            icon={ViewIcon}
          >
            {/* Toolbar */}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, phone, campaign or agent"
                  className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                />
              </div>

              <SelectBox icon={UserCheck} value={agentFilter} onChange={setAgentFilter} label="Agent">
                <option value="all">All agents</option>
                <option value="none">Unassigned</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </SelectBox>

              <SelectBox icon={Users} value={teamFilter} onChange={setTeamFilter} label="Team">
                <option value="all">All teams</option>
                {teams.map((t) => <option key={t} value={t}>{t}</option>)}
              </SelectBox>

              <SelectBox icon={Filter} value={sourceFilter} onChange={setSourceFilter} label="Source">
                <option value="all">All sources</option>
                {sources.map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectBox>

              <SelectBox icon={Tag} value={categoryFilter} onChange={setCategoryFilter} label="Category">
                <option value="all">All categories</option>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </SelectBox>

              <SelectBox icon={Activity} value={statusFilter} onChange={setStatusFilter} label="Status">
                <option value="all">All statuses</option>
                {ALL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectBox>

              <SelectBox value={sortBy} onChange={setSortBy} label="Sort">
                <option value="newest">Newest first</option>
                <option value="name">Name A–Z</option>
                <option value="source">Source</option>
                <option value="agent">Assigned agent</option>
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
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {workload[a.id]?.open || 0}/{a.capacity} open
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleBulkQuickAssign}
                  disabled={!bulkAgent}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <UserPlus size={12} /> Assign
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(selectedLeads)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-3.5 py-1.5 text-xs font-semibold text-brand-purple hover:border-brand-magenta/40"
                >
                  <Pencil size={12} /> Edit selected…
                </button>
                {selectedLeads.some(isAssigned) && (
                  <button
                    type="button"
                    onClick={() => requestUnassign(selectedLeads.filter(isAssigned))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100"
                  >
                    <UserMinus size={12} /> Unassign
                  </button>
                )}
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
              <EmptyState icon={UserCheck} message={emptyMessage} hint="Leads will appear here as they are captured and routed." />
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {pageRows.map((l) => (
                  <LeadCard
                    key={l.id}
                    lead={l}
                    agent={agentOfLead(l)}
                    selected={selected.has(l.id)}
                    onToggle={() => toggleRow(l.id)}
                    onView={() => setViewingId(l.id)}
                    onEdit={() => openEdit([l])}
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
                  <span>Source</span>
                  <span>Assigned To</span>
                  <span>Status</span>
                  <span className="text-right">Actions</span>
                </div>

                {pageRows.map((l) => (
                  <LeadRow
                    key={l.id}
                    lead={l}
                    agent={agentOfLead(l)}
                    selected={selected.has(l.id)}
                    onToggle={() => toggleRow(l.id)}
                    onView={() => setViewingId(l.id)}
                    onEdit={() => openEdit([l])}
                  />
                ))}
              </div>
            )}

            {filtered.length > 0 && (
              <Pager
                page={safePage}
                totalPages={totalPages}
                setPage={setPage}
                start={startIdx}
                end={endIdx}
                total={filtered.length}
                noun="leads"
              />
            )}
          </Panel>
        )}

        {/* ============ AGENT-WISE ============ */}
        {activeView === 'agent' && (
          <Panel title="Agent Workload" subtitle={`${agents.length} agent${agents.length === 1 ? '' : 's'} in this project`} icon={Users}>
            {agents.length === 0 ? (
              <EmptyState icon={Users} message="No agents in this project" hint="Add agents to start assigning leads." />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {agents.map((a) => (
                  <AgentCard
                    key={a.id}
                    agent={a}
                    stats={workload[a.id]}
                    onWorkload={() => setWorkloadAgentId(a.id)}
                    onLeads={() => viewLeadsForAgent(a)}
                    onTransfer={() =>
                      openEdit((leadsByAgent[a.id] || []).filter(isOpen), {
                        defaultAction: 'Transfer',
                        excludeAgentId: a.id,
                      })
                    }
                  />
                ))}
              </div>
            )}
          </Panel>
        )}

        {/* ============ TEAM-WISE ============ */}
        {activeView === 'team' && (
          <Panel title="Team Workload" subtitle={`${teams.length} team${teams.length === 1 ? '' : 's'}`} icon={Briefcase}>
            {teamStats.length === 0 ? (
              <EmptyState icon={Briefcase} message="No teams yet" hint="Teams appear once agents are added to this project." />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {teamStats.map((t) => (
                  <TeamCard
                    key={t.name}
                    team={t}
                    workload={workload}
                    unassignedCount={unassignedLeads.length}
                    onLeads={() => viewLeadsForTeam(t.name)}
                    onAssign={() =>
                      openEdit(unassignedLeads, {
                        defaultAction: 'Assign',
                        preset: { type: 'team', value: t.name },
                      })
                    }
                    onAgent={(id) => setWorkloadAgentId(id)}
                  />
                ))}
              </div>
            )}
          </Panel>
        )}

        {/* ============ HISTORY ============ */}
        {activeView === 'history' && (
          <Panel title="Assignment History" subtitle={`${filteredHistory.length} record${filteredHistory.length === 1 ? '' : 's'}`} icon={History}>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
                <input
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search lead, agent, method or note"
                  className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                />
              </div>
              <SelectBox icon={Activity} value={historyAction} onChange={setHistoryAction} label="Action">
                <option value="all">All actions</option>
                {Object.keys(ACTIONS).map((a) => <option key={a} value={a}>{a}</option>)}
              </SelectBox>
            </div>

            {filteredHistory.length === 0 ? (
              <EmptyState
                icon={History}
                message={history.length === 0 ? 'No assignment activity yet' : 'No records match your filters'}
                hint="Every assign, reassign, transfer and unassign is recorded here with who and when."
              />
            ) : (
              <>
                <div className="space-y-2">
                  {historyRows.map((h) => <HistoryRow key={h.id} entry={h} />)}
                </div>
                <Pager
                  page={safeHistoryPage}
                  totalPages={historyPages}
                  setPage={setHistoryPage}
                  start={historyStart}
                  end={historyEnd}
                  total={filteredHistory.length}
                  noun="records"
                />
              </>
            )}
          </Panel>
        )}

        {/* MODALS & DRAWERS */}
        {viewingLead && (
          <LeadDrawer
            lead={viewingLead}
            agent={agentOfLead(viewingLead)}
            entries={history.filter((h) => h.leadId === viewingLead.id)}
            onClose={() => setViewingId(null)}
            onEdit={() => openEdit([viewingLead])}
          />
        )}

        {workloadAgent && (
          <AgentDrawer
            agent={workloadAgent}
            stats={workload[workloadAgent.id]}
            agentLeads={leadsByAgent[workloadAgent.id] || []}
            unassignedCount={unassignedLeads.length}
            onClose={() => setWorkloadAgentId(null)}
            onLeads={() => viewLeadsForAgent(workloadAgent)}
            onTransfer={() =>
              openEdit((leadsByAgent[workloadAgent.id] || []).filter(isOpen), {
                defaultAction: 'Transfer',
                excludeAgentId: workloadAgent.id,
              })
            }
            onAssignN={(n) => handleAssignN(workloadAgent, n)}
          />
        )}

        {assignCtx && (
          <AssignModal
            leads={assignCtx.leads}
            agents={agents}
            baseLoad={baseLoad}
            defaultAction={assignCtx.defaultAction}
            excludeAgentId={assignCtx.excludeAgentId}
            preset={assignCtx.preset}
            onClose={() => setAssignCtx(null)}
            onSubmit={(plan, opts) => {
              const n = commitAssignments(plan, opts);
              if (n > 0) setAssignCtx(null);
            }}
          />
        )}

        {confirmUnassign && (
          <ConfirmDialog
            title={`Unassign ${confirmUnassign.length} lead${confirmUnassign.length === 1 ? '' : 's'}?`}
            message="The selected leads will lose their current owner and return to the unassigned pool. This is recorded in the assignment history."
            confirmLabel="Unassign"
            onCancel={() => setConfirmUnassign(null)}
            onConfirm={() => {
              commitAssignments(confirmUnassign.map((lead) => ({ lead, agent: null })), {
                method: confirmUnassign.length > 1 ? 'Bulk' : 'Manual',
                verb: 'unassigned',
              });
              setConfirmUnassign(null);
            }}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   BULK / AUTOMATIC DISTRIBUTION PANEL
   ═══════════════════════════════════════════════════════════════ */
function BulkPanel({ agents, teams, baseLoad, unassignedLeads, selectedLeads, onRun }) {
  const [method, setMethod] = useState('round-robin');
  const [scope, setScope] = useState('unassigned');
  const [poolIds, setPoolIds] = useState(() => new Set(agents.filter((a) => a.status === 'Active').map((a) => a.id)));

  /* Re-seed the pool when the project's agents change */
  useEffect(() => {
    setPoolIds(new Set(agents.filter((a) => a.status === 'Active').map((a) => a.id)));
  }, [agents]);

  const effectiveScope = scope === 'selected' && selectedLeads.length === 0 ? 'unassigned' : scope;
  const targetLeads = effectiveScope === 'selected' ? selectedLeads : unassignedLeads;
  const pool = useMemo(() => agents.filter((a) => poolIds.has(a.id)), [agents, poolIds]);
  const methodMeta = AUTO_METHODS.find((m) => m.key === method);

  const plan = useMemo(
    () => planDistribution(targetLeads, pool, method, baseLoad),
    [targetLeads, pool, method, baseLoad]
  );

  const preview = useMemo(() => {
    const counts = {};
    plan.forEach(({ agent }) => { counts[agent.id] = (counts[agent.id] || 0) + 1; });
    return pool.map((a) => {
      const added = counts[a.id] || 0;
      const projected = (baseLoad[a.id] || 0) + added;
      return { agent: a, added, projected, over: projected > a.capacity };
    });
  }, [plan, pool, baseLoad]);

  const toggleAgent = (id) =>
    setPoolIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  const toggleTeam = (team) => {
    const ids = agents.filter((a) => a.team === team).map((a) => a.id);
    setPoolIds((prev) => {
      const next = new Set(prev);
      const allIn = ids.every((id) => next.has(id));
      ids.forEach((id) => { if (allIn) next.delete(id); else next.add(id); });
      return next;
    });
  };

  const overCount = preview.filter((p) => p.over).length;

  return (
    <Panel title="Automatic Distribution" subtitle="Pick a method, choose who receives leads, then distribute" icon={Zap}>
      {/* Methods */}
      <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">1 · Assignment method</p>
      <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {AUTO_METHODS.map((m) => {
          const Icon = m.icon;
          const active = method === m.key;
          return (
            <button
              key={m.key}
              type="button"
              aria-pressed={active}
              onClick={() => setMethod(m.key)}
              className={`flex items-start gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                active
                  ? 'border-brand-magenta/50 bg-brand-magenta/[0.06] shadow-sm'
                  : 'border-brand-lilac/70 bg-white hover:border-brand-magenta/30'
              }`}
            >
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active ? 'bg-gradient-to-br from-brand-magenta to-brand-purple text-white' : 'bg-brand-lilac/50 text-brand-magenta'}`}>
                <Icon size={15} />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold text-brand-ink">{m.label}</span>
                <span className="block text-[11px] leading-snug text-brand-ink/55">{m.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Pool */}
        <div>
          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">2 · Agent pool ({pool.length} selected)</p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {teams.map((t) => {
              const ids = agents.filter((a) => a.team === t).map((a) => a.id);
              const allIn = ids.length > 0 && ids.every((id) => poolIds.has(id));
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleTeam(t)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-all ${
                    allIn ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/60 hover:bg-brand-lilac/30'
                  }`}
                >
                  {t}
                </button>
              );
            })}
          </div>
          <div className="max-h-60 space-y-1.5 overflow-y-auto overscroll-contain rounded-xl border border-brand-lilac/70 bg-white p-2">
            {agents.length === 0 && <p className="py-4 text-center text-xs text-brand-ink/50">No agents available.</p>}
            {agents.map((a) => {
              const open = baseLoad[a.id] || 0;
              const meta = workloadMeta(open, a.capacity);
              return (
                <label key={a.id} className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-brand-mist/60">
                  <input
                    type="checkbox"
                    checked={poolIds.has(a.id)}
                    onChange={() => toggleAgent(a.id)}
                    className="h-4 w-4 accent-[#E31C79]"
                  />
                  <Avatar name={a.name} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-brand-ink">{a.name}</span>
                    <span className="block truncate text-[10px] text-brand-ink/50">{a.team} · {a.status}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES[meta.tone]}`}>
                    {open}/{a.capacity}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Scope + preview */}
        <div>
          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">3 · Leads to distribute</p>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {[
              { key: 'unassigned', label: 'All unassigned', count: unassignedLeads.length, disabled: false },
              { key: 'selected', label: 'Selected below', count: selectedLeads.length, disabled: selectedLeads.length === 0 },
            ].map((o) => (
              <button
                key={o.key}
                type="button"
                disabled={o.disabled}
                onClick={() => setScope(o.key)}
                className={`rounded-xl border-2 px-3 py-2 text-left transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                  effectiveScope === o.key ? 'border-brand-magenta/50 bg-brand-magenta/[0.06]' : 'border-brand-lilac/70 bg-white hover:border-brand-magenta/30'
                }`}
              >
                <span className="block text-xs font-bold text-brand-ink">{o.label}</span>
                <span className="block font-mono text-[10px] text-brand-ink/50">{o.count} lead{o.count === 1 ? '' : 's'}</span>
              </button>
            ))}
          </div>

          <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">Preview</p>
          <div className="space-y-2 rounded-xl border border-brand-lilac/70 bg-brand-mist/40 p-3">
            {preview.length === 0 || targetLeads.length === 0 ? (
              <p className="py-2 text-center text-xs text-brand-ink/50">
                {pool.length === 0 ? 'Select at least one agent for the pool.' : 'No leads to distribute.'}
              </p>
            ) : (
              preview.map(({ agent, added, projected, over }) => {
                const pct = Math.min(100, Math.round((projected / agent.capacity) * 100));
                return (
                  <div key={agent.id}>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="truncate font-semibold text-brand-ink">{agent.name}</span>
                      <span className="shrink-0 font-mono text-brand-ink/60">
                        <span className="font-bold text-emerald-600">+{added}</span> → {projected}/{agent.capacity}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-brand-lilac">
                      <div className={`h-full rounded-full bg-gradient-to-r ${over ? BAR_COLORS.rose : BAR_COLORS.purple}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {overCount > 0 && (
            <p className="mt-2 flex items-start gap-1.5 text-[11px] font-semibold text-amber-600">
              <AlertCircle size={12} className="mt-0.5 shrink-0" />
              {overCount} agent{overCount === 1 ? '' : 's'} will exceed capacity with this plan.
            </p>
          )}
          {methodMeta?.field && (
            <p className="mt-2 text-[11px] text-brand-ink/50">
              Leads sharing the same {methodMeta.key} are kept together with one agent; each group goes to the lightest-loaded agent.
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          disabled={plan.length === 0}
          onClick={() =>
            onRun(plan, {
              method: methodMeta.label,
              verb: `distributed via ${methodMeta.label.toLowerCase()}`,
            })
          }
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2.5 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
        >
          <Zap size={13} /> Distribute {plan.length} lead{plan.length === 1 ? '' : 's'}
        </button>
      </div>
    </Panel>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD CARD (GRID) & ROW (LIST)  — actions: Edit + View only
   ═══════════════════════════════════════════════════════════════ */
function LeadCard({ lead: l, agent, selected, onToggle, onView, onEdit }) {
  return (
    <div className={`group relative flex flex-col rounded-2xl border-2 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_20px_45px_-15px_rgba(227,28,121,0.25)] ${selected ? 'border-brand-magenta/60' : 'border-brand-lilac/80 hover:border-brand-magenta/50'}`}>
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 rounded-t-2xl bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />

      <div className="relative flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={selected}
            onChange={onToggle}
            aria-label={`Select ${l.name}`}
            className="mt-1 h-4 w-4 accent-[#E31C79]"
          />
          <Avatar name={l.name} />
          <div className="min-w-0 flex-1">
            <button type="button" onClick={onView} className="block w-full truncate text-left font-display text-base font-semibold text-brand-ink hover:text-brand-magenta">
              {l.name || 'Unnamed lead'}
            </button>
            <p className="truncate text-xs text-brand-ink/50">{leadPhone(l) || '—'}</p>
          </div>
          <StatusChip status={l.status} />
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-brand-lilac/60 bg-gradient-to-br from-brand-mist/80 to-brand-mist/40 p-3 text-xs">
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <Globe size={11} className="shrink-0 text-brand-ink/50" />
            <span className="text-brand-ink/50">Source</span>
            <span className="truncate text-right font-semibold text-brand-ink">{leadSource(l)}</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <Megaphone size={11} className="shrink-0 text-brand-ink/50" />
            <span className="text-brand-ink/50">Campaign</span>
            <span className="truncate text-right font-semibold text-brand-ink">{leadCampaign(l) || '—'}</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
            <Tag size={11} className="shrink-0 text-brand-ink/50" />
            <span className="text-brand-ink/50">Category</span>
            <span className="truncate text-right font-semibold text-brand-ink">{leadCategory(l)}</span>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-brand-lilac/60 bg-brand-mist/40 px-3 py-2">
          <p className="font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">Assigned to</p>
          <div className="mt-1"><OwnerChip lead={l} agent={agent} /></div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onEdit} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple px-2 py-2 text-xs font-semibold text-white shadow-card transition-all hover:brightness-110">
            <Pencil size={12} className="shrink-0" /> <span className="truncate">Edit</span>
          </button>
          <button type="button" onClick={onView} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white px-2 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta">
            <Eye size={12} className="shrink-0" /> <span className="truncate">View</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function LeadRow({ lead: l, agent, selected, onToggle, onView, onEdit }) {
  return (
    <div className={`${LIST_GRID} border-b border-brand-lilac/50 px-4 py-3 text-xs transition-colors last:border-b-0 hover:bg-brand-mist/50 ${selected ? 'bg-brand-magenta/[0.04]' : ''}`}>
      <input
        type="checkbox"
        checked={selected}
        onChange={onToggle}
        aria-label={`Select ${l.name}`}
        className="h-4 w-4 accent-[#E31C79]"
      />

      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={l.name} size="sm" />
        <div className="min-w-0">
          <button type="button" onClick={onView} className="block max-w-full truncate text-left text-sm font-semibold text-brand-ink hover:text-brand-magenta">
            {l.name || 'Unnamed lead'}
          </button>
          <p className="truncate text-[11px] text-brand-ink/50">{leadPhone(l) || '—'}</p>
        </div>
      </div>

      <div className="min-w-0">
        <p className="truncate font-medium text-brand-ink/80">{leadSource(l)}</p>
        <p className="truncate text-[11px] text-brand-ink/50">{leadCampaign(l) || leadCategory(l)}</p>
      </div>

      <div className="min-w-0"><OwnerChip lead={l} agent={agent} /></div>

      <div><StatusChip status={l.status} /></div>

      <div className="flex items-center justify-end gap-1.5">
        <button type="button" onClick={onEdit} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-magenta to-brand-purple px-3 text-[11px] font-semibold text-white shadow-card transition-all hover:brightness-110">
          <Pencil size={12} /> Edit
        </button>
        <button type="button" onClick={onView} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-lilac bg-white px-3 text-[11px] font-semibold text-brand-ink/70 transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta">
          <Eye size={12} /> View
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   AGENT & TEAM CARDS
   ═══════════════════════════════════════════════════════════════ */
function AgentCard({ agent: a, stats, onWorkload, onLeads, onTransfer }) {
  const s = stats || { total: 0, open: 0, byStatus: {} };
  const meta = workloadMeta(s.open, a.capacity);
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border-2 border-brand-lilac/80 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:border-brand-magenta/50 hover:shadow-[0_20px_45px_-15px_rgba(227,28,121,0.25)]">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
          <Avatar name={a.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base font-semibold text-brand-ink">{a.name}</p>
            <p className="truncate text-xs text-brand-ink/50">{a.team}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ring-1 ${TONES[agentStatusTone(a.status)]}`}>
            {a.status || 'Offline'}
          </span>
        </div>

        <div className="mt-4 rounded-xl border border-brand-lilac/60 bg-gradient-to-br from-brand-mist/80 to-brand-mist/40 p-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-brand-ink/70">Open workload</span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES[meta.tone]}`}>{meta.label}</span>
          </div>
          <WorkloadBar open={s.open} capacity={a.capacity} tone={meta.tone} />
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 text-center">
          <MiniMetric label="Assigned" value={s.total} />
          <MiniMetric label="Open" value={s.open} />
          <MiniMetric label="Fresh" value={s.byStatus.Fresh || 0} />
          <MiniMetric label="Follow" value={s.byStatus['Follow Up'] || 0} />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <button type="button" onClick={onWorkload} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple px-2 py-2 text-xs font-semibold text-white shadow-card hover:brightness-110">
            <Gauge size={12} className="shrink-0" /> <span className="truncate">Workload</span>
          </button>
          <button type="button" onClick={onLeads} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white px-2 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:text-brand-magenta">
            <Eye size={12} className="shrink-0" /> <span className="truncate">Leads</span>
          </button>
          <button
            type="button"
            onClick={onTransfer}
            disabled={s.open === 0}
            className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2 py-2 text-xs font-semibold text-amber-700 transition-all hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowLeftRight size={12} className="shrink-0" /> <span className="truncate">Transfer</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function TeamCard({ team: t, workload, unassignedCount, onLeads, onAssign, onAgent }) {
  const meta = workloadMeta(t.open, t.capacity);
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border-2 border-brand-lilac/80 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:border-brand-magenta/50 hover:shadow-[0_20px_45px_-15px_rgba(227,28,121,0.25)]">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-md transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3">
            <Briefcase size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-base font-semibold text-brand-ink">{t.name}</p>
            <p className="truncate text-xs text-brand-ink/50">{t.members.length} agent{t.members.length === 1 ? '' : 's'}</p>
          </div>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ring-1 ${TONES[meta.tone]}`}>
            {meta.label}
          </span>
        </div>

        <div className="mt-4 rounded-xl border border-brand-lilac/60 bg-gradient-to-br from-brand-mist/80 to-brand-mist/40 p-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-brand-ink/70">Team open workload</span>
            <span className="font-mono text-brand-ink/60">{t.total} assigned</span>
          </div>
          <WorkloadBar open={t.open} capacity={t.capacity} tone={meta.tone} />
        </div>

        <div className="mt-3 space-y-1.5">
          {t.members.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => onAgent(a.id)}
              className="flex w-full items-center gap-2.5 rounded-lg border border-brand-lilac/60 bg-white px-2.5 py-1.5 text-left transition-colors hover:bg-brand-mist/60"
            >
              <Avatar name={a.name} size="xs" />
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-brand-ink">{a.name}</span>
              <span className="shrink-0 font-mono text-[10px] text-brand-ink/60">
                {workload[a.id]?.open || 0}/{a.capacity}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onLeads} className="flex items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white px-2 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:text-brand-magenta">
            <Eye size={12} /> Team Leads
          </button>
          <button
            type="button"
            onClick={onAssign}
            disabled={unassignedCount === 0}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple px-2 py-2 text-xs font-semibold text-white shadow-card hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <UserPlus size={12} /> Assign Unassigned
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   HISTORY ROW
   ═══════════════════════════════════════════════════════════════ */
function HistoryRow({ entry: h }) {
  const meta = ACTIONS[h.action] || ACTIONS.Assign;
  const Icon = meta.icon;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-brand-lilac/70 bg-white px-4 py-3 transition-all hover:border-brand-magenta/30 hover:shadow-md sm:flex-nowrap">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${TONES[meta.tone]}`}>
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-brand-ink">{h.leadName}</p>
          <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES[meta.tone]}`}>{h.action}</span>
        </div>
        <p className="truncate text-xs text-brand-ink/60">
          {h.from} <span className="text-brand-magenta">→</span> <span className="font-semibold text-brand-ink/80">{h.to}</span>
          {h.note ? <span className="text-brand-ink/40"> · “{h.note}”</span> : null}
        </p>
      </div>
      <span className="hidden shrink-0 rounded-full bg-brand-lilac/60 px-2.5 py-1 text-[10px] font-bold text-brand-purple md:inline-block">
        {h.method}
      </span>
      <div className="shrink-0 text-right text-[11px]">
        <p className="font-semibold text-brand-ink/70">by {h.by}</p>
        <p className="text-brand-ink/50">{formatDateTime(h.at)}</p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   EDIT ASSIGNMENT MODAL
   Assign / Reassign / Transfer / Unassign — to an agent or a team
   ═══════════════════════════════════════════════════════════════ */
function AssignModal({ leads, agents, baseLoad, defaultAction, excludeAgentId, preset, onClose, onSubmit }) {
  useLockBodyScroll();
  useEscape(onClose);

  const eligible = useMemo(() => {
    const single = leads.length === 1 && isAssigned(leads[0]) ? leads[0] : null;
    return agents.filter(
      (a) =>
        a.id !== excludeAgentId &&
        !(single && (a.id === single.assignedAgentId || a.name === single.assignedAgent))
    );
  }, [agents, excludeAgentId, leads]);
  const teamOptions = useMemo(() => Array.from(new Set(eligible.map((a) => a.team))), [eligible]);
  const anyAssigned = leads.some(isAssigned);
  const actionOptions = anyAssigned ? ['Reassign', 'Transfer', 'Unassign'] : ['Assign'];

  const [targetType, setTargetType] = useState(preset?.type || 'agent');
  const [agentId, setAgentId] = useState('');
  const [team, setTeam] = useState(preset?.value || teamOptions[0] || '');
  const [action, setAction] = useState(actionOptions.includes(defaultAction) ? defaultAction : actionOptions[0]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const isUnassign = action === 'Unassign';
  const assignedCount = leads.filter(isAssigned).length;
  const selectedAgent = eligible.find((a) => a.id === agentId);
  const incomingOpen = selectedAgent
    ? leads.filter(
        (l) => isOpen(l) && !(l.assignedAgentId === selectedAgent.id || l.assignedAgent === selectedAgent.name)
      ).length
    : 0;
  const projected = selectedAgent ? (baseLoad[selectedAgent.id] || 0) + incomingOpen : 0;
  const overCap = !isUnassign && targetType === 'agent' && selectedAgent && projected > selectedAgent.capacity;
  const verbMap = { Assign: 'assigned to', Reassign: 'reassigned to', Transfer: 'transferred to' };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (leads.length === 0) return setError('There are no leads to edit');

    if (isUnassign) {
      const targets = leads.filter(isAssigned);
      if (!targets.length) return setError('None of these leads has an owner');
      return onSubmit(targets.map((lead) => ({ lead, agent: null })), {
        method: targets.length > 1 ? 'Bulk' : 'Manual',
        note: note.trim(),
        verb: 'unassigned',
      });
    }

    if (targetType === 'agent') {
      if (!selectedAgent) return setError('Choose an agent');
      return onSubmit(leads.map((lead) => ({ lead, agent: selectedAgent })), {
        actionOverride: action,
        method: leads.length > 1 ? 'Bulk' : 'Manual',
        note: note.trim(),
        verb: `${verbMap[action]} ${selectedAgent.name}`,
      });
    }

    const pool = eligible.filter((a) => a.team === team);
    if (!pool.length) return setError('Choose a team with at least one agent');
    return onSubmit(planDistribution(leads, pool, 'workload', baseLoad), {
      actionOverride: action,
      method: 'Team-wise',
      note: note.trim(),
      verb: `distributed across ${team}`,
    });
  };

  const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
  const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';
  const preview = leads.slice(0, 3);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit assignment">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <Pencil size={14} />
            </span>
            <div>
              <h2 className="font-display text-[15px] font-bold leading-tight text-brand-ink">Edit Assignment</h2>
              <p className="text-[11px] text-brand-ink/50">{action} {leads.length === 1 ? 'this lead' : `${leads.length} leads`}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto overscroll-contain p-6">
          {/* Summary */}
          <div className="rounded-xl border border-brand-lilac/70 bg-brand-mist/40 p-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
              Applies to {leads.length} lead{leads.length === 1 ? '' : 's'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {preview.map((l) => (
                <span key={l.id} className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-ink">
                  <Avatar name={l.name} size="xs" /> {l.name}
                </span>
              ))}
              {leads.length > preview.length && (
                <span className="rounded-full bg-brand-lilac/60 px-2.5 py-1 text-[11px] font-bold text-brand-purple">
                  +{leads.length - preview.length} more
                </span>
              )}
            </div>
            {leads.length === 1 && (
              <p className="mt-2 text-[11px] text-brand-ink/60">
                Currently with{' '}
                <span className="font-semibold text-brand-ink">{isAssigned(leads[0]) ? leads[0].assignedAgent : 'nobody (unassigned)'}</span>
              </p>
            )}
          </div>

          {/* Action picker */}
          {actionOptions.length > 1 && (
            <div>
              <span className={labelCls}>Action</span>
              <div className="flex gap-2">
                {actionOptions.map((a) => {
                  const Icon = ACTIONS[a].icon;
                  const on = action === a;
                  const danger = a === 'Unassign';
                  return (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={on}
                      onClick={() => { setAction(a); setError(''); }}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        on
                          ? danger
                            ? 'border-rose-400 bg-rose-50 text-rose-600'
                            : 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta'
                          : 'border-brand-lilac text-brand-ink/60 hover:bg-brand-lilac/30'
                      }`}
                    >
                      <Icon size={13} /> {a}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isUnassign ? (
            <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              {assignedCount} lead{assignedCount === 1 ? '' : 's'} will lose the current owner and return to the unassigned pool.
            </p>
          ) : (
            <div>
              <span className={labelCls}>{action === 'Assign' ? 'Assign to' : `${action} to`}</span>
              <div className="mb-3 flex gap-2">
                {[{ key: 'agent', label: 'Agent', icon: UserCheck }, { key: 'team', label: 'Team', icon: Users }].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => { setTargetType(t.key); setError(''); }}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                        targetType === t.key ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/60 hover:bg-brand-lilac/30'
                      }`}
                    >
                      <Icon size={13} /> {t.label}
                    </button>
                  );
                })}
              </div>

              {targetType === 'agent' ? (
                <select value={agentId} onChange={(e) => { setAgentId(e.target.value); setError(''); }} className={inputCls}>
                  <option value="">Choose an agent…</option>
                  {teamOptions.map((t) => (
                    <optgroup key={t} label={t}>
                      {eligible.filter((a) => a.team === t).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} · {baseLoad[a.id] || 0}/{a.capacity} open{a.status && a.status !== 'Active' ? ` · ${a.status}` : ''}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              ) : (
                <>
                  <select value={team} onChange={(e) => { setTeam(e.target.value); setError(''); }} className={inputCls}>
                    {teamOptions.length === 0 && <option value="">No teams available</option>}
                    {teamOptions.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <p className="mt-1.5 text-[11px] text-brand-ink/50">
                    Leads are spread across the team's agents, always favouring the lightest workload.
                  </p>
                </>
              )}

              {overCap && (
                <p className="mt-2 flex items-start gap-1.5 text-[11px] font-semibold text-amber-600">
                  <AlertCircle size={12} className="mt-0.5 shrink-0" />
                  {selectedAgent.name} would have {projected} open leads against a capacity of {selectedAgent.capacity}.
                </p>
              )}
            </div>
          )}

          <div>
            <label className="block">
              <span className={labelCls}>Note (optional)</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="Reason for this change…"
                className={`${inputCls} resize-none`}
              />
            </label>
          </div>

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
          <button
            type="submit"
            className={`rounded-full px-5 py-2 text-xs font-semibold text-white hover:-translate-y-0.5 ${
              isUnassign
                ? 'bg-rose-500 shadow-sm hover:bg-rose-600'
                : 'bg-gradient-to-r from-brand-magenta to-brand-purple shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)]'
            }`}
          >
            Confirm {action}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD DRAWER (View — with assignment timeline)
   ═══════════════════════════════════════════════════════════════ */
function LeadDrawer({ lead: l, agent, entries, onClose, onEdit }) {
  useLockBodyScroll();
  useEscape(onClose);
  const assigned = isAssigned(l);

  return (
    <div role="dialog" aria-modal="true" aria-label="Lead details" className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/40 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative h-full w-full max-w-lg animate-slide-in-right overflow-y-auto overflow-x-hidden overscroll-contain bg-white shadow-panel">
        <div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-brand-lilac bg-gradient-to-r from-brand-mist to-white px-5 py-4 shadow-sm">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={l.name} size="lg" />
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
            <StatusChip status={l.status} large />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-lilac/60 px-3 py-1.5 text-xs font-bold text-brand-purple">
              <Globe size={12} /> {leadSource(l)}
            </span>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${assigned ? TONES.emerald : TONES.rose}`}>
              {assigned ? <UserCheck size={12} /> : <UserMinus size={12} />} {assigned ? 'Assigned' : 'Unassigned'}
            </span>
          </div>

          <div className="card !p-5 space-y-3">
            <SectionHead icon={Briefcase} title="Lead Information" />
            <div className="grid grid-cols-1 gap-3">
              <InfoRow icon={Phone}     label="Phone"    value={leadPhone(l) || '—'} />
              <InfoRow icon={Mail}      label="Email"    value={leadEmail(l) || '—'} />
              <InfoRow icon={Megaphone} label="Campaign" value={leadCampaign(l) || '—'} />
              <InfoRow icon={Tag}       label="Category" value={leadCategory(l)} />
              <InfoRow icon={MapPin}    label="City"     value={leadCity(l) || '—'} />
              <InfoRow icon={Calendar}  label="Captured" value={formatDate(leadDate(l))} />
            </div>
          </div>

          <div className="card !p-5 space-y-3">
            <SectionHead icon={UserCheck} title="Current Assignment" />
            <div className="grid grid-cols-1 gap-3">
              <InfoRow icon={UserCheck} label="Assigned To" value={assigned ? l.assignedAgent : 'Unassigned'} />
              <InfoRow icon={Users}     label="Team"        value={agent?.team || '—'} />
              <InfoRow icon={Clock}     label="Assigned At" value={l.assignedAt ? formatDateTime(l.assignedAt) : '—'} />
              <InfoRow icon={Gauge}     label="Agent Cap."  value={agent ? `${agent.capacity} leads` : '—'} />
            </div>
          </div>

          <div className="card !p-5">
            <SectionHead icon={History} title="Assignment History" />
            {entries.length === 0 ? (
              <p className="mt-3 rounded-xl border border-brand-lilac/60 bg-brand-mist/40 p-3 text-center text-xs text-brand-ink/50">
                No assignment changes recorded for this lead yet.
              </p>
            ) : (
              <ol className="mt-3 space-y-3 border-l-2 border-brand-lilac/70 pl-4">
                {entries.map((h) => {
                  const meta = ACTIONS[h.action] || ACTIONS.Assign;
                  return (
                    <li key={h.id} className="relative">
                      <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white bg-gradient-to-br from-brand-magenta to-brand-purple" />
                      <p className="text-xs font-semibold text-brand-ink">
                        <span className={`mr-1.5 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES[meta.tone]}`}>{h.action}</span>
                        {h.from} <span className="text-brand-magenta">→</span> {h.to}
                      </p>
                      <p className="text-[11px] text-brand-ink/50">
                        {formatDateTime(h.at)} · by {h.by} · {h.method}
                      </p>
                      {h.note && <p className="mt-0.5 text-[11px] italic text-brand-ink/60">“{h.note}”</p>}
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onEdit} className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple py-2.5 text-xs font-semibold text-white shadow-card hover:brightness-110">
              <Pencil size={13} /> Edit Assignment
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

/* ═══════════════════════════════════════════════════════════════
   AGENT WORKLOAD DRAWER
   ═══════════════════════════════════════════════════════════════ */
function AgentDrawer({ agent: a, stats, agentLeads, unassignedCount, onClose, onLeads, onTransfer, onAssignN }) {
  useLockBodyScroll();
  useEscape(onClose);

  const s = stats || { total: 0, open: 0, byStatus: {} };
  const meta = workloadMeta(s.open, a.capacity);
  const room = Math.max(0, a.capacity - s.open);
  const [count, setCount] = useState(Math.min(unassignedCount, room));

  useEffect(() => {
    setCount((c) => Math.min(c, unassignedCount));
  }, [unassignedCount]);

  const statusEntries = Object.entries(s.byStatus);

  return (
    <div role="dialog" aria-modal="true" aria-label="Agent workload" className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/40 backdrop-blur-sm">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative h-full w-full max-w-lg animate-slide-in-right overflow-y-auto overflow-x-hidden overscroll-contain bg-white shadow-panel">
        <div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-brand-lilac bg-gradient-to-r from-brand-mist to-white px-5 py-4 shadow-sm">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={a.name} size="lg" />
            <div className="min-w-0">
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">{a.team}</p>
              <h3 className="truncate font-display text-base font-bold text-brand-ink">{a.name}</h3>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-brand-ink/50 hover:bg-brand-lilac" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${TONES[agentStatusTone(a.status)]}`}>{a.status || 'Offline'}</span>
            <span className={`inline-flex rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${TONES[meta.tone]}`}>{meta.label} · {meta.pct}%</span>
          </div>

          <div className="card !p-5 space-y-3">
            <SectionHead icon={Gauge} title="Workload" />
            <WorkloadBar open={s.open} capacity={a.capacity} tone={meta.tone} />
            <div className="grid grid-cols-3 gap-2 text-center">
              <MiniMetric label="Assigned" value={s.total} />
              <MiniMetric label="Open" value={s.open} />
              <MiniMetric label="Room left" value={room} />
            </div>
            {statusEntries.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {statusEntries.map(([status, n]) => (
                  <span key={status} className={`rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${TONES[STATUS_TONES[status] || 'slate']}`}>
                    {status} · {n}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="card !p-5 space-y-3">
            <SectionHead icon={UserPlus} title="Assign Unassigned Leads" />
            <p className="text-xs text-brand-ink/60">
              {unassignedCount} unassigned lead{unassignedCount === 1 ? '' : 's'} available.
              {room > 0 ? ` ${String(a.name).split(' ')[0]} has room for ${room} more.` : ' This agent is at capacity.'}
            </p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={unassignedCount}
                value={count}
                onChange={(e) => setCount(Math.max(0, Math.min(unassignedCount, Number(e.target.value) || 0)))}
                className="w-24 rounded-xl border border-brand-lilac bg-white px-3 py-2 text-sm text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
              />
              <button
                type="button"
                disabled={count < 1}
                onClick={() => onAssignN(count)}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-40"
              >
                <UserPlus size={12} /> Assign {count || ''} lead{count === 1 ? '' : 's'}
              </button>
            </div>
          </div>

          <div className="card !p-5">
            <div className="flex items-center justify-between">
              <SectionHead icon={Layers} title="Assigned Leads" />
              <span className="font-mono text-[10px] text-brand-ink/50">{agentLeads.length} total</span>
            </div>
            {agentLeads.length === 0 ? (
              <p className="mt-3 rounded-xl border border-brand-lilac/60 bg-brand-mist/40 p-3 text-center text-xs text-brand-ink/50">
                No leads assigned yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {agentLeads.slice(0, 6).map((l) => (
                  <div key={l.id} className="flex items-center gap-3 rounded-lg border border-brand-lilac/60 p-2.5">
                    <Avatar name={l.name} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-brand-ink">{l.name}</p>
                      <p className="truncate text-xs text-brand-ink/50">{leadPhone(l) || '—'}</p>
                    </div>
                    <StatusChip status={l.status} />
                  </div>
                ))}
                {agentLeads.length > 6 && (
                  <p className="text-center text-[11px] text-brand-ink/50">+{agentLeads.length - 6} more</p>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={onLeads} className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple py-2.5 text-xs font-semibold text-white shadow-card hover:brightness-110">
              <Eye size={13} className="shrink-0" /> <span className="truncate">View Leads</span>
            </button>
            <button
              type="button"
              onClick={onTransfer}
              disabled={s.open === 0}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 py-2.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ArrowLeftRight size={13} className="shrink-0" /> <span className="truncate">Transfer All</span>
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

/* ═══════════════════════════════════════════════════════════════
   SMALL SHARED PIECES
   ═══════════════════════════════════════════════════════════════ */
const AVATAR_SIZES = {
  xs: 'h-5 w-5 rounded-full text-[8px]',
  sm: 'h-9 w-9 rounded-xl text-[11px]',
  md: 'h-12 w-12 rounded-xl text-sm',
  lg: 'h-11 w-11 rounded-xl text-sm',
};

function Avatar({ name, size = 'md' }) {
  return (
    <span className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-brand-magenta to-brand-purple font-bold text-white shadow-sm ${AVATAR_SIZES[size]}`}>
      {initials(name)}
    </span>
  );
}

function StatusChip({ status, large = false }) {
  const s = status || 'Fresh';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full font-bold uppercase ring-1 ${TONES[STATUS_TONES[s] || 'slate']} ${large ? 'h-8 w-32 text-xs' : 'h-7 w-24 text-[10px]'}`}>
      {s}
    </span>
  );
}

function OwnerChip({ lead, agent }) {
  if (!isAssigned(lead)) {
    return (
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${TONES.rose}`}>
        <UserMinus size={11} /> Unassigned
      </span>
    );
  }
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar name={lead.assignedAgent} size="xs" />
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-brand-ink">{lead.assignedAgent}</p>
        {agent?.team && <p className="truncate text-[10px] text-brand-ink/50">{agent.team}</p>}
      </div>
    </div>
  );
}

function WorkloadBar({ open, capacity, tone }) {
  const pct = capacity > 0 ? Math.min(100, Math.round((open / capacity) * 100)) : 0;
  return (
    <div>
      <div className="h-2 overflow-hidden rounded-full bg-brand-lilac">
        <div className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${BAR_COLORS[tone] || BAR_COLORS.purple}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-right font-mono text-[10px] text-brand-ink/60">{open} / {capacity} open</p>
    </div>
  );
}

function MiniMetric({ label, value }) {
  return (
    <div className="rounded-lg border border-brand-lilac/60 bg-white px-1.5 py-2">
      <p className="font-display text-sm font-bold tabular-nums text-brand-ink">{value}</p>
      <p className="font-mono text-[9px] uppercase tracking-wide text-brand-ink/50">{label}</p>
    </div>
  );
}

function SectionHead({ icon: Icon, title }) {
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

function Pager({ page, totalPages, setPage, start, end, total, noun }) {
  const btn =
    'flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 transition-all hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-lilac bg-white px-4 py-3 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.15)]">
      <p className="text-xs text-brand-ink/60">
        Showing <span className="font-bold text-brand-ink">{start + 1}–{end}</span> of{' '}
        <span className="font-bold text-brand-magenta">{total}</span> {noun}
      </p>

      {totalPages > 1 && (
        <nav aria-label="Pagination" className="flex items-center gap-1">
          <button type="button" onClick={() => setPage(1)} disabled={page === 1} aria-label="First page" className={btn}><ChevronsLeft size={14} /></button>
          <button type="button" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} aria-label="Previous page" className={btn}><ChevronLeft size={14} /></button>

          {getPageNumbers(page, totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`dots-${i}`} className="px-1.5 text-xs font-bold text-brand-ink/40">…</span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => setPage(p)}
                aria-current={p === page ? 'page' : undefined}
                className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-bold transition-all ${
                  p === page
                    ? 'bg-gradient-to-r from-brand-magenta to-brand-purple text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)]'
                    : 'border border-brand-lilac bg-white text-brand-ink/70 hover:border-brand-magenta/40 hover:text-brand-magenta'
                }`}
              >
                {p}
              </button>
            )
          )}

          <button type="button" onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page === totalPages} aria-label="Next page" className={btn}><ChevronRight size={14} /></button>
          <button type="button" onClick={() => setPage(totalPages)} disabled={page === totalPages} aria-label="Last page" className={btn}><ChevronsRight size={14} /></button>
        </nav>
      )}
    </div>
  );
}

function ConfirmDialog({ title, message, confirmLabel, onCancel, onConfirm }) {
  useLockBodyScroll();
  useEscape(onCancel);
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
   LEAF COMPONENTS (same as LMInbox)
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

const EmptyState = memo(function EmptyState({ icon: Icon = MessageSquare, message, hint }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-lilac text-brand-magenta">
        <Icon size={22} />
      </span>
      <p className="font-display text-base font-semibold text-brand-ink">{message}</p>
      {hint && <p className="max-w-sm text-sm text-brand-ink/50">{hint}</p>}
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