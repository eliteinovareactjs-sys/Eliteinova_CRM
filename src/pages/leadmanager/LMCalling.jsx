// src/pages/leadmanager/LMCalling.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X, Globe, Megaphone,
  Phone, PhoneCall, PhoneIncoming, PhoneOutgoing, PhoneMissed, PhoneOff, PhoneForwarded,
  Mail, Filter, CheckCircle2, AlertCircle, Building2, Users, Eye, Grid3x3, List, Clock,
  Calendar, Activity, Pencil, Mic, MicOff, Volume2, VolumeX, PauseCircle, PlayCircle,
  Grid3x3 as DialIcon, Delete as BackspaceIcon, ThumbsUp, ThumbsDown, Info,
  MoreHorizontal, History, ListChecks, MessageSquare, Tag, Zap,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { CALLS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const PAGE_SIZE_OPTIONS = [10, 25, 50];
const CAMPAIGN_STATUSES = ['Fresh', 'Follow Up', 'Missed'];
const ALL_STATUSES = ['Fresh', 'Follow Up', 'Qualified', 'Won', 'Lost', 'Missed'];

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');

const VIEWS = [
  { key: 'all',         label: 'Call Lead',        icon: PhoneCall,     subtitle: 'Click-to-call any lead straight from its profile' },
  { key: 'inbound',     label: 'Inbound Calls',    icon: PhoneIncoming, subtitle: 'Every call received from leads and customers' },
  { key: 'outbound',    label: 'Outbound Calls',   icon: PhoneOutgoing, subtitle: 'Every call your team placed to leads' },
  { key: 'missed',      label: 'Missed Calls',     icon: PhoneMissed,   subtitle: 'Missed calls waiting for a callback' },
  { key: 'history',     label: 'Call History',     icon: History,       subtitle: 'The complete call log across all directions' },
  { key: 'disposition', label: 'Call Disposition', icon: ListChecks,    subtitle: 'Review outcomes and finish pending dispositions' },
];
const CALL_VIEWS = ['inbound', 'outbound', 'missed', 'history'];

/* Call outcomes. leadStatus = status the lead moves to; onlyFresh = only when still Fresh */
const DISPOSITIONS = [
  { key: 'Connected',             icon: PhoneCall,      tone: 'emerald', leadStatus: 'Follow Up', onlyFresh: true },
  { key: 'No Answer',             icon: PhoneOff,       tone: 'slate' },
  { key: 'Busy',                  icon: Clock,          tone: 'amber' },
  { key: 'Call Back',             icon: PhoneForwarded, tone: 'blue',    leadStatus: 'Follow Up', needsCallback: true },
  { key: 'Interested',            icon: ThumbsUp,       tone: 'emerald', leadStatus: 'Qualified' },
  { key: 'Not Interested',        icon: ThumbsDown,     tone: 'rose',    leadStatus: 'Lost' },
  { key: 'Wrong Number',          icon: AlertCircle,    tone: 'slate',   leadStatus: 'Lost' },
  { key: 'Follow-up Required',    icon: Calendar,       tone: 'amber',   leadStatus: 'Follow Up', needsCallback: true },
  { key: 'Information Requested', icon: Info,           tone: 'blue',    leadStatus: 'Follow Up' },
  { key: 'Converted',             icon: CheckCircle2,   tone: 'emerald', leadStatus: 'Won' },
  { key: 'Other',                 icon: MoreHorizontal, tone: 'slate' },
];
const dispMeta = (key) => DISPOSITIONS.find((d) => d.key === key);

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
  slate: 'from-slate-400 to-slate-300',
  blue: 'from-blue-500 to-blue-400',
};

const LEAD_GRID =
  'grid items-center gap-4 grid-cols-[minmax(0,1.8fr)_minmax(0,1.2fr)_minmax(0,1.6fr)_104px_200px]';
const CALL_GRID =
  'grid items-center gap-4 grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)_minmax(0,1.4fr)_80px_120px_220px]';

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadSource = (l) => l.leadSource || 'Unknown';
const leadCampaign = (l) => l.campaign || '';
const initials = (name) =>
  String(name || '?').split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase();
const phoneKey = (p) => String(p ?? '').replace(/\D/g, '').slice(-10);

const toTime = (d) => {
  if (!d) return NaN;
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? NaN : t;
};
const formatDateTime = (d) => {
  const t = toTime(d);
  return Number.isNaN(t)
    ? '—'
    : new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};
const formatDur = (sec) => {
  const s = Math.max(0, Math.round(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const parseDuration = (d) => {
  if (typeof d === 'number') return d;
  if (!d) return 0;
  const [m, s] = String(d).split(':').map(Number);
  return (m || 0) * 60 + (s || 0);
};
const toLocalInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const defaultCallbackValue = () => {
  const d = new Date(Date.now() + 86400000);
  d.setHours(10, 0, 0, 0);
  return toLocalInput(d);
};

const isPending = (c) => !c.disposition && c.status !== 'missed';

const normalizeCall = (c) => {
  const status = c.status || 'connected';
  return {
    id: c.id,
    leadId: c.leadId ?? null,
    name: c.customer || c.name || 'Unknown caller',
    phone: c.mobile || c.phone || '',
    type: c.type === 'outbound' ? 'outbound' : 'inbound',
    status,
    duration: parseDuration(c.duration),
    agent: c.agent || '—',
    disposition: c.disposition || (status === 'connected' ? 'Connected' : status === 'missed' ? null : 'No Answer'),
    notes: c.notes || '',
    at: c.at ?? c.date ?? c.createdAt ?? null,
    calledBack: !!c.calledBack,
    method: c.method || (c.type === 'outbound' ? 'Outbound' : 'Inbound'),
  };
};

const buildLeads = (websiteId) =>
  (LEADS || [])
    .filter((l) => (l.websiteId ?? l.projectId) === websiteId)
    .map((l) => ({ ...l, status: l.status || 'Fresh', callbackAt: l.callbackAt || null }));

const buildCalls = (websiteId) =>
  (CALLS || [])
    .filter((c) => (c.projectId ?? c.websiteId) === websiteId)
    .map(normalizeCall);

/* Ref-counted scroll lock so stacked overlays never leave the page locked */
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

function useEscape(handler) {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') ref.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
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
export default function LMCalling({ view: initialView = 'all' }) {
  const { activeWebsiteId, activeWebsite, user } = useAuth();
  const actor = user?.name || 'Agent';

  const [leads, setLeads] = useState(() => buildLeads(activeWebsiteId));
  const [calls, setCalls] = useState(() => buildCalls(activeWebsiteId));

  const [activeView, setActiveView] = useState(initialView);
  const [viewMode, setViewMode] = useState('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [callFilter, setCallFilter] = useState('all');
  const [agentFilter, setAgentFilter] = useState('all');
  const [dispositionFilter, setDispositionFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);

  const [viewingId, setViewingId] = useState(null);
  const [dialCtx, setDialCtx] = useState(null);
  const [campaign, setCampaign] = useState(null);
  const [showDialPad, setShowDialPad] = useState(false);
  const [showCampaign, setShowCampaign] = useState(false);
  const [dispositionCall, setDispositionCall] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  /* Reset on project change */
  useEffect(() => {
    setLeads(buildLeads(activeWebsiteId));
    setCalls(buildCalls(activeWebsiteId));
    setPage(1);
    setDialCtx(null);
    setCampaign(null);
    setViewingId(null);
    setDispositionCall(null);
    setShowDialPad(false);
    setShowCampaign(false);
    setSearch('');
    setStatusFilter('all');
    setSourceFilter('all');
    setCallFilter('all');
    setAgentFilter('all');
    setDispositionFilter('all');
  }, [activeWebsiteId]);

  useEffect(() => { setActiveView(initialView); }, [initialView]);
  useEffect(() => { setSortBy('newest'); }, [isCallView]);
  useEffect(() => { setPage(1); },
    [activeView, search, statusFilter, sourceFilter, callFilter, agentFilter, dispositionFilter, sortBy, pageSize]);
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const currentView = VIEWS.find((v) => v.key === activeView) || VIEWS[0];
  const ViewIcon = currentView.icon;
  const isCallView = CALL_VIEWS.includes(activeView);

  /* ========== DERIVED DATA ========== */
  const leadByPhone = useMemo(() => {
    const map = {};
    leads.forEach((l) => { const k = phoneKey(leadPhone(l)); if (k) map[k] = l; });
    return map;
  }, [leads]);

  const leadById = useMemo(() => Object.fromEntries(leads.map((l) => [l.id, l])), [leads]);

  const leadOfCall = useCallback(
    (c) => (c.leadId && leadById[c.leadId]) || leadByPhone[phoneKey(c.phone)] || null,
    [leadById, leadByPhone]
  );

  const callsByLead = useMemo(() => {
    const map = {};
    calls.forEach((c) => {
      const l = leadOfCall(c);
      if (!l) return;
      (map[l.id] = map[l.id] || []).push(c);
    });
    Object.values(map).forEach((arr) => arr.sort((a, b) => (toTime(b.at) || 0) - (toTime(a.at) || 0)));
    return map;
  }, [calls, leadOfCall]);

  const scheduledLeads = useMemo(
    () => leads.filter((l) => l.callbackAt).sort((a, b) => toTime(a.callbackAt) - toTime(b.callbackAt)),
    [leads]
  );

  const stats = useMemo(() => {
    const connected = calls.filter((c) => c.status === 'connected');
    return {
      total: calls.length,
      connected: connected.length,
      missed: calls.filter((c) => c.status === 'missed' && !c.calledBack).length,
      callbacks: calls.filter((c) => c.status === 'missed' && !c.calledBack).length + scheduledLeads.length,
      talkMin: Math.round(connected.reduce((s, c) => s + c.duration, 0) / 60),
      pending: calls.filter(isPending).length,
    };
  }, [calls, scheduledLeads]);

  const viewCounts = {
    all: leads.length,
    inbound: calls.filter((c) => c.type === 'inbound').length,
    outbound: calls.filter((c) => c.type === 'outbound').length,
    missed: calls.filter((c) => c.status === 'missed').length,
    history: calls.length,
    disposition: stats.pending,
  };

  const sources = useMemo(() => Array.from(new Set(leads.map(leadSource))).sort(), [leads]);
  const agentNames = useMemo(() => Array.from(new Set(calls.map((c) => c.agent).filter((a) => a && a !== '—'))).sort(), [calls]);

  /* ========== FILTERING: LEADS ========== */
  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = leads.filter((l) => {
      if (statusFilter !== 'all' && (l.status || 'Fresh') !== statusFilter) return false;
      if (sourceFilter !== 'all' && leadSource(l) !== sourceFilter) return false;
      const lc = callsByLead[l.id] || [];
      if (callFilter === 'never' && lc.length > 0) return false;
      if (callFilter === 'called' && lc.length === 0) return false;
      if (callFilter === 'callback' && !l.callbackAt) return false;
      if (!q) return true;
      return [l.name, leadPhone(l), leadEmail(l), leadCampaign(l), leadSource(l)]
        .some((v) => String(v ?? '').toLowerCase().includes(q));
    });
    const sorted = [...rows];
    if (sortBy === 'name') sorted.sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
    else if (sortBy === 'source') sorted.sort((a, b) => leadSource(a).localeCompare(leadSource(b)));
    else if (sortBy === 'callback') sorted.sort((a, b) => (toTime(a.callbackAt) || Infinity) - (toTime(b.callbackAt) || Infinity));
    return sorted;
  }, [leads, search, statusFilter, sourceFilter, callFilter, sortBy, callsByLead]);

  /* ========== FILTERING: CALLS ========== */
  const filteredCalls = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = calls.filter((c) => {
      if (activeView === 'inbound' && c.type !== 'inbound') return false;
      if (activeView === 'outbound' && c.type !== 'outbound') return false;
      if (activeView === 'missed' && c.status !== 'missed') return false;
      if (agentFilter !== 'all' && c.agent !== agentFilter) return false;
      if (dispositionFilter !== 'all') {
        if (dispositionFilter === 'Pending') { if (!isPending(c)) return false; }
        else if (c.disposition !== dispositionFilter) return false;
      }
      if (!q) return true;
      return [c.name, c.phone, c.agent, c.disposition, c.notes, c.method]
        .some((v) => String(v ?? '').toLowerCase().includes(q));
    });
    const sorted = [...rows];
    if (sortBy === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'longest') sorted.sort((a, b) => b.duration - a.duration);
    else sorted.sort((a, b) => (toTime(b.at) || 0) - (toTime(a.at) || 0));
    return sorted;
  }, [calls, activeView, search, agentFilter, dispositionFilter, sortBy]);

  const activeList = isCallView ? filteredCalls : filteredLeads;
  const totalPages = Math.max(1, Math.ceil(activeList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const endIdx = Math.min(safePage * pageSize, activeList.length);
  const pageRows = activeList.slice(startIdx, startIdx + pageSize);

  /* ========== DISPOSITION BREAKDOWN ========== */
  const breakdown = useMemo(() => {
    const counts = {};
    let pending = 0;
    calls.forEach((c) => {
      if (isPending(c)) pending += 1;
      else if (c.disposition) counts[c.disposition] = (counts[c.disposition] || 0) + 1;
    });
    const rows = Object.entries(counts)
      .map(([key, n]) => ({ key, n, meta: dispMeta(key) }))
      .sort((a, b) => b.n - a.n);
    return { rows, pending, total: calls.length };
  }, [calls]);

  const pendingCalls = useMemo(() => calls.filter(isPending), [calls]);

  /* ========== CALL ACTIONS ========== */
  const openDial = (target, direction = 'outbound', extra = {}) => {
    setViewingId(null);
    setShowDialPad(false);
    setShowCampaign(false);
    setDispositionCall(null);
    setDialCtx({ key: Date.now(), target, direction, ...extra });
  };

  const callLead = (lead) => openDial({ leadId: lead.id, name: lead.name || 'Unnamed lead', phone: leadPhone(lead) });

  const callBack = (call) => {
    const lead = leadOfCall(call);
    openDial(
      { leadId: lead?.id || null, name: lead?.name || call.name, phone: call.phone },
      'outbound',
      { callbackOfId: call.id, method: 'Callback' }
    );
  };

  const callbackLead = (lead) =>
    openDial({ leadId: lead.id, name: lead.name, phone: leadPhone(lead) }, 'outbound', { method: 'Callback' });

  const startCampaign = (queue, label) => {
    if (queue.length === 0) return;
    setCampaign({ queue, index: 0, label });
    openDial(
      { leadId: queue[0].id, name: queue[0].name, phone: leadPhone(queue[0]) },
      'outbound',
      { method: 'Campaign' }
    );
  };

  /* Called by the call modal the moment a call finishes — logs it and returns its id */
  const handleCallEnded = ({ status, duration }) => {
    const ctx = dialCtx;
    const id = `CALL-${Date.now()}`;
    const now = new Date().toISOString();
    const rec = {
      id,
      leadId: ctx.target.leadId,
      name: ctx.target.name,
      phone: ctx.target.phone,
      type: ctx.direction,
      status,
      duration,
      agent: actor,
      disposition: null,
      notes: '',
      at: now,
      calledBack: false,
      method: ctx.method || (ctx.direction === 'inbound' ? 'Inbound' : 'Click-to-call'),
    };
    setCalls((prev) => {
      const next = ctx.callbackOfId
        ? prev.map((c) => (c.id === ctx.callbackOfId ? { ...c, calledBack: true } : c))
        : prev;
      return [rec, ...next];
    });
    if (status === 'missed') showToast(`Missed call from ${ctx.target.name} logged`, 'error');
    return id;
  };

  const handleSaveDisposition = (callId, { disposition, notes, callbackAt }, goNext = false) => {
    const call = calls.find((c) => c.id === callId);
    const meta = dispMeta(disposition);

    setCalls((prev) => prev.map((c) => (c.id === callId ? { ...c, disposition, notes } : c)));

    const lead = call ? leadOfCall(call) : null;
    if (lead) {
      setLeads((prev) =>
        prev.map((l) => {
          if (l.id !== lead.id) return l;
          const patch = { callbackAt: callbackAt || null, lastDisposition: disposition };
          if (meta?.leadStatus && (!meta.onlyFresh || (l.status || 'Fresh') === 'Fresh')) {
            patch.status = meta.leadStatus;
          }
          return { ...l, ...patch };
        })
      );
    }

    showToast(
      `${disposition} saved${callbackAt ? ` · callback ${formatDateTime(callbackAt)}` : ''}`,
      meta?.tone === 'rose' ? 'error' : 'success'
    );

    if (dispositionCall) { setDispositionCall(null); return; }

    if (goNext && campaign) {
      const nextIdx = campaign.index + 1;
      if (nextIdx < campaign.queue.length) {
        const nextLead = campaign.queue[nextIdx];
        setCampaign({ ...campaign, index: nextIdx });
        setDialCtx({
          key: Date.now(),
          target: { leadId: nextLead.id, name: nextLead.name, phone: leadPhone(nextLead) },
          direction: 'outbound',
          method: 'Campaign',
        });
        return;
      }
      showToast('Campaign queue complete');
    }
    setDialCtx(null);
    setCampaign(null);
  };

  const closeDial = () => { setDialCtx(null); setCampaign(null); };

  const clearFilters = () => {
    setSearch(''); setStatusFilter('all'); setSourceFilter('all'); setCallFilter('all');
    setAgentFilter('all'); setDispositionFilter('all');
  };
  const filtersActive = isCallView
    ? search || agentFilter !== 'all' || dispositionFilter !== 'all'
    : search || statusFilter !== 'all' || sourceFilter !== 'all' || callFilter !== 'all';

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Calling</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Phone size={13} className="text-brand-magenta" />
              {activeView === 'all' ? 'Convert every interaction into a CRM activity' : currentView.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDialPad(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink shadow-sm transition-all hover:border-brand-magenta/40 hover:text-brand-magenta"
            >
              <DialIcon size={13} /> Dial Pad
            </button>
            <button
              type="button"
              onClick={() => setShowCampaign(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5"
            >
              <Megaphone size={13} /> Campaign Calling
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
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Calling Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {stats.pending} call{stats.pending === 1 ? '' : 's'} awaiting disposition
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Phone}          label="Total Calls"       value={stats.total}     color="purple" />
            <StatCard icon={PhoneCall}      label="Connected"         value={stats.connected} color="emerald" />
            <StatCard icon={PhoneMissed}    label="Missed (No Callback)" value={stats.missed} color="rose" />
            <StatCard icon={PhoneForwarded} label="Callbacks Pending" value={stats.callbacks} color="amber" />
            <StatCard icon={Clock}          label="Talk Time (min)"   value={stats.talkMin}   color="purple" />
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

            {activeView === 'all' && (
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

        {/* SCHEDULED CALLBACKS */}
        {activeView === 'all' && scheduledLeads.length > 0 && (
          <Panel title="Scheduled Callbacks" subtitle={`${scheduledLeads.length} callback${scheduledLeads.length === 1 ? '' : 's'} booked`} icon={PhoneForwarded}>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4">
              {scheduledLeads.slice(0, 4).map((l) => {
                const overdue = toTime(l.callbackAt) <= Date.now();
                return (
                  <div key={l.id} className={`flex items-center gap-3 rounded-xl border-2 bg-white p-3 ${overdue ? 'border-rose-200' : 'border-brand-lilac/70'}`}>
                    <Avatar name={l.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-brand-ink">{l.name}</p>
                      <p className={`truncate text-[10px] font-semibold ${overdue ? 'text-rose-600' : 'text-brand-ink/50'}`}>
                        {overdue ? 'Overdue · ' : ''}{formatDateTime(l.callbackAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => callbackLead(l)}
                      title="Call now"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-card hover:brightness-110"
                    >
                      <Phone size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          </Panel>
        )}

        {/* ============ CALL LEAD ============ */}
        {activeView === 'all' && (
          <Panel title="Call Lead" subtitle={`${filteredLeads.length} lead${filteredLeads.length === 1 ? '' : 's'} ready to call`} icon={PhoneCall}>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <SearchBox value={search} onChange={setSearch} placeholder="Search name, phone, email or campaign" />

              <SelectBox icon={Activity} value={statusFilter} onChange={setStatusFilter} label="Status">
                <option value="all">All statuses</option>
                {ALL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectBox>

              <SelectBox icon={Filter} value={sourceFilter} onChange={setSourceFilter} label="Source">
                <option value="all">All sources</option>
                {sources.map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectBox>

              <SelectBox icon={Phone} value={callFilter} onChange={setCallFilter} label="Call status">
                <option value="all">All leads</option>
                <option value="never">Never called</option>
                <option value="called">Already called</option>
                <option value="callback">Callback scheduled</option>
              </SelectBox>

              <SelectBox value={sortBy} onChange={setSortBy} label="Sort">
                <option value="newest">Default order</option>
                <option value="name">Name A–Z</option>
                <option value="source">Source</option>
                <option value="callback">Callback soonest</option>
              </SelectBox>

              <SelectBox icon={List} value={String(pageSize)} onChange={(v) => setPageSize(Number(v))} label="Rows per page">
                {PAGE_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{n} rows</option>)}
              </SelectBox>

              {filtersActive && <ClearButton onClick={clearFilters} />}
            </div>

            {filteredLeads.length === 0 ? (
              <EmptyState icon={PhoneCall} message={filtersActive ? 'No leads match your filters' : 'No leads to call yet'} hint="Leads will appear here as they are captured." />
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {pageRows.map((l) => (
                  <LeadCard
                    key={l.id}
                    lead={l}
                    lastCall={callsByLead[l.id]?.[0]}
                    onCall={() => callLead(l)}
                    onView={() => setViewingId(l.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-brand-lilac/70 bg-white">
                <div className={`${LEAD_GRID} border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50`}>
                  <span>Lead</span>
                  <span>Source</span>
                  <span>Last Call</span>
                  <span>Status</span>
                  <span className="text-right">Actions</span>
                </div>
                {pageRows.map((l) => (
                  <LeadRow
                    key={l.id}
                    lead={l}
                    lastCall={callsByLead[l.id]?.[0]}
                    onCall={() => callLead(l)}
                    onView={() => setViewingId(l.id)}
                  />
                ))}
              </div>
            )}

            {filteredLeads.length > 0 && (
              <Pager page={safePage} totalPages={totalPages} setPage={setPage} start={startIdx} end={endIdx} total={filteredLeads.length} noun="leads" />
            )}
          </Panel>
        )}

        {/* ============ CALL LOGS ============ */}
        {isCallView && (
          <Panel title={currentView.label} subtitle={`${filteredCalls.length} call${filteredCalls.length === 1 ? '' : 's'}`} icon={ViewIcon}>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <SearchBox value={search} onChange={setSearch} placeholder="Search name, number, agent or notes" />

              <SelectBox icon={Users} value={agentFilter} onChange={setAgentFilter} label="Agent">
                <option value="all">All agents</option>
                {agentNames.map((a) => <option key={a} value={a}>{a}</option>)}
              </SelectBox>

              <SelectBox icon={ListChecks} value={dispositionFilter} onChange={setDispositionFilter} label="Disposition">
                <option value="all">All dispositions</option>
                <option value="Pending">Pending disposition</option>
                {DISPOSITIONS.map((d) => <option key={d.key} value={d.key}>{d.key}</option>)}
              </SelectBox>

              <SelectBox value={sortBy} onChange={setSortBy} label="Sort">
                <option value="newest">Newest first</option>
                <option value="longest">Longest call</option>
                <option value="name">Name A–Z</option>
              </SelectBox>

              <SelectBox icon={List} value={String(pageSize)} onChange={(v) => setPageSize(Number(v))} label="Rows per page">
                {PAGE_SIZE_OPTIONS.map((n) => <option key={n} value={n}>{n} rows</option>)}
              </SelectBox>

              {filtersActive && <ClearButton onClick={clearFilters} />}
            </div>

            {filteredCalls.length === 0 ? (
              <EmptyState
                icon={ViewIcon}
                message={filtersActive ? 'No calls match your filters' : `No ${currentView.label.toLowerCase()} yet`}
                hint="Calls appear here as soon as they are placed or received."
              />
            ) : (
              <div className="overflow-hidden rounded-xl border border-brand-lilac/70 bg-white">
                <div className={`${CALL_GRID} border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50`}>
                  <span>Contact</span>
                  <span>Agent</span>
                  <span>Disposition</span>
                  <span>Duration</span>
                  <span>When</span>
                  <span className="text-right">Actions</span>
                </div>
                {pageRows.map((c) => (
                  <CallRow
                    key={c.id}
                    call={c}
                    lead={leadOfCall(c)}
                    onCall={() => callBack(c)}
                    onDisposition={() => setDispositionCall(c)}
                    onView={(lead) => setViewingId(lead.id)}
                  />
                ))}
              </div>
            )}

            {filteredCalls.length > 0 && (
              <Pager page={safePage} totalPages={totalPages} setPage={setPage} start={startIdx} end={endIdx} total={filteredCalls.length} noun="calls" />
            )}
          </Panel>
        )}

        {/* ============ DISPOSITION ============ */}
        {activeView === 'disposition' && (
          <>
            <Panel title="Disposition Breakdown" subtitle="Select an outcome to see the matching calls" icon={ListChecks}>
              {breakdown.rows.length === 0 && breakdown.pending === 0 ? (
                <EmptyState icon={ListChecks} message="No call outcomes recorded yet" hint="Dispositions you save after each call are summarised here." />
              ) : (
                <div className="space-y-2.5">
                  {breakdown.rows.map(({ key, n, meta }) => {
                    const Icon = meta?.icon || MoreHorizontal;
                    const tone = meta?.tone || 'slate';
                    const pct = breakdown.total ? Math.round((n / breakdown.total) * 100) : 0;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => { setDispositionFilter(key); setActiveView('history'); }}
                        className="group flex w-full items-center gap-3 rounded-xl border border-brand-lilac/70 bg-white p-3 text-left transition-all hover:border-brand-magenta/40 hover:shadow-sm"
                      >
                        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ${TONES[tone]}`}>
                          <Icon size={15} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="font-semibold text-brand-ink">{key}</span>
                            <span className="font-mono text-brand-ink/60">{n} · {pct}%</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-brand-lilac">
                            <div className={`h-full rounded-full bg-gradient-to-r ${BAR_COLORS[tone]}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </Panel>

            <Panel title="Pending Dispositions" subtitle={`${pendingCalls.length} call${pendingCalls.length === 1 ? '' : 's'} need an outcome`} icon={Clock}>
              {pendingCalls.length === 0 ? (
                <EmptyState icon={CheckCircle2} message="All caught up" hint="Every completed call has a disposition." />
              ) : (
                <div className="space-y-2">
                  {pendingCalls.map((c) => (
                    <div key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-amber-200 bg-white px-4 py-3 sm:flex-nowrap">
                      <CallIcon call={c} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-brand-ink">{c.name}</p>
                        <p className="truncate text-xs text-brand-ink/50">{c.phone} · {formatDur(c.duration)} · {formatDateTime(c.at)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDispositionCall(c)}
                        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-magenta to-brand-purple px-3 text-[11px] font-semibold text-white shadow-card hover:brightness-110"
                      >
                        <Pencil size={12} /> Set Disposition
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </>
        )}

        {/* MODALS & DRAWERS */}
        {viewingLead && (
          <LeadDrawer
            lead={viewingLead}
            timeline={callsByLead[viewingLead.id] || []}
            onClose={() => setViewingId(null)}
            onCall={() => callLead(viewingLead)}
            onDisposition={(c) => { setViewingId(null); setDispositionCall(c); }}
          />
        )}

        {showDialPad && (
          <DialPadModal
            leads={leads}
            leadByPhone={leadByPhone}
            onClose={() => setShowDialPad(false)}
            onDial={(target, direction) => openDial(target, direction, { method: direction === 'inbound' ? 'Inbound' : 'Dial pad' })}
          />
        )}

        {showCampaign && (
          <CampaignDialer
            leads={leads}
            onClose={() => setShowCampaign(false)}
            onStart={(queue, label) => { setShowCampaign(false); startCampaign(queue, label); }}
          />
        )}

        {dialCtx && (
          <CallModal
            key={dialCtx.key}
            target={dialCtx.target}
            direction={dialCtx.direction}
            queueInfo={campaign ? { index: campaign.index, total: campaign.queue.length, label: campaign.label } : null}
            onEnd={handleCallEnded}
            onSaveDisposition={handleSaveDisposition}
            onClose={closeDial}
          />
        )}

        {dispositionCall && (
          <DispositionModal
            call={dispositionCall}
            onClose={() => setDispositionCall(null)}
            onSave={(data) => handleSaveDisposition(dispositionCall.id, data)}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD ROW & CARD
   ═══════════════════════════════════════════════════════════════ */
function LastCallInfo({ lead, lastCall }) {
  if (!lastCall) {
    return (
      <div>
        <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${TONES.slate}`}>Never called</span>
        {lead.callbackAt && <p className="mt-1 text-[10px] font-semibold text-amber-600">Callback {formatDateTime(lead.callbackAt)}</p>}
      </div>
    );
  }
  return (
    <div className="min-w-0">
      <DispositionChip call={lastCall} />
      <p className="mt-1 truncate text-[10px] text-brand-ink/50">
        {lead.callbackAt ? <span className="font-semibold text-amber-600">Callback {formatDateTime(lead.callbackAt)}</span> : formatDateTime(lastCall.at)}
      </p>
    </div>
  );
}

function LeadRow({ lead: l, lastCall, onCall, onView }) {
  return (
    <div className={`${LEAD_GRID} border-b border-brand-lilac/50 px-4 py-3 text-xs transition-colors last:border-b-0 hover:bg-brand-mist/50`}>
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
        <p className="truncate text-[11px] text-brand-ink/50">{leadCampaign(l) || '—'}</p>
      </div>

      <LastCallInfo lead={l} lastCall={lastCall} />

      <div className="pr-1"><StatusChip status={l.status} fullWidth /></div>

      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onCall}
          disabled={!leadPhone(l)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 px-3 text-[11px] font-semibold text-white shadow-card transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Phone size={12} /> Call
        </button>
        <button
          type="button"
          onClick={onView}
          title="View profile & activity"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-lilac bg-white px-3 text-[11px] font-semibold text-brand-ink/70 transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta"
        >
          <Eye size={12} /> View
        </button>
      </div>
    </div>
  );
}

function LeadCard({ lead: l, lastCall, onCall, onView }) {
  return (
    <div className="group relative flex flex-col rounded-2xl border-2 border-brand-lilac/80 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:border-brand-magenta/50 hover:shadow-[0_20px_45px_-15px_rgba(227,28,121,0.25)]">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 rounded-t-2xl bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />
      <div className="relative flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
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
        </div>

        <div className="mt-3 rounded-xl border border-brand-lilac/60 bg-brand-mist/40 px-3 py-2">
          <p className="mb-1 font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">Last call</p>
          <LastCallInfo lead={l} lastCall={lastCall} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onView} className="flex items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white px-2 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta">
            <Eye size={12} /> Activity
          </button>
          <button
            type="button"
            onClick={onCall}
            disabled={!leadPhone(l)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-2 py-2 text-xs font-semibold text-white shadow-card hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Phone size={12} /> Call Now
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CALL ROW
   ═══════════════════════════════════════════════════════════════ */
function CallRow({ call: c, lead, onCall, onDisposition, onView }) {
  const needsCallback = c.status === 'missed' && !c.calledBack;
  return (
    <div className={`${CALL_GRID} border-b border-brand-lilac/50 px-4 py-3 text-xs transition-colors last:border-b-0 hover:bg-brand-mist/50 ${needsCallback ? 'bg-rose-50/40' : ''}`}>
      <div className="flex min-w-0 items-center gap-3">
        <CallIcon call={c} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-brand-ink">{c.name}</p>
          <p className="truncate text-[11px] text-brand-ink/50">{c.phone || '—'} · {c.method}</p>
        </div>
      </div>

      <p className="truncate font-medium text-brand-ink/70">{c.agent}</p>

      <div className="min-w-0">
        <DispositionChip call={c} />
        {needsCallback && <p className="mt-1 text-[10px] font-semibold text-rose-600">Callback pending</p>}
        {c.status === 'missed' && c.calledBack && <p className="mt-1 text-[10px] font-semibold text-emerald-600">Called back</p>}
      </div>

      <span className="inline-flex items-center gap-1 font-mono text-brand-ink/70"><Clock size={11} /> {formatDur(c.duration)}</span>

      <span className="text-[11px] text-brand-ink/60">{formatDateTime(c.at)}</span>

      <div className="flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onCall}
          disabled={!c.phone}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-white shadow-card transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 ${
            needsCallback ? 'bg-gradient-to-r from-brand-magenta to-brand-purple' : 'bg-gradient-to-r from-emerald-500 to-emerald-600'
          }`}
          title={needsCallback ? 'Call back' : 'Call again'}
        >
          <Phone size={12} /> {needsCallback ? 'Call Back' : ''}
        </button>
        <button type="button" onClick={onDisposition} title="Set disposition" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta">
          <Pencil size={13} />
        </button>
        <button
          type="button"
          onClick={() => lead && onView(lead)}
          disabled={!lead}
          title={lead ? 'View lead activity' : 'No matching lead'}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-lilac bg-white px-2.5 text-[11px] font-semibold text-brand-ink/70 transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Eye size={12} /> View
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LIVE CALL MODAL (ring → talk → wrap-up with disposition)
   ═══════════════════════════════════════════════════════════════ */
function CallModal({ target, direction, queueInfo, onEnd, onSaveDisposition, onClose }) {
  useLockBodyScroll();

  const [stage, setStage] = useState(direction === 'inbound' ? 'incoming' : 'ringing');
  const [seconds, setSeconds] = useState(0);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [onHold, setOnHold] = useState(false);
  const [callId, setCallId] = useState(null);
  const [outcome, setOutcome] = useState('connected');
  const [talkNotes, setTalkNotes] = useState('');

  /* Closing mid-call still logs the call so nothing is lost */
  const handleClose = () => {
    if (stage === 'connected') onEnd({ status: 'connected', duration: seconds });
    else if (stage === 'ringing') onEnd({ status: 'no-answer', duration: 0 });
    else if (stage === 'incoming') onEnd({ status: 'missed', duration: 0 });
    onClose();
  };
  useEscape(handleClose);

  useEffect(() => {
    if (stage !== 'ringing') return undefined;
    const t = setTimeout(() => setStage('connected'), 2000);
    return () => clearTimeout(t);
  }, [stage]);

  useEffect(() => {
    if (stage !== 'connected') return undefined;
    const i = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(i);
  }, [stage]);

  const finish = (status) => {
    const id = onEnd({ status, duration: status === 'connected' ? seconds : 0 });
    setCallId(id);
    setOutcome(status);
    setStage('wrapup');
  };

  const decline = () => {
    onEnd({ status: 'missed', duration: 0 });
    onClose();
  };

  const headerTone =
    stage === 'connected'
      ? 'from-emerald-500 to-emerald-600'
      : stage === 'wrapup'
      ? 'from-slate-500 to-slate-600'
      : 'from-brand-magenta to-brand-purple';

  const stageLabel =
    stage === 'incoming' ? 'Incoming call…'
    : stage === 'ringing' ? 'Ringing…'
    : stage === 'connected' ? `Connected · ${formatDur(seconds)}`
    : outcome === 'connected' ? `Call ended · ${formatDur(seconds)}` : 'No answer';

  const isLastInQueue = queueInfo && queueInfo.index >= queueInfo.total - 1;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Live call">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl bg-white shadow-panel">
        <div className={`relative bg-gradient-to-br px-6 pb-7 pt-7 text-center text-white ${headerTone}`}>
          <button type="button" onClick={handleClose} aria-label="Close" className="absolute right-4 top-4 rounded-lg p-1.5 text-white/70 hover:bg-white/20">
            <X size={18} />
          </button>

          {queueInfo && (
            <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
              <Megaphone size={11} /> {queueInfo.label} · {queueInfo.index + 1}/{queueInfo.total}
            </p>
          )}

          <div className="relative mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-white/20">
            {(stage === 'incoming' || stage === 'ringing') && <span className="absolute inset-0 animate-ping rounded-full bg-white/20" />}
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/30 text-2xl font-bold">
              {initials(target.name)}
            </span>
          </div>

          <p className="text-lg font-semibold">{target.name}</p>
          <p className="text-xs text-white/70">{target.phone || 'No number'}</p>
          <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-white/85">{stageLabel}</p>
        </div>

        <div className="p-6">
          {stage === 'incoming' && (
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={decline} className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 py-3 text-sm font-semibold text-white shadow-card hover:brightness-110">
                <PhoneOff size={16} /> Decline
              </button>
              <button type="button" onClick={() => setStage('connected')} className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 py-3 text-sm font-semibold text-white shadow-card hover:brightness-110">
                <Phone size={16} /> Answer
              </button>
            </div>
          )}

          {stage === 'ringing' && (
            <>
              <p className="mb-5 text-center text-sm text-brand-ink/60">
                Connecting your call to <span className="font-semibold text-brand-ink">{target.name}</span>…
              </p>
              <button type="button" onClick={() => finish('no-answer')} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 py-3 text-sm font-semibold text-white shadow-card hover:brightness-110">
                <PhoneOff size={16} /> Cancel Call
              </button>
            </>
          )}

          {stage === 'connected' && (
            <>
              <div className="mb-5 grid grid-cols-3 gap-3">
                <CallControl icon={muted ? MicOff : Mic} label={muted ? 'Unmute' : 'Mute'} active={muted} onClick={() => setMuted((m) => !m)} />
                <CallControl icon={speaker ? Volume2 : VolumeX} label="Speaker" active={speaker} onClick={() => setSpeaker((s) => !s)} />
                <CallControl icon={onHold ? PlayCircle : PauseCircle} label={onHold ? 'Resume' : 'Hold'} active={onHold} onClick={() => setOnHold((h) => !h)} />
              </div>
              <label className="mb-5 block">
                <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">Live notes</span>
                <textarea
                  value={talkNotes}
                  onChange={(e) => setTalkNotes(e.target.value)}
                  rows={3}
                  placeholder="Jot down key points… (add them to your disposition notes)"
                  className="w-full resize-none rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                />
              </label>
              <button type="button" onClick={() => finish('connected')} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-rose-600 py-3 text-sm font-semibold text-white shadow-card hover:brightness-110">
                <PhoneOff size={16} /> End Call
              </button>
            </>
          )}

          {stage === 'wrapup' && (
            <DispositionForm
              defaultDisposition={outcome === 'connected' ? 'Connected' : 'No Answer'}
              initialNotes={talkNotes}
              submitLabel="Save Disposition"
              nextLabel={queueInfo ? (isLastInQueue ? 'Save & Finish' : 'Save & Next Lead') : null}
              onSave={(data, next) => onSaveDisposition(callId, data, next)}
            />
          )}

          {(stage === 'ringing' || stage === 'connected' || stage === 'incoming') && target.phone && (
            <a href={`tel:${String(target.phone).replace(/[^\d+]/g, '')}`} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-brand-lilac bg-white py-2.5 text-xs font-semibold text-brand-ink hover:bg-brand-lilac/40">
              <PhoneOutgoing size={14} /> Open in Phone App
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function CallControl({ icon: Icon, label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center gap-1.5 rounded-xl border py-3 transition-all ${
        active ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac bg-white text-brand-ink/60 hover:bg-brand-lilac/30'
      }`}
    >
      <Icon size={18} />
      <span className="text-[10px] font-semibold">{label}</span>
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════
   DISPOSITION FORM + STANDALONE MODAL
   ═══════════════════════════════════════════════════════════════ */
function DispositionForm({ defaultDisposition = '', initialNotes = '', submitLabel, nextLabel, onSave }) {
  const [disp, setDisp] = useState(defaultDisposition);
  const [notes, setNotes] = useState(initialNotes);
  const [callbackAt, setCallbackAt] = useState(defaultCallbackValue());
  const [error, setError] = useState('');

  const meta = dispMeta(disp);

  const submit = (next) => {
    if (!disp) return setError('Choose a disposition');
    if (meta?.needsCallback && !callbackAt) return setError('Pick a callback date and time');
    if (meta?.needsCallback && new Date(callbackAt).getTime() <= Date.now()) return setError('Callback must be in the future');
    onSave(
      {
        disposition: disp,
        notes: notes.trim(),
        callbackAt: meta?.needsCallback ? new Date(callbackAt).toISOString() : null,
      },
      next
    );
  };

  return (
    <div>
      <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">Call outcome</p>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {DISPOSITIONS.map((d) => {
          const Icon = d.icon;
          const active = disp === d.key;
          return (
            <button
              key={d.key}
              type="button"
              aria-pressed={active}
              onClick={() => { setDisp(d.key); setError(''); }}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-[11px] font-semibold transition-all ${
                active ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/70 hover:bg-brand-lilac/30'
              }`}
            >
              <Icon size={13} className="shrink-0" />
              <span className="truncate">{d.key}</span>
            </button>
          );
        })}
      </div>

      {meta?.needsCallback && (
        <label className="mb-4 block">
          <span className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
            <Calendar size={11} /> {disp === 'Call Back' ? 'Callback' : 'Follow-up'} date & time
          </span>
          <input
            type="datetime-local"
            value={callbackAt}
            onChange={(e) => setCallbackAt(e.target.value)}
            className="w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
          />
        </label>
      )}

      <label className="mb-3 block">
        <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">Notes</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="What was discussed?"
          className="w-full resize-none rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
        />
      </label>

      {meta?.leadStatus && (
        <p className="mb-3 rounded-lg bg-brand-mist/60 px-3 py-2 text-[11px] text-brand-ink/60">
          Lead status will move to <span className="font-bold text-brand-ink">{meta.leadStatus}</span>
          {meta.onlyFresh ? ' (if still Fresh)' : ''}. This call is added to the lead's activity timeline.
        </p>
      )}

      {error && (
        <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-rose-600">
          <AlertCircle size={13} /> {error}
        </p>
      )}

      <div className={`grid gap-2 ${nextLabel ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <button type="button" onClick={() => submit(false)} className="rounded-xl border border-brand-lilac bg-white py-2.5 text-xs font-semibold text-brand-ink hover:border-brand-magenta/40 hover:text-brand-magenta">
          {submitLabel}
        </button>
        {nextLabel && (
          <button type="button" onClick={() => submit(true)} className="rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple py-2.5 text-xs font-semibold text-white shadow-card hover:brightness-110">
            {nextLabel}
          </button>
        )}
      </div>
    </div>
  );
}

function DispositionModal({ call, onClose, onSave }) {
  useLockBodyScroll();
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Call disposition">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <CallIcon call={call} />
            <div>
              <h2 className="font-display text-[15px] font-bold text-brand-ink">Call Disposition</h2>
              <p className="text-[11px] text-brand-ink/50">{call.name} · {formatDur(call.duration)} · {formatDateTime(call.at)}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>
        <div className="p-5">
          <DispositionForm
            defaultDisposition={call.disposition || (call.status === 'connected' ? 'Connected' : 'No Answer')}
            initialNotes={call.notes}
            submitLabel="Save Disposition"
            onSave={onSave}
          />
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   DIAL PAD
   ═══════════════════════════════════════════════════════════════ */
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

function DialPadModal({ leads, leadByPhone, onClose, onDial }) {
  useLockBodyScroll();
  useEscape(onClose);

  const [number, setNumber] = useState('');
  const [direction, setDirection] = useState('outbound');

  const digits = number.replace(/\D/g, '');
  const matched = digits.length >= 10 ? leadByPhone[phoneKey(digits)] : null;

  const press = (k) => setNumber((n) => (n.length < 15 ? n + k : n));
  const submit = () => {
    if (digits.length < 5) return;
    onDial(
      matched
        ? { leadId: matched.id, name: matched.name, phone: leadPhone(matched) }
        : { leadId: null, name: 'Unknown number', phone: number },
      direction
    );
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Dial pad">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-brand-lilac bg-white shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <DialIcon size={15} />
            </span>
            <h2 className="font-display text-[15px] font-bold text-brand-ink">Dial Pad</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="p-5">
          <div className="mb-4 grid grid-cols-2 gap-2">
            {[{ key: 'outbound', label: 'Dial out', icon: PhoneOutgoing }, { key: 'inbound', label: 'Receive (simulate)', icon: PhoneIncoming }].map((d) => {
              const Icon = d.icon;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setDirection(d.key)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-semibold transition-all ${
                    direction === d.key ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/60 hover:bg-brand-lilac/30'
                  }`}
                >
                  <Icon size={12} /> {d.label}
                </button>
              );
            })}
          </div>

          <div className="mb-1 flex items-center gap-2 rounded-xl border border-brand-lilac bg-brand-mist/40 px-3 py-2">
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/[^\d*#+\s]/g, '').slice(0, 15))}
              onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
              placeholder="Enter number"
              aria-label="Phone number"
              inputMode="tel"
              className="min-w-0 flex-1 bg-transparent text-center font-mono text-xl font-bold tracking-wider text-brand-ink placeholder:text-brand-ink/30 focus:outline-none"
            />
            <button type="button" onClick={() => setNumber((n) => n.slice(0, -1))} aria-label="Backspace" className="rounded-lg p-1.5 text-brand-ink/50 hover:bg-brand-lilac/60 hover:text-brand-magenta">
              <BackspaceIcon size={18} />
            </button>
          </div>

          <p className="mb-4 h-4 text-center text-[11px] font-semibold text-brand-ink/50">
            {matched ? <span className="text-emerald-600">Matches lead: {matched.name}</span> : digits.length >= 10 ? 'Unknown number — call will be logged without a lead' : ''}
          </p>

          <div className="mb-4 grid grid-cols-3 gap-2">
            {KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => press(k)}
                className="rounded-xl border border-brand-lilac bg-white py-3 font-display text-lg font-bold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta active:scale-95"
              >
                {k}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={submit}
            disabled={digits.length < 5}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 py-3 text-sm font-semibold text-white shadow-card hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Phone size={16} /> {direction === 'outbound' ? 'Call' : 'Simulate Incoming Call'}
          </button>
          {leads.length === 0 && <p className="mt-2 text-center text-[11px] text-brand-ink/50">No leads in this project — calls will be logged without a lead.</p>}
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CAMPAIGN DIALER
   ═══════════════════════════════════════════════════════════════ */
function CampaignDialer({ leads, onClose, onStart }) {
  useLockBodyScroll();
  useEscape(onClose);

  const campaigns = useMemo(
    () => Array.from(new Set(leads.map(leadCampaign).filter(Boolean))).sort(),
    [leads]
  );
  const [campaignName, setCampaignName] = useState('all');
  const [limit, setLimit] = useState(10);

  const eligible = useMemo(
    () =>
      leads.filter(
        (l) =>
          CAMPAIGN_STATUSES.includes(l.status || 'Fresh') &&
          leadPhone(l) &&
          (campaignName === 'all' || leadCampaign(l) === campaignName)
      ),
    [leads, campaignName]
  );
  const count = Math.max(0, Math.min(limit, eligible.length));
  const queue = eligible.slice(0, count);
  const label = campaignName === 'all' ? 'All campaigns' : campaignName;

  const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
  const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Campaign calling">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <Megaphone size={15} />
            </span>
            <div>
              <h2 className="font-display text-[15px] font-bold text-brand-ink">Campaign Calling</h2>
              <p className="text-[11px] text-brand-ink/50">Call a queue of leads one after another</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto overscroll-contain p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={labelCls}>Campaign</span>
              <select value={campaignName} onChange={(e) => setCampaignName(e.target.value)} className={inputCls}>
                <option value="all">All campaigns</option>
                {campaigns.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={labelCls}>Leads to call</span>
              <input
                type="number"
                min={1}
                max={Math.max(1, eligible.length)}
                value={limit}
                onChange={(e) => setLimit(Math.max(1, Number(e.target.value) || 1))}
                className={inputCls}
              />
            </label>
          </div>

          <div className="rounded-xl border border-brand-lilac/70 bg-brand-mist/40 p-3">
            <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
              Queue · {count} of {eligible.length} eligible lead{eligible.length === 1 ? '' : 's'}
            </p>
            {queue.length === 0 ? (
              <p className="py-3 text-center text-xs text-brand-ink/50">No Fresh, Follow Up or Missed leads with a phone number match this campaign.</p>
            ) : (
              <div className="space-y-1.5">
                {queue.slice(0, 5).map((l, i) => (
                  <div key={l.id} className="flex items-center gap-2.5 rounded-lg border border-brand-lilac/60 bg-white px-2.5 py-1.5">
                    <span className="w-4 text-center font-mono text-[10px] font-bold text-brand-ink/40">{i + 1}</span>
                    <Avatar name={l.name} size="xs" />
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold text-brand-ink">{l.name}</span>
                    <span className="shrink-0 font-mono text-[10px] text-brand-ink/50">{leadPhone(l)}</span>
                  </div>
                ))}
                {queue.length > 5 && <p className="text-center text-[11px] text-brand-ink/50">+{queue.length - 5} more in the queue</p>}
              </div>
            )}
          </div>

          <p className="text-[11px] text-brand-ink/50">
            After each call you'll save a disposition and move straight to the next lead. Closing the call window ends the campaign run.
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-brand-lilac/70 bg-brand-mist/40 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">
            Cancel
          </button>
          <button
            type="button"
            disabled={queue.length === 0}
            onClick={() => onStart(queue, label)}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
          >
            <Zap size={13} /> Start Calling {count || ''}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD DRAWER (profile + call activity timeline)
   ═══════════════════════════════════════════════════════════════ */
function LeadDrawer({ lead: l, timeline, onClose, onCall, onDisposition }) {
  useLockBodyScroll();
  useEscape(onClose);

  const connected = timeline.filter((c) => c.status === 'connected');
  const talk = connected.reduce((s, c) => s + c.duration, 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lead activity"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/40 backdrop-blur-sm"
    >
      <div className="h-full w-full max-w-lg animate-slide-in-right overflow-y-auto overflow-x-hidden overscroll-contain bg-white shadow-panel">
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
            {l.callbackAt && (
              <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ${TONES.amber}`}>
                <PhoneForwarded size={12} /> Callback {formatDateTime(l.callbackAt)}
              </span>
            )}
          </div>

          <div className="card !p-5 space-y-3">
            <SectionHead icon={Phone} title="Contact" />
            <div className="grid grid-cols-1 gap-3">
              <InfoRow icon={Phone}     label="Phone"    value={leadPhone(l) || '—'} />
              <InfoRow icon={Mail}      label="Email"    value={leadEmail(l) || '—'} />
              <InfoRow icon={Megaphone} label="Campaign" value={leadCampaign(l) || '—'} />
              <InfoRow icon={Tag}       label="Last Outcome" value={l.lastDisposition || '—'} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <MiniMetric label="Total calls" value={timeline.length} />
            <MiniMetric label="Connected" value={connected.length} />
            <MiniMetric label="Talk time" value={formatDur(talk)} />
          </div>

          <div className="card !p-5">
            <SectionHead icon={Activity} title="Call Activity Timeline" />
            {timeline.length === 0 ? (
              <p className="mt-3 rounded-xl border border-brand-lilac/60 bg-brand-mist/40 p-3 text-center text-xs text-brand-ink/50">
                No calls with this lead yet. Your first call will appear here automatically.
              </p>
            ) : (
              <ol className="mt-3 space-y-4 border-l-2 border-brand-lilac/70 pl-4">
                {timeline.map((c) => (
                  <li key={c.id} className="relative">
                    <span className="absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white bg-gradient-to-br from-brand-magenta to-brand-purple" />
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold text-brand-ink">
                        {c.status === 'missed' ? 'Missed call' : c.type === 'inbound' ? 'Inbound call' : 'Outbound call'}
                      </p>
                      <DispositionChip call={c} />
                      {isPending(c) && (
                        <button type="button" onClick={() => onDisposition(c)} className="text-[11px] font-semibold text-brand-magenta hover:underline">
                          Set disposition
                        </button>
                      )}
                    </div>
                    <p className="break-words text-[11px] text-brand-ink/50">
                      {formatDateTime(c.at)} · {formatDur(c.duration)} · {c.agent} · {c.method}
                    </p>
                    {c.notes && (
                      <p className="mt-1 whitespace-pre-line rounded-lg border border-brand-lilac/60 bg-brand-mist/40 px-3 py-2 text-xs text-brand-ink/70">
                        {c.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onCall}
              disabled={!leadPhone(l)}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 py-2.5 text-xs font-semibold text-white shadow-card hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Phone size={13} /> Call Now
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

function CallIcon({ call }) {
  const missed = call.status === 'missed';
  const noAnswer = call.status === 'no-answer';
  const Icon = missed ? PhoneMissed : noAnswer ? PhoneOff : call.type === 'inbound' ? PhoneIncoming : PhoneOutgoing;
  const tone = missed ? 'bg-rose-50 text-rose-500' : noAnswer ? 'bg-slate-100 text-slate-500' : call.type === 'inbound' ? 'bg-emerald-50 text-emerald-600' : 'bg-violet-50 text-brand-purple';
  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
      <Icon size={16} />
    </span>
  );
}

function DispositionChip({ call }) {
  if (isPending(call)) {
    return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${TONES.amber}`}>Pending</span>;
  }
  if (!call.disposition) {
    return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${TONES.rose}`}>Missed</span>;
  }
  const meta = dispMeta(call.disposition);
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${TONES[meta?.tone || 'slate']}`}>
      {call.disposition}
    </span>
  );
}

function StatusChip({ status, large = false, fullWidth = false }) {
  const s = status || 'Fresh';
  const size = fullWidth
    ? 'w-full px-2 py-1 text-[10px]'
    : large
    ? 'px-3 py-1.5 text-xs'
    : 'px-2.5 py-1 text-[10px]';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full font-bold uppercase ring-1 ${TONES[STATUS_TONES[s] || 'slate']} ${size}`}>
      {s}
    </span>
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

function SearchBox({ value, onChange, placeholder }) {
  return (
    <div className="relative min-w-[200px] flex-1">
      <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
      />
    </div>
  );
}

function ClearButton({ onClick }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-brand-magenta hover:bg-brand-magenta/10">
      <X size={12} /> Clear
    </button>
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

/* ═══════════════════════════════════════════════════════════════
   LEAF COMPONENTS (same as LMInbox / LMAssignment)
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