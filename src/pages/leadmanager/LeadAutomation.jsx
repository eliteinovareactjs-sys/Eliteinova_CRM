// src/pages/leadmanager/LeadAutomation.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Workflow, Zap, Play, Settings2, X, CheckCircle2, AlertCircle, Building2, History,
  UserPlus, UserCheck, Copy, Globe, Flag, Bell, PhoneMissed, PhoneCall, CalendarClock,
  ArrowUpRight, BadgeCheck, CalendarCheck, Users, BarChart3, Clock, Activity, Search,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Filter, Power,
  Timer, RotateCcw,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const LOG_PAGE_SIZE = 8;
const MINUTES_SAVED_PER_RUN = 4;

const VIEWS = [
  { key: 'workflows', label: 'Workflows',    icon: Workflow, subtitle: 'Switch automations on or off and tune their steps' },
  { key: 'activity',  label: 'Run History',  icon: History,  subtitle: 'Audit every automated run and what it did' },
];

const TONES = {
  purple:  'bg-violet-100 text-brand-purple ring-violet-200',
  emerald: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  amber:   'bg-amber-100 text-amber-700 ring-amber-200',
  rose:    'bg-rose-100 text-brand-magenta ring-rose-200',
  slate:   'bg-slate-100 text-slate-600 ring-slate-200',
  blue:    'bg-blue-100 text-blue-700 ring-blue-200',
};

const STAT_THEMES = {
  purple:  { border: 'border-violet-200 hover:border-violet-400', bg: 'bg-violet-50', fg: 'text-brand-purple', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(139,47,214,0.55)]', bar: 'from-brand-purple to-brand-magenta' },
  emerald: { border: 'border-emerald-200 hover:border-emerald-400', bg: 'bg-emerald-50', fg: 'text-emerald-600', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(16,185,129,0.5)]', bar: 'from-emerald-500 to-emerald-400' },
  amber:   { border: 'border-amber-200 hover:border-amber-400', bg: 'bg-amber-50', fg: 'text-amber-600', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(245,158,11,0.5)]', bar: 'from-amber-500 to-orange-400' },
  rose:    { border: 'border-rose-200 hover:border-rose-400', bg: 'bg-rose-50', fg: 'text-brand-magenta', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(227,28,121,0.55)]', bar: 'from-brand-magenta to-brand-purple' },
};

/* Config field types: select | number | toggle */
const NOTIFY_OPTIONS = [
  { value: 'in-app', label: 'In-app only' },
  { value: 'in-app-email', label: 'In-app + Email' },
  { value: 'in-app-sms', label: 'In-app + SMS' },
];

/* The four business-rule workflows */
const WORKFLOW_DEFS = [
  {
    id: 'new-lead',
    name: 'New Lead',
    icon: UserPlus,
    tone: 'purple',
    trigger: 'A new lead is captured',
    description: 'Create the lead, clean it up and route it to the right agent without any manual work.',
    steps: [
      { id: 'create',    label: 'Create lead',         icon: UserPlus,  detail: 'Create the lead record automatically', locked: true },
      { id: 'duplicate', label: 'Detect duplicate',    icon: Copy,      detail: 'Match against existing leads' },
      { id: 'source',    label: 'Assign source',       icon: Globe,     detail: 'Tag the source and campaign' },
      { id: 'priority',  label: 'Set priority',        icon: Flag,      detail: 'Score and set lead priority' },
      { id: 'notify',    label: 'Notify Admin',        icon: Bell,      detail: 'Alert admins about the new lead' },
      { id: 'agent',     label: 'Assign Agent',        icon: UserCheck, detail: 'Route to an agent automatically' },
    ],
    fields: [
      { key: 'duplicateMatch',  label: 'Duplicate match on', type: 'select', options: [{ value: 'phone', label: 'Phone number' }, { value: 'email', label: 'Email address' }, { value: 'either', label: 'Phone or email' }] },
      { key: 'duplicateAction', label: 'When duplicate found', type: 'select', options: [{ value: 'merge', label: 'Merge into existing lead' }, { value: 'flag', label: 'Flag for review' }, { value: 'skip', label: 'Skip creating lead' }] },
      { key: 'defaultPriority', label: 'Default priority', type: 'select', options: [{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }] },
      { key: 'assignMethod',    label: 'Agent assignment', type: 'select', options: [{ value: 'round-robin', label: 'Round-robin' }, { value: 'workload', label: 'Lightest workload' }, { value: 'source', label: 'Source-based' }] },
      { key: 'notify',          label: 'Admin notification', type: 'select', options: NOTIFY_OPTIONS },
    ],
    defaults: { duplicateMatch: 'phone', duplicateAction: 'merge', defaultPriority: 'medium', assignMethod: 'workload', notify: 'in-app' },
    sampleDetails: {
      create: 'Lead created from website form',
      duplicate: 'No duplicate found',
      source: 'Source set to Website · Google Ads',
      priority: (c) => `Priority set to ${c.defaultPriority.charAt(0).toUpperCase()}${c.defaultPriority.slice(1)}`,
      notify: 'Admin notified',
      agent: (c) => ({
        'round-robin': 'Assigned by round-robin',
        workload: 'Assigned to agent with lightest workload',
        source: 'Assigned by source-based rules',
      }[c.assignMethod] || 'Assigned to next available agent'),
    },
  },
  {
    id: 'missed-call',
    name: 'Missed Call',
    icon: PhoneMissed,
    tone: 'rose',
    trigger: 'A call is missed',
    description: 'Never lose a caller — identify them, schedule a callback and alert the owner right away.',
    steps: [
      { id: 'identify', label: 'Create / identify lead', icon: UserCheck, detail: 'Match caller number or create a new lead', locked: true },
      { id: 'callback', label: 'Create callback activity', icon: PhoneCall, detail: 'Schedule a callback task' },
      { id: 'notify',   label: 'Notify assigned agent',  icon: Bell,      detail: 'Alert the lead owner' },
    ],
    fields: [
      { key: 'callbackDelay', label: 'Callback due within', type: 'number', suffix: 'min', min: 5, max: 1440 },
      { key: 'callbackPriority', label: 'Callback priority', type: 'select', options: [{ value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }] },
      { key: 'notify', label: 'Agent notification', type: 'select', options: NOTIFY_OPTIONS },
      { key: 'fallbackAdmin', label: 'Notify admin if lead has no owner', type: 'toggle' },
    ],
    defaults: { callbackDelay: 30, callbackPriority: 'high', notify: 'in-app-sms', fallbackAdmin: true },
    sampleDetails: {
      identify: 'Caller matched to an existing lead',
      callback: (c) => `Callback due in ${c.callbackDelay} min (${c.callbackPriority} priority)`,
      notify: 'Assigned agent notified',
    },
  },
  {
    id: 'follow-up',
    name: 'Follow-up Due',
    icon: CalendarClock,
    tone: 'amber',
    trigger: 'A follow-up reaches its due time',
    description: 'Keep every follow-up on track and escalate anything that slips past its deadline.',
    steps: [
      { id: 'notify',   label: 'Notify agent',               icon: Bell,          detail: 'Remind the agent when due' },
      { id: 'today',    label: "Show in Today's Follow-ups", icon: CalendarCheck, detail: "Pin to the agent's daily list", locked: true },
      { id: 'escalate', label: 'Escalate overdue activity',  icon: ArrowUpRight,  detail: 'Escalate where configured' },
    ],
    fields: [
      { key: 'remindBefore', label: 'Remind before due', type: 'number', suffix: 'min', min: 0, max: 240 },
      { key: 'notify', label: 'Agent notification', type: 'select', options: NOTIFY_OPTIONS },
      { key: 'escalateAfter', label: 'Escalate when overdue by', type: 'number', suffix: 'hrs', min: 1, max: 72 },
      { key: 'escalateTo', label: 'Escalate to', type: 'select', options: [{ value: 'team-lead', label: 'Team Lead' }, { value: 'admin', label: 'Admin' }] },
    ],
    defaults: { remindBefore: 15, notify: 'in-app', escalateAfter: 4, escalateTo: 'team-lead' },
    sampleDetails: {
      notify: (c) => (c.remindBefore > 0 ? `Agent reminded ${c.remindBefore} min before due` : 'Agent reminded at due time'),
      today: "Added to Today's Follow-ups",
      escalate: (c) => `Escalated to ${c.escalateTo === 'admin' ? 'Admin' : 'Team Lead'} (overdue ${c.escalateAfter} hrs)`,
    },
  },
  {
    id: 'converted',
    name: 'Lead Converted',
    icon: BadgeCheck,
    tone: 'emerald',
    trigger: 'A lead is marked as Won',
    description: 'Close the loop the moment a deal is won so records and reports are always up to date.',
    steps: [
      { id: 'status',   label: 'Update lead status',        icon: Activity,  detail: 'Set status to Won', locked: true },
      { id: 'date',     label: 'Record conversion date',    icon: Clock,     detail: 'Stamp the conversion time' },
      { id: 'customer', label: 'Create customer record',    icon: Users,     detail: 'Where applicable' },
      { id: 'reports',  label: 'Update campaign reports',   icon: BarChart3, detail: 'Refresh campaign & conversion reports' },
    ],
    fields: [
      { key: 'customerRule', label: 'Create customer record', type: 'select', options: [{ value: 'always', label: 'Always' }, { value: 'if-missing', label: 'Only if no customer exists' }, { value: 'never', label: 'Never' }] },
      { key: 'notify', label: 'Notify admin', type: 'select', options: NOTIFY_OPTIONS },
      { key: 'attribution', label: 'Credit the originating campaign', type: 'toggle' },
    ],
    defaults: { customerRule: 'if-missing', notify: 'in-app', attribution: true },
    sampleDetails: {
      status: 'Status updated to Won',
      date: 'Conversion date recorded',
      customer: (c) => (c.customerRule === 'never'
        ? 'Skipped — customer creation set to Never'
        : c.customerRule === 'if-missing'
          ? 'Customer record created (none existed)'
          : 'Customer record created'),
      reports: (c) => (c.attribution
        ? 'Campaign & conversion reports updated (credited to campaign)'
        : 'Conversion reports updated'),
    },
  },
];

const SAMPLE_LEADS = [
  'Aarav Mehta', 'Priya Nair', 'Rohan Iyer', 'Sneha Kapoor', 'Karthik Raman',
  'Divya Menon', 'Arjun Reddy', 'Meera Pillai', 'Vikram Shah', 'Ananya Das',
];

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const toTime = (d) => {
  if (!d) return NaN;
  const t = new Date(d).getTime();
  return Number.isNaN(t) ? NaN : t;
};
const formatDateTime = (d) => {
  const t = toTime(d);
  return Number.isNaN(t)
    ? '—'
    : new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const timeAgo = (d) => {
  const t = toTime(d);
  if (Number.isNaN(t)) return 'Never';
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
  const days = Math.round(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
};

const clampNum = (v, f) => {
  const n = Number(v);
  if (v === '' || Number.isNaN(n)) return f.min;
  return Math.max(f.min, Math.min(f.max, Math.round(n)));
};

const buildInitialWorkflows = () =>
  WORKFLOW_DEFS.map((d) => ({
    id: d.id,
    enabled: true,
    stepsOn: Object.fromEntries(d.steps.map((s) => [s.id, true])),
    config: { ...d.defaults },
    runs: 0,
    lastRun: null,
  }));

/* Ref-counted scroll lock so stacked modals never leave the page locked */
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

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LeadAutomation() {
  const { activeWebsiteId, activeWebsite } = useAuth();

  const [workflows, setWorkflows] = useState(buildInitialWorkflows);
  const [logs, setLogs] = useState([]);

  const [activeView, setActiveView] = useState('workflows');
  const [configuringId, setConfiguringId] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const [logSearch, setLogSearch] = useState('');
  const [logWorkflow, setLogWorkflow] = useState('all');
  const [logStatus, setLogStatus] = useState('all');
  const [logPage, setLogPage] = useState(1);

  /* Reset on project change */
  useEffect(() => {
    setWorkflows(buildInitialWorkflows());
    setLogs([]);
    setConfiguringId(null);
    setLogSearch('');
    setLogWorkflow('all');
    setLogStatus('all');
    setLogPage(1);
  }, [activeWebsiteId]);

  useEffect(() => { setLogPage(1); }, [logSearch, logWorkflow, logStatus]);
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const currentView = VIEWS.find((v) => v.key === activeView) || VIEWS[0];

  /* ========== DERIVED DATA ========== */
  const defOf = useCallback((id) => WORKFLOW_DEFS.find((d) => d.id === id), []);

  const stats = useMemo(() => {
    const active = workflows.filter((w) => w.enabled).length;
    const runs = workflows.reduce((s, w) => s + w.runs, 0);
    const steps = workflows
      .filter((w) => w.enabled)
      .reduce((s, w) => s + Object.values(w.stepsOn).filter(Boolean).length, 0);
    return {
      total: workflows.length,
      active,
      paused: workflows.length - active,
      runs,
      steps,
      minutesSaved: runs * MINUTES_SAVED_PER_RUN,
    };
  }, [workflows]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((r) => {
      if (logWorkflow !== 'all' && r.workflowId !== logWorkflow) return false;
      if (logStatus !== 'all' && r.status !== logStatus) return false;
      if (!q) return true;
      return [r.workflowName, r.leadName, r.trigger, r.mode].some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [logs, logSearch, logWorkflow, logStatus]);

  const logPages = Math.max(1, Math.ceil(filteredLogs.length / LOG_PAGE_SIZE));
  const safeLogPage = Math.min(logPage, logPages);
  const logStart = (safeLogPage - 1) * LOG_PAGE_SIZE;
  const logEnd = Math.min(safeLogPage * LOG_PAGE_SIZE, filteredLogs.length);
  const logRows = filteredLogs.slice(logStart, logStart + LOG_PAGE_SIZE);

  const viewCounts = { workflows: workflows.length, activity: logs.length };
  const configuring = configuringId ? workflows.find((w) => w.id === configuringId) : null;

  /* ========== ACTIONS ========== */
  const toggleWorkflow = (id) => {
    const w = workflows.find((x) => x.id === id);
    if (!w) return;
    setWorkflows((prev) => prev.map((x) => (x.id === id ? { ...x, enabled: !x.enabled } : x)));
    showToast(`${defOf(id).name} automation ${w.enabled ? 'paused' : 'activated'}`);
  };

  const setAllEnabled = (enabled) => {
    setWorkflows((prev) => prev.map((w) => ({ ...w, enabled })));
    showToast(enabled ? 'All automations activated' : 'All automations paused');
  };

  const saveConfig = (id, stepsOn, config) => {
    setWorkflows((prev) => prev.map((w) => (w.id === id ? { ...w, stepsOn, config } : w)));
    setConfiguringId(null);
    showToast(`${defOf(id).name} automation saved`);
  };

  /* Simulates one run of a workflow and records it in the history */
  const runTest = (id) => {
    const w = workflows.find((x) => x.id === id);
    const def = defOf(id);
    if (!w || !def) return;
    if (!w.enabled) {
      showToast('Activate this automation before running a test', 'error');
      return;
    }
    const now = new Date().toISOString();
    const leadName = SAMPLE_LEADS[Math.floor(Math.random() * SAMPLE_LEADS.length)];
    const steps = def.steps.map((s) => {
      const on = !!w.stepsOn[s.id];
      const sample = def.sampleDetails[s.id];
      return {
        id: s.id,
        label: s.label,
        done: on,
        detail: on ? (typeof sample === 'function' ? sample(w.config) : sample) : 'Step turned off',
      };
    });
    const entry = {
      id: `RUN-${Date.now()}`,
      workflowId: id,
      workflowName: def.name,
      leadName,
      trigger: def.trigger,
      status: steps.every((s) => s.done) ? 'Success' : 'Partial',
      mode: 'Test run',
      at: now,
      steps,
    };
    setLogs((prev) => [entry, ...prev]);
    setWorkflows((prev) => prev.map((x) => (x.id === id ? { ...x, runs: x.runs + 1, lastRun: now } : x)));
    showToast(`${def.name} test run completed for ${leadName}`);
  };

  const clearLogFilters = () => { setLogSearch(''); setLogWorkflow('all'); setLogStatus('all'); };
  const logFiltersActive = logSearch || logWorkflow !== 'all' || logStatus !== 'all';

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Automation</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Workflow size={13} className="text-brand-magenta" />
              {activeView === 'workflows'
                ? 'Reduce manual CRM work with workflows built on your business rules'
                : currentView.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAllEnabled(stats.active < stats.total)}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5"
            >
              <Power size={13} /> {stats.active < stats.total ? 'Activate all' : 'Pause all'}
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
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Automation Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {stats.active} of {stats.total} automation{stats.total === 1 ? '' : 's'} running
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Workflow}    label="Workflows"      value={stats.total}        color="purple" />
            <StatCard icon={Zap}         label="Active"         value={stats.active}       color="emerald" />
            <StatCard icon={Power}       label="Paused"         value={stats.paused}       color="rose" />
            <StatCard icon={Activity}    label="Total Runs"     value={stats.runs}         color="purple" />
            <StatCard icon={Timer}       label="Minutes Saved"  value={stats.minutesSaved} color="amber" />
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
          </div>
        </div>

        {/* ============ WORKFLOWS ============ */}
        {activeView === 'workflows' && (
          <Panel
            title="Automated Workflows"
            subtitle="Each workflow runs automatically when its trigger happens"
            icon={Workflow}
          >
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {WORKFLOW_DEFS.map((def) => {
                const w = workflows.find((x) => x.id === def.id);
                if (!w) return null;
                return (
                  <WorkflowCard
                    key={def.id}
                    def={def}
                    state={w}
                    onToggle={() => toggleWorkflow(def.id)}
                    onConfigure={() => setConfiguringId(def.id)}
                    onRun={() => runTest(def.id)}
                    onHistory={() => { setLogWorkflow(def.id); setActiveView('activity'); }}
                  />
                );
              })}
            </div>
          </Panel>
        )}

        {/* ============ RUN HISTORY ============ */}
        {activeView === 'activity' && (
          <Panel title="Run History" subtitle={`${filteredLogs.length} run${filteredLogs.length === 1 ? '' : 's'}`} icon={History}>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
                <input
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Search workflow, lead or trigger"
                  className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                />
              </div>
              <SelectBox icon={Workflow} value={logWorkflow} onChange={setLogWorkflow} label="Workflow">
                <option value="all">All workflows</option>
                {WORKFLOW_DEFS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </SelectBox>
              <SelectBox icon={Filter} value={logStatus} onChange={setLogStatus} label="Status">
                <option value="all">All statuses</option>
                <option value="Success">Success</option>
                <option value="Partial">Partial</option>
              </SelectBox>
              {logFiltersActive && (
                <button
                  type="button"
                  onClick={clearLogFilters}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-brand-magenta hover:bg-brand-magenta/10"
                >
                  <X size={12} /> Clear
                </button>
              )}
            </div>

            {filteredLogs.length === 0 ? (
              <EmptyState
                icon={History}
                message={logs.length === 0 ? 'No automation runs yet' : 'No runs match your filters'}
                hint="Use “Run test” on a workflow to see every step it performs recorded here."
              />
            ) : (
              <>
                <div className="space-y-2">
                  {logRows.map((r) => <RunRow key={r.id} run={r} />)}
                </div>
                <Pager
                  page={safeLogPage}
                  totalPages={logPages}
                  setPage={setLogPage}
                  start={logStart}
                  end={logEnd}
                  total={filteredLogs.length}
                  noun="runs"
                />
              </>
            )}
          </Panel>
        )}

        {/* MODALS */}
        {configuring && (
          <ConfigModal
            def={defOf(configuring.id)}
            state={configuring}
            onClose={() => setConfiguringId(null)}
            onSave={(stepsOn, config) => saveConfig(configuring.id, stepsOn, config)}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   WORKFLOW CARD
   ═══════════════════════════════════════════════════════════════ */
function WorkflowCard({ def, state, onToggle, onConfigure, onRun, onHistory }) {
  const Icon = def.icon;
  const activeSteps = def.steps.filter((s) => state.stepsOn[s.id]).length;

  return (
    <div className={`group relative flex flex-col overflow-hidden rounded-2xl border-2 bg-white shadow-sm transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_20px_45px_-15px_rgba(227,28,121,0.25)] ${state.enabled ? 'border-brand-lilac/80 hover:border-brand-magenta/50' : 'border-brand-lilac/60 opacity-80'}`}>
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />

      <div className="flex flex-1 flex-col p-5">
        {/* Head */}
        <div className="flex items-start gap-3">
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-md transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3 ${state.enabled ? '' : 'grayscale'}`}>
            <Icon size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-display text-base font-semibold text-brand-ink">{def.name}</p>
              <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ring-1 ${state.enabled ? TONES.emerald : TONES.slate}`}>
                {state.enabled ? 'Active' : 'Paused'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-brand-ink/55">{def.description}</p>
          </div>
          <Toggle checked={state.enabled} onChange={onToggle} label={`${state.enabled ? 'Pause' : 'Activate'} ${def.name} automation`} />
        </div>

        {/* Trigger */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-brand-lilac/60 bg-gradient-to-br from-brand-mist/80 to-brand-mist/40 px-3 py-2.5">
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ring-1 ${TONES[def.tone]}`}>
            <Zap size={13} />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">When</p>
            <p className="truncate text-xs font-semibold text-brand-ink">{def.trigger}</p>
          </div>
        </div>

        {/* Flow */}
        <div className="mt-3">
          <p className="mb-2 flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">
            <span>Then automatically</span>
            <span>{activeSteps}/{def.steps.length} steps on</span>
          </p>
          <ol className="space-y-1.5">
            {def.steps.map((s, i) => {
              const on = !!state.stepsOn[s.id];
              const StepIcon = s.icon;
              return (
                <li key={s.id} className="flex items-center gap-2.5">
                  <span className="flex w-4 shrink-0 flex-col items-center">
                    <span className="font-mono text-[9px] font-bold text-brand-ink/40">{i + 1}</span>
                  </span>
                  <span className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-lg border px-2.5 py-1.5 transition-colors ${on ? 'border-brand-lilac/70 bg-white' : 'border-dashed border-brand-lilac/60 bg-brand-mist/30'}`}>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${on ? 'bg-brand-lilac/50 text-brand-magenta' : 'bg-slate-100 text-slate-400'}`}>
                      <StepIcon size={12} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-xs font-semibold ${on ? 'text-brand-ink' : 'text-brand-ink/40 line-through'}`}>{s.label}</span>
                      <span className="block truncate text-[10px] text-brand-ink/50">{s.detail}</span>
                    </span>
                    {on ? <CheckCircle2 size={13} className="shrink-0 text-emerald-500" /> : <span className="shrink-0 text-[9px] font-bold uppercase text-brand-ink/40">Off</span>}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Meta */}
        <div className="mt-4 grid grid-cols-2 gap-2 text-center">
          <MiniMetric label="Total runs" value={state.runs} />
          <MiniMetric label="Last run" value={timeAgo(state.lastRun)} small />
        </div>

        {/* Actions */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button type="button" onClick={onConfigure} className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple px-2 py-2 text-xs font-semibold text-white shadow-card transition-all hover:brightness-110">
            <Settings2 size={12} className="shrink-0" /> <span className="truncate">Configure</span>
          </button>
          <button
            type="button"
            onClick={onRun}
            className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white px-2 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta"
          >
            <Play size={12} className="shrink-0" /> <span className="truncate">Run test</span>
          </button>
          <button
            type="button"
            onClick={onHistory}
            className="flex min-w-0 items-center justify-center gap-1.5 rounded-xl border border-brand-lilac bg-white px-2 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta"
          >
            <History size={12} className="shrink-0" /> <span className="truncate">History</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   RUN ROW
   ═══════════════════════════════════════════════════════════════ */
function RunRow({ run: r }) {
  const [open, setOpen] = useState(false);
  const def = WORKFLOW_DEFS.find((d) => d.id === r.workflowId);
  const Icon = def?.icon || Workflow;
  const tone = def?.tone || 'purple';
  const doneCount = r.steps.filter((s) => s.done).length;

  return (
    <div className="rounded-xl border-2 border-brand-lilac/70 bg-white transition-all hover:border-brand-magenta/30 hover:shadow-md">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left sm:flex-nowrap"
      >
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${TONES[tone]}`}>
          <Icon size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-brand-ink">{r.workflowName}</p>
            <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${r.status === 'Success' ? TONES.emerald : TONES.amber}`}>{r.status}</span>
          </div>
          <p className="truncate text-xs text-brand-ink/60">
            {r.leadName} <span className="text-brand-magenta">·</span> {r.trigger}
          </p>
        </div>
        <span className="hidden shrink-0 rounded-full bg-brand-lilac/60 px-2.5 py-1 text-[10px] font-bold text-brand-purple md:inline-block">
          {r.mode}
        </span>
        <div className="shrink-0 text-right text-[11px]">
          <p className="font-semibold text-brand-ink/70">{doneCount}/{r.steps.length} steps</p>
          <p className="text-brand-ink/50">{formatDateTime(r.at)}</p>
        </div>
      </button>

      {open && (
        <ol className="space-y-2 border-t border-brand-lilac/60 bg-brand-mist/30 px-5 py-4">
          {r.steps.map((s) => (
            <li key={s.id} className="flex items-start gap-2.5 text-xs">
              {s.done
                ? <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
                : <AlertCircle size={14} className="mt-0.5 shrink-0 text-slate-400" />}
              <span className="min-w-0">
                <span className={`font-semibold ${s.done ? 'text-brand-ink' : 'text-brand-ink/50'}`}>{s.label}</span>
                <span className="text-brand-ink/50"> — {s.detail}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   CONFIGURE MODAL
   ═══════════════════════════════════════════════════════════════ */
function ConfigModal({ def, state, onClose, onSave }) {
  useLockBodyScroll();
  useEscape(onClose);

  const [stepsOn, setStepsOn] = useState(() => ({ ...state.stepsOn }));
  const [config, setConfig] = useState(() => ({ ...state.config }));

  const Icon = def.icon;
  const dirty =
    JSON.stringify(stepsOn) !== JSON.stringify(state.stepsOn) ||
    JSON.stringify(config) !== JSON.stringify(state.config);

  const toggleStep = (id) => setStepsOn((p) => ({ ...p, [id]: !p[id] }));
  const setField = (key, value) => setConfig((p) => ({ ...p, [key]: value }));
  const reset = () => {
    setStepsOn(Object.fromEntries(def.steps.map((s) => [s.id, true])));
    setConfig({ ...def.defaults });
  };

  const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
  const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = { ...config };
    def.fields.forEach((f) => {
      if (f.type === 'number') clean[f.key] = clampNum(clean[f.key], f);
    });
    onSave(stepsOn, clean);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`Configure ${def.name}`}>
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <Icon size={14} />
            </span>
            <div>
              <h2 className="font-display text-[15px] font-bold leading-tight text-brand-ink">Configure {def.name}</h2>
              <p className="text-[11px] text-brand-ink/50">When: {def.trigger}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto overscroll-contain p-6">
          {/* Steps */}
          <div>
            <span className={labelCls}>Steps</span>
            <div className="space-y-1.5">
              {def.steps.map((s) => {
                const StepIcon = s.icon;
                const on = !!stepsOn[s.id];
                return (
                  <div key={s.id} className="flex items-center gap-3 rounded-xl border border-brand-lilac/70 bg-white px-3 py-2">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${on ? 'bg-brand-lilac/50 text-brand-magenta' : 'bg-slate-100 text-slate-400'}`}>
                      <StepIcon size={14} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-semibold text-brand-ink">{s.label}</span>
                      <span className="block truncate text-[10px] text-brand-ink/50">
                        {s.locked ? 'Always runs — required for this workflow' : s.detail}
                      </span>
                    </span>
                    {s.locked
                      ? <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES.slate}`}>Required</span>
                      : <Toggle checked={on} onChange={() => toggleStep(s.id)} label={`Toggle ${s.label}`} small />}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rules */}
          <div>
            <span className={labelCls}>Rules</span>
            <div className="space-y-3">
              {def.fields.map((f) => (
                <div key={f.key}>
                  {f.type === 'toggle' ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-lilac/70 bg-white px-3 py-2.5">
                      <span className="text-xs font-semibold text-brand-ink">{f.label}</span>
                      <Toggle checked={!!config[f.key]} onChange={() => setField(f.key, !config[f.key])} label={f.label} small />
                    </div>
                  ) : f.type === 'number' ? (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-brand-ink/70">{f.label}</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={f.min}
                          max={f.max}
                          value={config[f.key]}
                          onChange={(e) => setField(f.key, e.target.value === '' ? '' : Number(e.target.value))}
                          onBlur={() => setField(f.key, clampNum(config[f.key], f))}
                          className={`${inputCls} max-w-[120px]`}
                        />
                        <span className="text-xs font-semibold text-brand-ink/50">{f.suffix}</span>
                      </div>
                    </label>
                  ) : (
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-brand-ink/70">{f.label}</span>
                      <select value={config[f.key]} onChange={(e) => setField(f.key, e.target.value)} className={inputCls}>
                        {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </label>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-brand-lilac/70 bg-brand-mist/40 px-5 py-3">
          <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-brand-ink/60 hover:text-brand-magenta">
            <RotateCcw size={12} /> Reset defaults
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">
              Cancel
            </button>
            <button
              type="submit"
              disabled={!dirty}
              className="rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
            >
              Save changes
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SMALL SHARED PIECES
   ═══════════════════════════════════════════════════════════════ */
function Toggle({ checked, onChange, label, small = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-brand-magenta/30 ${small ? 'h-5 w-9' : 'h-6 w-11'} ${checked ? 'bg-gradient-to-r from-brand-magenta to-brand-purple' : 'bg-slate-300'}`}
    >
      <span
        className={`inline-block transform rounded-full bg-white shadow transition-transform duration-200 ${small ? 'h-4 w-4' : 'h-5 w-5'} ${checked ? (small ? 'translate-x-[18px]' : 'translate-x-[22px]') : 'translate-x-0.5'}`}
      />
    </button>
  );
}

function MiniMetric({ label, value, small = false }) {
  return (
    <div className="rounded-lg border border-brand-lilac/60 bg-white px-1.5 py-2">
      <p className={`font-display font-bold tabular-nums text-brand-ink ${small ? 'text-xs leading-5' : 'text-sm'}`}>{value}</p>
      <p className="font-mono text-[9px] uppercase tracking-wide text-brand-ink/50">{label}</p>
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

/* ═══════════════════════════════════════════════════════════════
   LEAF COMPONENTS (same as LMAssignment)
   ═══════════════════════════════════════════════════════════════ */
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

const EmptyState = memo(function EmptyState({ icon: Icon = Workflow, message, hint }) {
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