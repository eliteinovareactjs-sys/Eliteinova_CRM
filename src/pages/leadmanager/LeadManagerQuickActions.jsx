// src/pages/leadmanager/LeadManagerQuickActions.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Zap, Search, X, CheckCircle2, AlertCircle, Building2, UserPlus, UserCheck, Phone,
  CalendarClock, MessageCircle, Smartphone, Mail, StickyNote, RefreshCw, Star, Shuffle,
  BadgeCheck, XCircle, Layers, UserMinus, Clock, Activity, History, Globe, Tag,
  Megaphone, ChevronRight, MousePointerClick,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const CLOSED_STATUSES = ['won', 'lost', 'invalid'];
const ALL_STATUSES = ['Fresh', 'Follow Up', 'Qualified', 'Won', 'Lost', 'Missed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const SOURCES = ['Website', 'Google Ads', 'Facebook', 'Instagram', 'Referral', 'Walk-in', 'Phone Call', 'Other'];
const CATEGORIES = ['Residential', 'Commercial', 'Investment', 'Rental', 'Other'];
const CLOSE_REASONS = ['Not interested', 'Budget mismatch', 'Chose a competitor', 'Unreachable', 'Duplicate lead', 'Invalid details', 'Other'];
const FOLLOWUP_TYPES = ['Call', 'WhatsApp', 'Email', 'Site Visit', 'Meeting'];
const CALL_OUTCOMES = ['Connected', 'No answer', 'Busy', 'Wrong number', 'Call back later'];
const PICKER_LIMIT = 5;
const LOG_LIMIT = 8;

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');
const isAssigned = (l) => !!l.assignedAgent && norm(l.assignedAgent) !== 'unassigned';
const isOpen = (l) => !CLOSED_STATUSES.includes(norm(l.status));

const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadSource = (l) => l.leadSource || 'Unknown';
const leadCampaign = (l) => l.campaign || '';
const leadCategory = (l) => l.category || 'Other';
const leadPriority = (l) => l.priority || 'Medium';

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
const PRIORITY_TONES = { Low: 'slate', Medium: 'blue', High: 'amber', Urgent: 'rose' };

const STAT_THEMES = {
  purple:  { border: 'border-violet-200 hover:border-violet-400', bg: 'bg-violet-50', fg: 'text-brand-purple', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(139,47,214,0.55)]', bar: 'from-brand-purple to-brand-magenta' },
  emerald: { border: 'border-emerald-200 hover:border-emerald-400', bg: 'bg-emerald-50', fg: 'text-emerald-600', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(16,185,129,0.5)]', bar: 'from-emerald-500 to-emerald-400' },
  amber:   { border: 'border-amber-200 hover:border-amber-400', bg: 'bg-amber-50', fg: 'text-amber-600', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(245,158,11,0.5)]', bar: 'from-amber-500 to-orange-400' },
  rose:    { border: 'border-rose-200 hover:border-rose-400', bg: 'bg-rose-50', fg: 'text-brand-magenta', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(227,28,121,0.55)]', bar: 'from-brand-magenta to-brand-purple' },
};

/* The 13 one-click actions, grouped for the grid */
const ACTIONS = {
  add:        { label: 'Add Lead',           icon: UserPlus,      tone: 'purple',  desc: 'Capture a new lead',               needsLead: false },
  assign:     { label: 'Assign Lead',        icon: UserCheck,     tone: 'purple',  desc: 'Give a lead an owner',             needsLead: true },
  reassign:   { label: 'Reassign Lead',      icon: Shuffle,       tone: 'amber',   desc: 'Move to a different agent',        needsLead: true },
  call:       { label: 'Call Lead',          icon: Phone,         tone: 'emerald', desc: 'Dial and log the call',            needsLead: true },
  whatsapp:   { label: 'Send WhatsApp',      icon: MessageCircle, tone: 'emerald', desc: 'Open a WhatsApp chat',             needsLead: true },
  sms:        { label: 'Send SMS',           icon: Smartphone,    tone: 'blue',    desc: 'Send a text message',              needsLead: true },
  email:      { label: 'Send Email',         icon: Mail,          tone: 'blue',    desc: 'Compose an email',                 needsLead: true },
  followup:   { label: 'Schedule Follow-up', icon: CalendarClock, tone: 'amber',   desc: 'Set the next follow-up',           needsLead: true },
  note:       { label: 'Add Note',           icon: StickyNote,    tone: 'slate',   desc: 'Record an update',                 needsLead: true },
  status:     { label: 'Change Status',      icon: RefreshCw,     tone: 'purple',  desc: 'Move the lead along the pipeline', needsLead: true },
  priority:   { label: 'Change Priority',    icon: Star,          tone: 'amber',   desc: 'Mark how urgent it is',            needsLead: true },
  convert:    { label: 'Convert Lead',       icon: BadgeCheck,    tone: 'emerald', desc: 'Mark the lead as won',             needsLead: true },
  close:      { label: 'Close Lead',         icon: XCircle,       tone: 'rose',    desc: 'Close it with a reason',           needsLead: true },
};

const GROUPS = [
  { title: 'Create & Assign', keys: ['add', 'assign', 'reassign'] },
  { title: 'Communicate',     keys: ['call', 'whatsapp', 'sms', 'email'] },
  { title: 'Track & Update',  keys: ['followup', 'note', 'status', 'priority'] },
  { title: 'Outcome',         keys: ['convert', 'close'] },
];

const MESSAGE_TEMPLATES = [
  'Hi {name}, thanks for your interest. When would be a good time to talk?',
  'Hi {name}, just following up on your enquiry. Can I help with anything?',
  'Hi {name}, we tried reaching you. Please let us know a convenient time.',
];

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
const formatDateTime = (d) => {
  const t = toTime(d);
  return Number.isNaN(t)
    ? '—'
    : new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const formatDate = (d) => {
  const t = toTime(d);
  return Number.isNaN(t)
    ? '—'
    : new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
const isToday = (d) => {
  const t = toTime(d);
  return !Number.isNaN(t) && new Date(t).toDateString() === new Date().toDateString();
};

const digitsOnly = (v) => String(v ?? '').replace(/\D/g, '');
const telNumber = (v) => String(v ?? '').replace(/[^\d+]/g, '');
const waNumber = (v) => {
  const d = digitsOnly(v);
  return d.length === 10 ? `91${d}` : d; // add India code for 10-digit numbers
};
const fill = (tpl, lead) => tpl.replace('{name}', String(lead?.name || 'there').split(' ')[0]);

const toLocalDateInput = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/* Opens tel:, sms:, mailto: and wa.me links */
const openLink = (url, newTab = false) => {
  if (typeof window === 'undefined') return;
  if (newTab) window.open(url, '_blank', 'noopener,noreferrer');
  else window.location.href = url;
};

/* Every lead gets a guaranteed unique id */
const buildLeads = (websiteId) =>
  (LEADS || [])
    .filter((l) => (l.websiteId ?? l.projectId) === websiteId)
    .map((l, i) => ({
      ...l,
      id: l.id ?? `lead-${i}`,
      status: l.status || 'Fresh',
      priority: l.priority || 'Medium',
      assignedAgent: l.assignedAgent || 'Unassigned',
      notes: l.notes || [],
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

/* Why an action cannot run on the selected lead (null = available) */
function disabledReason(key, lead) {
  const a = ACTIONS[key];
  if (!a.needsLead) return null;
  if (!lead) return 'Select a lead first';
  if (key === 'reassign' && !isAssigned(lead)) return 'Lead has no owner yet';
  if (key === 'assign' && isAssigned(lead)) return 'Lead already has an owner';
  if ((key === 'convert' || key === 'close') && !isOpen(lead)) return 'Lead is already closed';
  if (key === 'call' && !leadPhone(lead)) return 'No phone number';
  if ((key === 'whatsapp' || key === 'sms') && !digitsOnly(leadPhone(lead))) return 'No phone number';
  if (key === 'email' && !leadEmail(lead)) return 'No email address';
  return null;
}

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LeadManagerQuickActions() {
  const { activeWebsiteId, activeWebsite, user } = useAuth();
  const actor = user?.name || 'Admin';

  const agents = useMemo(
    () => (AGENTS || []).filter((a) => (a.websiteId ?? a.projectId) === activeWebsiteId),
    [activeWebsiteId]
  );

  const [leads, setLeads] = useState(() => buildLeads(activeWebsiteId));
  const [log, setLog] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [search, setSearch] = useState('');
  const [activeAction, setActiveAction] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  /* Reset on project change */
  useEffect(() => {
    setLeads(buildLeads(activeWebsiteId));
    setLog([]);
    setSelectedId(null);
    setSearch('');
    setActiveAction(null);
  }, [activeWebsiteId]);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  /* ========== DERIVED DATA ========== */
  const selectedLead = useMemo(() => leads.find((l) => l.id === selectedId) || null, [leads, selectedId]);

  const stats = useMemo(() => ({
    total: leads.length,
    open: leads.filter(isOpen).length,
    unassigned: leads.filter((l) => !isAssigned(l)).length,
    followUps: leads.filter((l) => l.followUp && isToday(l.followUp.at)).length,
    actionsToday: log.filter((e) => isToday(e.at)).length,
  }), [leads, log]);

  const pickerRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = q
      ? leads.filter((l) =>
          [l.name, leadPhone(l), leadEmail(l), leadCampaign(l), l.assignedAgent]
            .some((v) => String(v ?? '').toLowerCase().includes(q)))
      : leads;
    return { rows: rows.slice(0, PICKER_LIMIT), total: rows.length };
  }, [leads, search]);

  const agentOf = useCallback(
    (l) => agents.find((a) => (l.assignedAgentId && a.id === l.assignedAgentId) || a.name === l.assignedAgent) || null,
    [agents]
  );

  /* ========== CORE ACTION ========== */
  const record = useCallback((actionKey, lead, detail) => {
    setLog((prev) => [
      { id: `ACT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, actionKey, leadName: lead?.name || 'New lead', detail, by: actor, at: new Date().toISOString() },
      ...prev,
    ]);
  }, [actor]);

  const patchLead = useCallback((id, patch) => {
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, ...(typeof patch === 'function' ? patch(l) : patch) } : l)));
  }, []);

  const handleSubmit = (key, lead, p) => {
    const now = new Date().toISOString();

    switch (key) {
      case 'add': {
        const agent = agents.find((a) => a.id === p.agentId);
        const id = `lead-${Date.now()}`;
        const created = {
          id,
          websiteId: activeWebsiteId,
          name: p.name.trim(),
          phone: p.phone.trim(),
          email: p.email.trim(),
          leadSource: p.source,
          category: p.category,
          priority: p.priority,
          status: 'Fresh',
          assignedAgent: agent ? agent.name : 'Unassigned',
          assignedAgentId: agent ? agent.id : '',
          assignedAt: agent ? now : null,
          createdAt: now,
          notes: p.note.trim() ? [{ text: p.note.trim(), by: actor, at: now }] : [],
        };
        setLeads((prev) => [created, ...prev]);
        setSelectedId(id);
        record('add', created, agent ? `Added and assigned to ${agent.name}` : 'Added to the unassigned pool');
        showToast(`${created.name} added as a new lead`);
        break;
      }
      case 'assign':
      case 'reassign': {
        const agent = agents.find((a) => a.id === p.agentId);
        if (!agent) return false;
        const from = isAssigned(lead) ? lead.assignedAgent : 'Unassigned';
        patchLead(lead.id, { assignedAgent: agent.name, assignedAgentId: agent.id, assignedAt: now });
        record(key, lead, `${from} → ${agent.name}${p.note.trim() ? ` · “${p.note.trim()}”` : ''}`);
        showToast(`${lead.name} ${key === 'assign' ? 'assigned to' : 'reassigned to'} ${agent.name}`);
        break;
      }
      case 'call': {
        patchLead(lead.id, (l) => ({
          lastContactedAt: now,
          notes: p.note.trim() ? [{ text: `Call (${p.outcome}): ${p.note.trim()}`, by: actor, at: now }, ...(l.notes || [])] : l.notes,
        }));
        record('call', lead, `Call to ${leadPhone(lead)} · ${p.outcome}`);
        openLink(`tel:${telNumber(leadPhone(lead))}`);
        showToast(`Calling ${lead.name}`);
        break;
      }
      case 'whatsapp': {
        patchLead(lead.id, { lastContactedAt: now });
        record('whatsapp', lead, p.message.trim() || 'Opened WhatsApp chat');
        openLink(`https://wa.me/${waNumber(leadPhone(lead))}?text=${encodeURIComponent(p.message.trim())}`, true);
        showToast(`WhatsApp opened for ${lead.name}`);
        break;
      }
      case 'sms': {
        patchLead(lead.id, { lastContactedAt: now });
        record('sms', lead, p.message.trim());
        openLink(`sms:${telNumber(leadPhone(lead))}?body=${encodeURIComponent(p.message.trim())}`);
        showToast(`SMS ready for ${lead.name}`);
        break;
      }
      case 'email': {
        patchLead(lead.id, { lastContactedAt: now });
        record('email', lead, p.subject.trim());
        openLink(`mailto:${leadEmail(lead)}?subject=${encodeURIComponent(p.subject.trim())}&body=${encodeURIComponent(p.message.trim())}`);
        showToast(`Email draft opened for ${lead.name}`);
        break;
      }
      case 'followup': {
        const at = new Date(`${p.date}T${p.time}`).toISOString();
        patchLead(lead.id, (l) => ({
          followUp: { at, type: p.type, note: p.note.trim() },
          status: norm(l.status) === 'fresh' ? 'Follow Up' : l.status,
        }));
        record('followup', lead, `${p.type} on ${formatDateTime(at)}${p.note.trim() ? ` · “${p.note.trim()}”` : ''}`);
        showToast(`Follow-up scheduled for ${formatDateTime(at)}`);
        break;
      }
      case 'note': {
        patchLead(lead.id, (l) => ({ notes: [{ text: p.note.trim(), by: actor, at: now }, ...(l.notes || [])] }));
        record('note', lead, p.note.trim());
        showToast('Note added');
        break;
      }
      case 'status': {
        if (p.status === lead.status) return 'unchanged';
        patchLead(lead.id, {
          status: p.status,
          ...(p.status === 'Won' ? { convertedAt: now } : {}),
          ...(p.status === 'Lost' ? { closedAt: now } : {}),
        });
        record('status', lead, `${lead.status} → ${p.status}`);
        showToast(`Status changed to ${p.status}`);
        break;
      }
      case 'priority': {
        if (p.priority === leadPriority(lead)) return 'unchanged';
        patchLead(lead.id, { priority: p.priority });
        record('priority', lead, `${leadPriority(lead)} → ${p.priority}`);
        showToast(`Priority set to ${p.priority}`);
        break;
      }
      case 'convert': {
        patchLead(lead.id, (l) => ({
          status: 'Won',
          convertedAt: now,
          notes: p.note.trim() ? [{ text: `Converted: ${p.note.trim()}`, by: actor, at: now }, ...(l.notes || [])] : l.notes,
        }));
        record('convert', lead, `Converted${p.note.trim() ? ` · “${p.note.trim()}”` : ''}`);
        showToast(`${lead.name} converted`);
        break;
      }
      case 'close': {
        patchLead(lead.id, (l) => ({
          status: 'Lost',
          closedReason: p.reason,
          closedAt: now,
          notes: p.note.trim() ? [{ text: `Closed (${p.reason}): ${p.note.trim()}`, by: actor, at: now }, ...(l.notes || [])] : l.notes,
        }));
        record('close', lead, `Closed · ${p.reason}`);
        showToast(`${lead.name} closed`);
        break;
      }
      default:
        return false;
    }
    setActiveAction(null);
    return true;
  };

  const startAction = (key) => {
    const reason = disabledReason(key, selectedLead);
    if (reason) {
      showToast(reason, 'error');
      return;
    }
    setActiveAction(key);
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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Manager Quick Actions</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Zap size={13} className="text-brand-magenta" />
              Quickly access frequently used lead management operations
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => startAction('add')}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5"
            >
              <UserPlus size={13} /> Add Lead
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
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Quick Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {stats.open} open lead{stats.open === 1 ? '' : 's'} ready for action
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Layers}        label="Total Leads"       value={stats.total}        color="purple" />
            <StatCard icon={Activity}      label="Open Leads"        value={stats.open}         color="emerald" />
            <StatCard icon={UserMinus}     label="Unassigned"        value={stats.unassigned}   color="rose" />
            <StatCard icon={CalendarClock} label="Follow-ups Today"  value={stats.followUps}    color="amber" />
            <StatCard icon={Zap}           label="Actions Today"     value={stats.actionsToday} color="purple" />
          </div>
        </div>

        {/* LEAD PICKER */}
        <Panel
          title="Select a Lead"
          subtitle={selectedLead ? `Actions below will apply to ${selectedLead.name}` : 'Pick the lead you want to act on'}
          icon={MousePointerClick}
          action={
            selectedLead && (
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-magenta hover:bg-brand-magenta/10"
              >
                <X size={12} /> Clear
              </button>
            )
          }
        >
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <div className="relative mb-3">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, phone, email, campaign or agent"
                  className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                />
              </div>

              {leads.length === 0 ? (
                <EmptyState icon={Layers} message="No leads yet" hint="Use Add Lead to create the first one." compact />
              ) : pickerRows.rows.length === 0 ? (
                <EmptyState icon={Search} message="No leads match your search" compact />
              ) : (
                <div className="space-y-1.5">
                  {pickerRows.rows.map((l) => {
                    const on = l.id === selectedId;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => setSelectedId(on ? null : l.id)}
                        className={`flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left transition-all ${
                          on ? 'border-brand-magenta/50 bg-brand-magenta/[0.06] shadow-sm' : 'border-brand-lilac/70 bg-white hover:border-brand-magenta/30'
                        }`}
                      >
                        <Avatar name={l.name} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold text-brand-ink">{l.name || 'Unnamed lead'}</span>
                          <span className="block truncate text-[10px] text-brand-ink/50">{leadPhone(l) || '—'} · {isAssigned(l) ? l.assignedAgent : 'Unassigned'}</span>
                        </span>
                        <StatusChip status={l.status} />
                        {on && <CheckCircle2 size={15} className="shrink-0 text-brand-magenta" />}
                      </button>
                    );
                  })}
                  {pickerRows.total > pickerRows.rows.length && (
                    <p className="pt-1 text-center text-[11px] text-brand-ink/50">
                      Showing {pickerRows.rows.length} of {pickerRows.total} — search to narrow down
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Selected lead summary */}
            <div>
              {selectedLead ? (
                <SelectedLeadCard lead={selectedLead} agent={agentOf(selectedLead)} />
              ) : (
                <div className="flex h-full min-h-[180px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-brand-lilac bg-brand-mist/30 p-6 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-lilac text-brand-magenta">
                    <MousePointerClick size={18} />
                  </span>
                  <p className="text-sm font-semibold text-brand-ink">No lead selected</p>
                  <p className="max-w-xs text-xs text-brand-ink/50">
                    Choose a lead on the left to unlock call, message, follow-up and status actions.
                  </p>
                </div>
              )}
            </div>
          </div>
        </Panel>

        {/* ACTION GRID */}
        <Panel title="Quick Actions" subtitle="One click to the most common lead operations" icon={Zap}>
          <div className="space-y-6">
            {GROUPS.map((g) => (
              <div key={g.title}>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">{g.title}</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {g.keys.map((key) => (
                    <ActionTile
                      key={key}
                      actionKey={key}
                      reason={disabledReason(key, selectedLead)}
                      onClick={() => startAction(key)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>

        {/* RECENT ACTIVITY */}
        <Panel title="Recent Actions" subtitle={`${log.length} action${log.length === 1 ? '' : 's'} this session`} icon={History}>
          {log.length === 0 ? (
            <EmptyState icon={History} message="No quick actions yet" hint="Every action you take here is recorded with who did it and when." />
          ) : (
            <div className="space-y-2">
              {log.slice(0, LOG_LIMIT).map((e) => <LogRow key={e.id} entry={e} />)}
              {log.length > LOG_LIMIT && (
                <p className="pt-1 text-center text-[11px] text-brand-ink/50">+{log.length - LOG_LIMIT} older action{log.length - LOG_LIMIT === 1 ? '' : 's'}</p>
              )}
            </div>
          )}
        </Panel>

        {/* MODAL */}
        {activeAction && (
          <ActionModal
            actionKey={activeAction}
            lead={ACTIONS[activeAction].needsLead ? selectedLead : null}
            agents={agents}
            onClose={() => setActiveAction(null)}
            onSubmit={(p) => handleSubmit(activeAction, selectedLead, p)}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ACTION TILE
   ═══════════════════════════════════════════════════════════════ */
function ActionTile({ actionKey, reason, onClick }) {
  const a = ACTIONS[actionKey];
  const Icon = a.icon;
  const disabled = !!reason;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-disabled={disabled}
      title={reason || a.label}
      className={`group relative flex items-center gap-3 overflow-hidden rounded-2xl border-2 bg-white p-4 text-left shadow-sm transition-all duration-300 ${
        disabled
          ? 'cursor-not-allowed border-brand-lilac/50 opacity-55'
          : 'border-brand-lilac/80 hover:-translate-y-1 hover:border-brand-magenta/50 hover:shadow-[0_16px_36px_-14px_rgba(227,28,121,0.3)]'
      }`}
    >
      {!disabled && (
        <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />
      )}
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-500 ${disabled ? TONES.slate : `${TONES[a.tone]} group-hover:scale-110 group-hover:rotate-3`}`}>
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-brand-ink">{a.label}</span>
        <span className="block truncate text-[11px] text-brand-ink/55">{reason || a.desc}</span>
      </span>
      {!disabled && <ChevronRight size={14} className="shrink-0 text-brand-ink/30 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-magenta" />}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SELECTED LEAD CARD
   ═══════════════════════════════════════════════════════════════ */
function SelectedLeadCard({ lead: l, agent }) {
  const notes = l.notes || [];
  return (
    <div className="rounded-xl border border-brand-lilac/70 bg-gradient-to-br from-brand-mist/70 to-white p-4">
      <div className="flex items-start gap-3">
        <Avatar name={l.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-semibold text-brand-ink">{l.name || 'Unnamed lead'}</p>
          <p className="truncate text-xs text-brand-ink/50">{leadPhone(l) || '—'}{leadEmail(l) ? ` · ${leadEmail(l)}` : ''}</p>
        </div>
        <StatusChip status={l.status} />
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold ring-1 ${TONES[PRIORITY_TONES[leadPriority(l)] || 'slate']}`}>
          <Star size={10} /> {leadPriority(l)}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-lilac/60 px-2.5 py-1 text-[10px] font-bold text-brand-purple">
          <Globe size={10} /> {leadSource(l)}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-lilac/60 px-2.5 py-1 text-[10px] font-bold text-brand-purple">
          <Tag size={10} /> {leadCategory(l)}
        </span>
        {leadCampaign(l) && (
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-lilac/60 px-2.5 py-1 text-[10px] font-bold text-brand-purple">
            <Megaphone size={10} /> {leadCampaign(l)}
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
        <div className="rounded-lg border border-brand-lilac/60 bg-white px-3 py-2">
          <p className="font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">Owner</p>
          <p className="truncate font-semibold text-brand-ink">{isAssigned(l) ? l.assignedAgent : 'Unassigned'}</p>
          {agent?.team && <p className="truncate text-[10px] text-brand-ink/50">{agent.team}</p>}
        </div>
        <div className="rounded-lg border border-brand-lilac/60 bg-white px-3 py-2">
          <p className="font-mono text-[9px] uppercase tracking-wider text-brand-ink/50">Next follow-up</p>
          <p className="truncate font-semibold text-brand-ink">{l.followUp ? formatDateTime(l.followUp.at) : 'Not scheduled'}</p>
          {l.followUp && <p className="truncate text-[10px] text-brand-ink/50">{l.followUp.type}</p>}
        </div>
      </div>

      {(notes.length > 0 || l.lastContactedAt) && (
        <div className="mt-3 rounded-lg border border-brand-lilac/60 bg-white px-3 py-2 text-xs">
          {l.lastContactedAt && (
            <p className="flex items-center gap-1.5 text-brand-ink/60">
              <Clock size={11} /> Last contacted {formatDateTime(l.lastContactedAt)}
            </p>
          )}
          {notes[0] && (
            <p className="mt-1 line-clamp-2 italic text-brand-ink/70">“{notes[0].text}”</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LOG ROW
   ═══════════════════════════════════════════════════════════════ */
function LogRow({ entry: e }) {
  const a = ACTIONS[e.actionKey] || ACTIONS.note;
  const Icon = a.icon;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-brand-lilac/70 bg-white px-4 py-3 transition-all hover:border-brand-magenta/30 hover:shadow-md sm:flex-nowrap">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${TONES[a.tone]}`}>
        <Icon size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-brand-ink">{e.leadName}</p>
          <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES[a.tone]}`}>{a.label}</span>
        </div>
        <p className="truncate text-xs text-brand-ink/60">{e.detail}</p>
      </div>
      <div className="shrink-0 text-right text-[11px]">
        <p className="font-semibold text-brand-ink/70">by {e.by}</p>
        <p className="text-brand-ink/50">{formatDateTime(e.at)}</p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ACTION MODAL — one form per action
   ═══════════════════════════════════════════════════════════════ */
function ActionModal({ actionKey, lead, agents, onClose, onSubmit }) {
  useLockBodyScroll();
  useEscape(onClose);

  const a = ACTIONS[actionKey];
  const Icon = a.icon;
  const tomorrow = useMemo(() => { const d = new Date(); d.setDate(d.getDate() + 1); return d; }, []);

  const [f, setF] = useState(() => ({
    // add lead
    name: '', phone: '', email: '', source: SOURCES[0], category: CATEGORIES[0],
    // shared
    agentId: '', priority: lead ? leadPriority(lead) : 'Medium', note: '',
    // call
    outcome: CALL_OUTCOMES[0],
    // messaging
    message: lead ? fill(MESSAGE_TEMPLATES[0], lead) : '',
    subject: lead
      ? (lead.name ? `Following up on your enquiry, ${String(lead.name).split(' ')[0]}` : 'Following up on your enquiry')
      : '',
    // follow-up
    date: toLocalDateInput(tomorrow), time: '10:00', type: FOLLOWUP_TYPES[0],
    // status
    status: lead?.status || 'Fresh',
    // close
    reason: CLOSE_REASONS[0],
  }));
  const [error, setError] = useState('');

  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setError(''); };

  const eligibleAgents = useMemo(
    () => agents.filter((ag) => !(actionKey === 'reassign' && lead && (ag.name === lead.assignedAgent || ag.id === lead.assignedAgentId))),
    [agents, actionKey, lead]
  );

  const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
  const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';

  const submitLabel = {
    add: 'Add Lead', assign: 'Assign', reassign: 'Reassign', call: 'Start Call',
    whatsapp: 'Open WhatsApp', sms: 'Open SMS', email: 'Open Email', followup: 'Schedule',
    note: 'Save Note', status: 'Update Status', priority: 'Update Priority',
    convert: 'Convert Lead', close: 'Close Lead',
  }[actionKey];

  const validate = () => {
    switch (actionKey) {
      case 'add':
        if (!f.name.trim()) return 'Enter the lead’s name';
        if (digitsOnly(f.phone).length < 7) return 'Enter a valid phone number';
        if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) return 'Enter a valid email address';
        return '';
      case 'assign':
      case 'reassign':
        return f.agentId ? '' : 'Choose an agent';
      case 'whatsapp':
      case 'sms':
        return f.message.trim() ? '' : 'Write a message first';
      case 'email':
        if (!f.subject.trim()) return 'Add a subject';
        return f.message.trim() ? '' : 'Write a message first';
      case 'followup': {
        if (!f.date || !f.time) return 'Choose a date and time';
        return new Date(`${f.date}T${f.time}`).getTime() < Date.now() ? 'Follow-up must be in the future' : '';
      }
      case 'note':
        return f.note.trim() ? '' : 'Write a note first';
      default:
        return '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const msg = validate();
    if (msg) return setError(msg);
    const result = onSubmit(f);
    if (result === 'unchanged') setError('Nothing to change — pick a different value');
    else if (result === false) setError('Something went wrong. Please try again.');
  };

  const TemplateChips = () => (
    <div className="mb-2 flex flex-wrap gap-1.5">
      {MESSAGE_TEMPLATES.map((t, i) => (
        <button
          key={i}
          type="button"
          onClick={() => set('message', fill(t, lead))}
          className="rounded-full border border-brand-lilac bg-white px-2.5 py-1 text-[10px] font-semibold text-brand-ink/70 hover:border-brand-magenta/40 hover:text-brand-magenta"
        >
          Template {i + 1}
        </button>
      ))}
    </div>
  );

  const AgentSelect = () => (
    <label className="block">
      <span className={labelCls}>{actionKey === 'add' ? 'Assign to (optional)' : actionKey === 'reassign' ? 'Reassign to' : 'Assign to'}</span>
      <select value={f.agentId} onChange={(e) => set('agentId', e.target.value)} className={inputCls}>
        <option value="">{actionKey === 'add' ? 'Leave unassigned' : 'Choose an agent…'}</option>
        {eligibleAgents.map((ag) => (
          <option key={ag.id} value={ag.id}>
            {ag.name}{ag.team ? ` · ${ag.team}` : ''}{ag.status && ag.status !== 'Active' ? ` · ${ag.status}` : ''}
          </option>
        ))}
      </select>
    </label>
  );

  const NoteField = ({ label = 'Note (optional)', placeholder = 'Add a short note…', rows = 2 } = {}) => (
    <label className="block">
      <span className={labelCls}>{label}</span>
      <textarea value={f.note} onChange={(e) => set('note', e.target.value)} rows={rows} placeholder={placeholder} className={`${inputCls} resize-none`} />
    </label>
  );

  const ChoiceRow = ({ options, value, onPick }) => (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value === o;
        return (
          <button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => onPick(o)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${
              on ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/60 hover:bg-brand-lilac/30'
            }`}
          >
            {o}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={a.label}>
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
              <h2 className="font-display text-[15px] font-bold leading-tight text-brand-ink">{a.label}</h2>
              <p className="text-[11px] text-brand-ink/50">{lead ? `For ${lead.name}` : a.desc}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto overscroll-contain p-6">
          {/* Lead strip */}
          {lead && (
            <div className="flex items-center gap-3 rounded-xl border border-brand-lilac/70 bg-brand-mist/40 p-3">
              <Avatar name={lead.name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-brand-ink">{lead.name}</p>
                <p className="truncate text-[11px] text-brand-ink/50">
                  {leadPhone(lead) || '—'} · {isAssigned(lead) ? lead.assignedAgent : 'Unassigned'}
                </p>
              </div>
              <StatusChip status={lead.status} />
            </div>
          )}

          {actionKey === 'add' && (
            <>
              <label className="block">
                <span className={labelCls}>Full name</span>
                <input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Aarav Mehta" className={inputCls} autoFocus />
              </label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className={labelCls}>Phone</span>
                  <input value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+91 98765 43210" inputMode="tel" className={inputCls} />
                </label>
                <label className="block">
                  <span className={labelCls}>Email (optional)</span>
                  <input value={f.email} onChange={(e) => set('email', e.target.value)} placeholder="name@example.com" inputMode="email" className={inputCls} />
                </label>
                <label className="block">
                  <span className={labelCls}>Source</span>
                  <select value={f.source} onChange={(e) => set('source', e.target.value)} className={inputCls}>
                    {SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className={labelCls}>Category</span>
                  <select value={f.category} onChange={(e) => set('category', e.target.value)} className={inputCls}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
              </div>
              <div>
                <span className={labelCls}>Priority</span>
                {ChoiceRow({ options: PRIORITIES, value: f.priority, onPick: (v) => set('priority', v) })}
              </div>
              {AgentSelect()}
              {NoteField()}
            </>
          )}

          {(actionKey === 'assign' || actionKey === 'reassign') && (
            <>
              {AgentSelect()}
              {NoteField({ placeholder: 'Reason for this change…' })}
            </>
          )}

          {actionKey === 'call' && (
            <>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                <p className="flex items-center gap-2 font-semibold"><Phone size={13} /> {leadPhone(lead)}</p>
                <p className="mt-1 text-emerald-700/80">Your device will open its dialer. Log the outcome below so the team can see what happened.</p>
              </div>
              <div>
                <span className={labelCls}>Call outcome</span>
                {ChoiceRow({ options: CALL_OUTCOMES, value: f.outcome, onPick: (v) => set('outcome', v) })}
              </div>
              {NoteField({ placeholder: 'What was discussed?' })}
            </>
          )}

          {(actionKey === 'whatsapp' || actionKey === 'sms') && (
            <div>
              <span className={labelCls}>Message to {leadPhone(lead)}</span>
              {TemplateChips()}
              <textarea value={f.message} onChange={(e) => set('message', e.target.value)} rows={4} placeholder="Type your message…" className={`${inputCls} resize-none`} />
              {actionKey === 'sms' && <p className="mt-1 text-right font-mono text-[10px] text-brand-ink/50">{f.message.length} characters</p>}
            </div>
          )}

          {actionKey === 'email' && (
            <>
              <p className="text-xs text-brand-ink/60">To: <span className="font-semibold text-brand-ink">{leadEmail(lead)}</span></p>
              <label className="block">
                <span className={labelCls}>Subject</span>
                <input value={f.subject} onChange={(e) => set('subject', e.target.value)} className={inputCls} />
              </label>
              <div>
                <span className={labelCls}>Message</span>
                {TemplateChips()}
                <textarea value={f.message} onChange={(e) => set('message', e.target.value)} rows={5} placeholder="Write your email…" className={`${inputCls} resize-none`} />
              </div>
            </>
          )}

          {actionKey === 'followup' && (
            <>
              <div>
                <span className={labelCls}>Follow-up type</span>
                {ChoiceRow({ options: FOLLOWUP_TYPES, value: f.type, onPick: (v) => set('type', v) })}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className={labelCls}>Date</span>
                  <input type="date" min={toLocalDateInput(new Date())} value={f.date} onChange={(e) => set('date', e.target.value)} className={inputCls} />
                </label>
                <label className="block">
                  <span className={labelCls}>Time</span>
                  <input type="time" value={f.time} onChange={(e) => set('time', e.target.value)} className={inputCls} />
                </label>
              </div>
              {NoteField({ placeholder: 'What should be covered?' })}
            </>
          )}

          {actionKey === 'note' &&
            NoteField({ label: 'Note', placeholder: 'Write an update about this lead…', rows: 4 })}

          {actionKey === 'status' && (
            <div>
              <span className={labelCls}>New status</span>
              <div className="flex flex-wrap gap-2">
                {ALL_STATUSES.map((s) => {
                  const on = f.status === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set('status', s)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 transition-all ${TONES[STATUS_TONES[s] || 'slate']} ${on ? 'scale-105 shadow-sm ring-2' : 'opacity-60 hover:opacity-100'}`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {actionKey === 'priority' && (
            <div>
              <span className={labelCls}>New priority</span>
              <div className="flex flex-wrap gap-2">
                {PRIORITIES.map((p) => {
                  const on = f.priority === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={on}
                      onClick={() => set('priority', p)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 transition-all ${TONES[PRIORITY_TONES[p]]} ${on ? 'scale-105 shadow-sm ring-2' : 'opacity-60 hover:opacity-100'}`}
                    >
                      <Star size={11} /> {p}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {actionKey === 'convert' && (
            <>
              <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                <BadgeCheck size={14} className="mt-0.5 shrink-0" />
                The lead will be marked as Won and the conversion date recorded.
              </p>
              {NoteField({ placeholder: 'Deal details, value or next steps…' })}
            </>
          )}

          {actionKey === 'close' && (
            <>
              <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-600">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                The lead will be marked as Lost and removed from the agent’s open workload.
              </p>
              <label className="block">
                <span className={labelCls}>Reason</span>
                <select value={f.reason} onChange={(e) => set('reason', e.target.value)} className={inputCls}>
                  {CLOSE_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
              {NoteField()}
            </>
          )}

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
            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold text-white hover:-translate-y-0.5 ${
              actionKey === 'close'
                ? 'bg-rose-500 shadow-sm hover:bg-rose-600'
                : 'bg-gradient-to-r from-brand-magenta to-brand-purple shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)]'
            }`}
          >
            <Icon size={12} /> {submitLabel}
          </button>
        </div>
      </form>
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
};

function Avatar({ name, size = 'md' }) {
  return (
    <span className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-brand-magenta to-brand-purple font-bold text-white shadow-sm ${AVATAR_SIZES[size]}`}>
      {initials(name)}
    </span>
  );
}

function StatusChip({ status }) {
  const s = status || 'Fresh';
  return (
    <span className={`inline-flex h-7 w-24 shrink-0 items-center justify-center whitespace-nowrap rounded-full text-[10px] font-bold uppercase ring-1 ${TONES[STATUS_TONES[s] || 'slate']}`}>
      {s}
    </span>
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

const EmptyState = memo(function EmptyState({ icon: Icon = Zap, message, hint, compact = false }) {
  return (
    <div className={`flex flex-col items-center gap-3 text-center ${compact ? 'py-8' : 'py-14'}`}>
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