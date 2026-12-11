// src/pages/leadmanager/LeadProfile.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, UserRound, Phone, PhoneCall, PhoneOff, Mail, MessageCircle,
  MessageSquare, StickyNote, CalendarClock, RefreshCw, GitPullRequest, UserCog,
  UserPlus, Sparkles, Trophy, Archive, Flag, MapPin, Globe, Megaphone, Tag,
  Users, Calendar, Clock, Pencil, X, Search, CheckCircle2, AlertCircle,
  Building2, Hash, Send, Layers, Inbox, Activity, ChevronDown, Briefcase,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const TIMELINE_PAGE = 10;
const DEFAULT_TEAMS = ['Sales Team', 'Telecalling Team', 'Support Team'];

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');
const isAssignedName = (v) => !!v && norm(v) !== 'unassigned';

const STAGES = [
  { key: 'new',           label: 'New',            tone: 'purple' },
  { key: 'contacted',     label: 'Contacted',      tone: 'sky' },
  { key: 'interested',    label: 'Interested',     tone: 'indigo' },
  { key: 'followup',      label: 'Follow-Up',      tone: 'amber' },
  { key: 'qualified',     label: 'Qualified',      tone: 'teal' },
  { key: 'conversion',    label: 'Conversion',     tone: 'emerald' },
  { key: 'customer',      label: 'Customer',       tone: 'emerald' },
  { key: 'noanswer',      label: 'No Answer',      tone: 'slate' },
  { key: 'busy',          label: 'Busy',           tone: 'amber' },
  { key: 'notinterested', label: 'Not Interested', tone: 'rose' },
  { key: 'invalid',       label: 'Invalid',        tone: 'slate' },
  { key: 'lost',          label: 'Lost',           tone: 'rose' },
  { key: 'closed',        label: 'Closed',         tone: 'slate' },
];
const STAGE_BY_KEY = Object.fromEntries(STAGES.map((s) => [s.key, s]));
const CONVERTED_STAGES = ['conversion', 'customer'];
const CLOSURE_STAGES = ['notinterested', 'invalid', 'lost', 'closed'];

const STATUSES = [
  { value: 'New',         tone: 'purple' },
  { value: 'Open',        tone: 'sky' },
  { value: 'In Progress', tone: 'amber' },
  { value: 'On Hold',     tone: 'slate' },
  { value: 'Converted',   tone: 'emerald' },
  { value: 'Closed',      tone: 'rose' },
];
const statusTone = (s) => STATUSES.find((x) => x.value === s)?.tone || 'slate';

const deriveStatus = (stage) => {
  if (CONVERTED_STAGES.includes(stage)) return 'Converted';
  if (CLOSURE_STAGES.includes(stage)) return 'Closed';
  if (stage === 'new') return 'New';
  return 'In Progress';
};

const PRIORITIES = [
  { value: 'High',   label: 'High Priority',   dot: 'bg-rose-500',    chip: 'bg-rose-50 text-rose-600 border-rose-200' },
  { value: 'Medium', label: 'Medium Priority', dot: 'bg-amber-500',   chip: 'bg-amber-50 text-amber-600 border-amber-200' },
  { value: 'Low',    label: 'Low Priority',    dot: 'bg-emerald-500', chip: 'bg-emerald-50 text-emerald-600 border-emerald-200' },
];
const priorityMeta = (p) => PRIORITIES.find((x) => norm(x.value) === norm(p)) || PRIORITIES[1];

const TONES = {
  purple:  'bg-violet-100 text-brand-purple ring-violet-200',
  sky:     'bg-sky-100 text-sky-700 ring-sky-200',
  indigo:  'bg-indigo-100 text-indigo-700 ring-indigo-200',
  amber:   'bg-amber-100 text-amber-700 ring-amber-200',
  teal:    'bg-teal-100 text-teal-700 ring-teal-200',
  emerald: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  rose:    'bg-rose-100 text-brand-magenta ring-rose-200',
  slate:   'bg-slate-100 text-slate-600 ring-slate-200',
  green:   'bg-green-100 text-green-700 ring-green-200',
};

const SOURCE_ICONS = {
  'Website': Globe, 'Landing Page': Globe, 'Google Ads': Megaphone, 'Meta Ads': Megaphone,
  'Facebook': Megaphone, 'Instagram': Megaphone, 'YouTube': Megaphone, 'WhatsApp': MessageCircle,
  'LinkedIn': Briefcase, 'Referral': Users, 'Offline Campaign': MapPin, 'Event': Calendar,
  'Promotional Campaign': Megaphone, 'Manual Entry': UserRound, 'Excel/CSV Import': Layers,
};

/* Timeline event types */
const EVENT_TYPES = {
  created:      { label: 'Lead Created',    icon: Sparkles,      tone: 'purple',  group: 'system' },
  assignment:   { label: 'Assignment',      icon: UserPlus,      tone: 'indigo',  group: 'changes' },
  call:         { label: 'Call',            icon: PhoneCall,     tone: 'sky',     group: 'calls' },
  call_outcome: { label: 'Call Outcome',    icon: PhoneOff,      tone: 'slate',   group: 'calls' },
  whatsapp:     { label: 'WhatsApp',        icon: MessageCircle, tone: 'green',   group: 'messages' },
  sms:          { label: 'SMS',             icon: MessageSquare, tone: 'teal',    group: 'messages' },
  email:        { label: 'Email',           icon: Mail,          tone: 'sky',     group: 'messages' },
  note:         { label: 'Note',            icon: StickyNote,    tone: 'amber',   group: 'notes' },
  followup:     { label: 'Follow-up',       icon: CalendarClock, tone: 'amber',   group: 'followups' },
  status:       { label: 'Status Change',   icon: RefreshCw,     tone: 'purple',  group: 'changes' },
  stage:        { label: 'Stage Change',    icon: GitPullRequest, tone: 'indigo', group: 'changes' },
  agent:        { label: 'Agent Change',    icon: UserCog,       tone: 'indigo',  group: 'changes' },
  conversion:   { label: 'Conversion',      icon: Trophy,        tone: 'emerald', group: 'outcomes' },
  closure:      { label: 'Closure',         icon: Archive,       tone: 'rose',    group: 'outcomes' },
};

const FILTERS = [
  { key: 'all',       label: 'All Activity' },
  { key: 'calls',     label: 'Calls' },
  { key: 'messages',  label: 'Messages' },
  { key: 'notes',     label: 'Notes' },
  { key: 'followups', label: 'Follow-ups' },
  { key: 'changes',   label: 'Changes' },
  { key: 'outcomes',  label: 'Outcomes' },
];

const CALL_OUTCOMES = ['Connected', 'No Answer', 'Busy', 'Not Reachable', 'Wrong Number', 'Call Back Later'];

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
  return Number.isNaN(t) ? '—' : new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};
const formatDateTime = (d) => {
  const t = toTime(d);
  return Number.isNaN(t)
    ? '—'
    : new Date(t).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const timeAgo = (d) => {
  const t = toTime(d);
  if (Number.isNaN(t)) return '';
  const diff = Date.now() - t;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(d);
};

const resolveEventType = (t) => {
  const raw = String(t ?? '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  return EVENT_TYPES[raw] ? raw : null;
};

const resolveStage = (l) => {
  const raw = norm(l.pipelineStage ?? l.stage ?? l.status);
  return STAGE_BY_KEY[raw] ? raw : 'new';
};

const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadCreated = (l) => l.createdAt ?? l.capturedAt ?? l.date ?? null;

let eventSeq = 0;
const mkEvent = (type, title, detail = '', by = 'System', at = new Date().toISOString(), meta = {}) => ({
  id: `evt-${Date.now()}-${eventSeq++}`,
  type, title, detail, by, at, meta,
});

/* Build the editable profile model + opening timeline from a raw lead */
function buildProfile(raw, agents) {
  const stage = resolveStage(raw);
  const agentName = isAssignedName(raw.assignedAgent) ? raw.assignedAgent : '';
  const agentTeam = agents.find((a) => a.name === agentName)?.team;
  const profile = {
    id: raw.id,
    name: raw.name || '',
    phone: leadPhone(raw),
    email: raw.email || '',
    location: raw.location || raw.city || '',
    leadSource: raw.leadSource || 'Manual Entry',
    campaign: raw.campaign || '',
    category: raw.category || raw.interest || raw.project || '',
    priority: priorityMeta(raw.priority).value,
    stage,
    status: raw.leadStatus || deriveStatus(stage),
    assignedAgent: agentName,
    assignedTeam: raw.assignedTeam || raw.team || agentTeam || '',
    createdAt: leadCreated(raw),
    lastContactDate: raw.lastContactDate || raw.lastContact || null,
    nextFollowUp: raw.nextFollowUp || raw.nextFollowUpDate || null,
    notes: raw.notes || '',
  };

  const existing = Array.isArray(raw.timeline) ? raw.timeline : Array.isArray(raw.activities) ? raw.activities : [];
  const events = existing
    .filter((e) => e && resolveEventType(e.type))
    .map((e, i) => {
      const type = resolveEventType(e.type);
      return {
        id: e.id || `seed-${i}`,
        type,
        title: e.title || EVENT_TYPES[type].label,
        detail: e.detail || e.description || '',
        by: e.by || e.user || 'System',
        at: e.at || e.date || e.createdAt || profile.createdAt,
        meta: e.meta || {},
      };
    });

  if (!events.some((e) => e.type === 'created')) {
    events.push(mkEvent('created', 'Lead created', `Captured via ${profile.leadSource}${profile.campaign ? ` · ${profile.campaign}` : ''}`, 'System', profile.createdAt || new Date().toISOString()));
  }
  if (agentName && !events.some((e) => e.type === 'assignment')) {
    events.push(mkEvent('assignment', `Assigned to ${agentName}`, profile.assignedTeam ? `Team: ${profile.assignedTeam}` : '', 'System', profile.createdAt || new Date().toISOString()));
  }
  if (raw.notes && !events.some((e) => e.type === 'note')) {
    events.push(mkEvent('note', 'Note added', raw.notes, agentName || 'System', profile.createdAt || new Date().toISOString()));
  }
  events.sort((a, b) => (toTime(b.at) || 0) - (toTime(a.at) || 0));
  return { profile, events };
}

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

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LeadProfile({ leadId: leadIdProp }) {
  const { activeWebsiteId, activeWebsite, user } = useAuth();
  const navigate = useNavigate();
  const params = useParams();
  const routeId = leadIdProp ?? params.leadId ?? params.id ?? null;

  const agents = useMemo(
    () => (AGENTS || []).filter((a) => a.websiteId === activeWebsiteId),
    [activeWebsiteId]
  );
  const teams = useMemo(() => {
    const fromAgents = agents.map((a) => a.team).filter(Boolean);
    return Array.from(new Set([...fromAgents, ...DEFAULT_TEAMS]));
  }, [agents]);

  const websiteLeads = useMemo(
    () => (LEADS || []).filter((l) => l.websiteId === activeWebsiteId),
    [activeWebsiteId]
  );

  const [selectedId, setSelectedId] = useState(routeId);
  useEffect(() => { setSelectedId(routeId); }, [routeId]);

  const rawLead = useMemo(
    () => websiteLeads.find((l) => String(l.id) === String(selectedId)) || null,
    [websiteLeads, selectedId]
  );

  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);
  const [filter, setFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(TIMELINE_PAGE);
  const [composerTab, setComposerTab] = useState('note');
  const [showManage, setShowManage] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const composerRef = useRef(null);

  const actor = user?.name || 'You';

  useEffect(() => {
    if (!rawLead) { setProfile(null); setEvents([]); return; }
    const built = buildProfile(rawLead, agents);
    setProfile(built.profile);
    setEvents(built.events);
    setFilter('all');
    setVisibleCount(TIMELINE_PAGE);
  }, [rawLead, agents]);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const pushEvents = useCallback((list) => {
    setEvents((prev) => [...list, ...prev].sort((a, b) => (toTime(b.at) || 0) - (toTime(a.at) || 0)));
  }, []);

  const openComposer = (tab) => {
    setComposerTab(tab);
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* Counts shown in the hero */
  const counts = useMemo(() => ({
    calls: events.filter((e) => e.type === 'call').length,
    messages: events.filter((e) => EVENT_TYPES[e.type]?.group === 'messages').length,
    notes: events.filter((e) => e.type === 'note').length,
    followUps: events.filter((e) => e.type === 'followup').length,
  }), [events]);

  const filteredEvents = useMemo(
    () => events.filter((e) => filter === 'all' || EVENT_TYPES[e.type]?.group === filter),
    [events, filter]
  );

  /* ========== ACTIONS ========== */
  const handleLogActivity = (kind, form) => {
    const now = new Date().toISOString();
    const out = [];
    const patch = { lastContactDate: now };

    if (kind === 'call') {
      const connected = form.outcome === 'Connected';
      out.push(mkEvent('call', `Outbound call${form.duration ? ` · ${form.duration} min` : ''}`, form.notes, actor, now));
      out.push(mkEvent('call_outcome', `Outcome: ${form.outcome}`, '', actor, new Date(Date.now() + 1000).toISOString()));
      if (profile.stage === 'new') {
        const next = connected ? 'contacted' : form.outcome === 'No Answer' ? 'noanswer' : form.outcome === 'Busy' ? 'busy' : form.outcome === 'Wrong Number' ? 'invalid' : null;
        if (next) {
          out.push(mkEvent('stage', `Stage changed: ${STAGE_BY_KEY.new.label} → ${STAGE_BY_KEY[next].label}`, 'Auto-updated from call outcome', 'System', new Date(Date.now() + 2000).toISOString()));
          patch.stage = next;
          const st = deriveStatus(next);
          if (st !== profile.status) {
            out.push(mkEvent('status', `Status changed: ${profile.status} → ${st}`, '', 'System', new Date(Date.now() + 3000).toISOString()));
            patch.status = st;
          }
          if (CLOSURE_STAGES.includes(next)) {
            out.push(mkEvent('closure', 'Lead closed', `Closed as ${STAGE_BY_KEY[next].label} (from call outcome)`, 'System', new Date(Date.now() + 4000).toISOString()));
          }
        }
      }
    } else if (kind === 'whatsapp' || kind === 'sms') {
      out.push(mkEvent(kind, kind === 'whatsapp' ? 'WhatsApp message sent' : 'SMS sent', form.message, actor, now));
    } else if (kind === 'email') {
      out.push(mkEvent('email', form.subject ? `Email: ${form.subject}` : 'Email sent', form.message, actor, now));
    } else if (kind === 'note') {
      delete patch.lastContactDate;
      out.push(mkEvent('note', 'Note added', form.message, actor, now));
    } else if (kind === 'followup') {
      delete patch.lastContactDate;
      const when = new Date(form.when).toISOString();
      out.push(mkEvent('followup', `Follow-up scheduled for ${formatDateTime(when)}`, form.message, actor, now, { due: when }));
      patch.nextFollowUp = when;
      if (['new', 'contacted', 'interested', 'noanswer', 'busy'].includes(profile.stage)) {
        out.push(mkEvent('stage', `Stage changed: ${STAGE_BY_KEY[profile.stage].label} → ${STAGE_BY_KEY.followup.label}`, 'Auto-updated from follow-up', 'System', new Date(Date.now() + 1000).toISOString()));
        patch.stage = 'followup';
        const st = deriveStatus('followup');
        if (st !== profile.status) {
          out.push(mkEvent('status', `Status changed: ${profile.status} → ${st}`, '', 'System', new Date(Date.now() + 2000).toISOString()));
          patch.status = st;
        }
      }
    }

    pushEvents(out);
    setProfile((p) => ({ ...p, ...patch }));
    showToast('Activity added to timeline');
  };

  const handleCompleteFollowUp = () => {
    if (!profile.nextFollowUp) return;
    pushEvents([mkEvent('followup', 'Follow-up completed', `Scheduled for ${formatDateTime(profile.nextFollowUp)}`, actor)]);
    setProfile((p) => ({ ...p, nextFollowUp: null, lastContactDate: new Date().toISOString() }));
    showToast('Follow-up marked as done');
  };

  const handleManageSave = (draft) => {
    const out = [];
    const t0 = Date.now();
    const at = (i) => new Date(t0 + i * 1000).toISOString();
    let i = 0;

    if (draft.assignedAgent !== profile.assignedAgent) {
      if (!profile.assignedAgent && draft.assignedAgent) {
        out.push(mkEvent('assignment', `Assigned to ${draft.assignedAgent}`, draft.assignedTeam ? `Team: ${draft.assignedTeam}` : '', actor, at(i++)));
      } else {
        out.push(mkEvent('agent', `Agent changed: ${profile.assignedAgent || 'Unassigned'} → ${draft.assignedAgent || 'Unassigned'}`, '', actor, at(i++)));
      }
    }
    if (draft.assignedTeam !== profile.assignedTeam) {
      out.push(mkEvent('assignment', `Team changed: ${profile.assignedTeam || 'None'} → ${draft.assignedTeam || 'None'}`, '', actor, at(i++)));
    }
    if (draft.stage !== profile.stage) {
      out.push(mkEvent('stage', `Stage changed: ${STAGE_BY_KEY[profile.stage].label} → ${STAGE_BY_KEY[draft.stage].label}`, '', actor, at(i++)));
    }
    if (draft.status !== profile.status) {
      out.push(mkEvent('status', `Status changed: ${profile.status} → ${draft.status}`, '', actor, at(i++)));
    }
    if (draft.stage !== profile.stage || draft.status !== profile.status) {
      if (CONVERTED_STAGES.includes(draft.stage) || draft.status === 'Converted') {
        if (!(CONVERTED_STAGES.includes(profile.stage) || profile.status === 'Converted')) {
          out.push(mkEvent('conversion', 'Lead converted', 'Congratulations — this lead became a customer.', actor, at(i++)));
        }
      } else if (CLOSURE_STAGES.includes(draft.stage) || draft.status === 'Closed') {
        if (!(CLOSURE_STAGES.includes(profile.stage) || profile.status === 'Closed')) {
          out.push(mkEvent('closure', 'Lead closed', `Closed as ${STAGE_BY_KEY[draft.stage].label}`, actor, at(i++)));
        }
      }
    }

    const fieldLabels = {
      name: 'Name', phone: 'Phone', email: 'Email', location: 'Location', leadSource: 'Source',
      campaign: 'Campaign', category: 'Category', priority: 'Priority',
    };
    const changed = Object.keys(fieldLabels).filter((k) => String(draft[k] ?? '') !== String(profile[k] ?? ''));
    if (changed.length) {
      out.push(mkEvent(
        'note',
        'Lead details updated',
        changed.map((k) => `${fieldLabels[k]}: ${profile[k] || '—'} → ${draft[k] || '—'}`).join('\n'),
        actor,
        at(i++)
      ));
    }

    if (out.length) pushEvents(out);
    setProfile((p) => ({ ...p, ...draft }));
    setShowManage(false);
    showToast(out.length ? 'Lead profile updated' : 'No changes to save');
  };

  /* ========== NO LEAD SELECTED / NOT FOUND ========== */
  if (!rawLead) {
    return (
      <LeadPicker
        leads={websiteLeads}
        notFound={!!selectedId}
        activeWebsite={activeWebsite}
        onSelect={(id) => setSelectedId(id)}
      />
    );
  }
  /* Profile for this lead is still being built — render nothing for this one frame */
  if (!profile || String(profile.id) !== String(rawLead.id)) return null;

  const stage = STAGE_BY_KEY[profile.stage] || STAGE_BY_KEY.new;
  const prio = priorityMeta(profile.priority);
  const SrcIcon = SOURCE_ICONS[profile.leadSource] || Globe;
  const followUpOverdue = profile.nextFollowUp && toTime(profile.nextFollowUp) < Date.now();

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Profile</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <UserRound size={13} className="text-brand-magenta" />
              View and manage complete lead information
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!routeId) { setSelectedId(null); return; }
                if (window.history.state?.idx > 0) navigate(-1);
                else navigate('/leads');
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:text-brand-magenta"
            >
              <ArrowLeft size={14} /> {routeId ? 'Back' : 'Switch lead'}
            </button>
            {activeWebsite?.name && (
              <div className="flex items-center gap-2 rounded-full border border-brand-magenta/25 bg-gradient-to-r from-brand-magenta/[0.12] to-brand-purple/[0.10] px-4 py-2 text-xs font-semibold text-brand-purple shadow-sm">
                <Building2 size={14} /> {activeWebsite.name}
              </div>
            )}
          </div>
        </div>

        {/* HERO */}
        <div className="group/hero relative overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-brand-mist/60 via-white to-white p-5 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.15)]">
          <span className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-brand-magenta/10 blur-3xl" />
          <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />

          <div className="relative flex flex-wrap items-start gap-4">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-magenta to-brand-purple text-2xl font-bold text-white shadow-md">
              {initials(profile.name)}
            </span>

            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-brand-magenta">
                <Hash size={10} /> {profile.id}
              </p>
              <h2 className="truncate font-display text-2xl font-bold text-brand-ink">{profile.name || 'Unnamed lead'}</h2>

              <div className="mt-2 flex flex-wrap gap-3 text-xs text-brand-ink/70">
                {profile.phone && <span className="inline-flex items-center gap-1.5"><Phone size={12} className="text-brand-magenta" /> {profile.phone}</span>}
                {profile.email && <span className="inline-flex items-center gap-1.5"><Mail size={12} className="text-brand-magenta" /> {profile.email}</span>}
                {profile.location && <span className="inline-flex items-center gap-1.5"><MapPin size={12} className="text-brand-magenta" /> {profile.location}</span>}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${TONES[statusTone(profile.status)]}`}>
                  <RefreshCw size={11} /> {profile.status}
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${TONES[stage.tone]}`}>
                  <GitPullRequest size={11} /> {stage.label}
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${prio.chip}`}>
                  <Flag size={11} /> {prio.label}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-lilac/60 px-3 py-1 text-xs font-bold text-brand-purple">
                  <SrcIcon size={11} /> {profile.leadSource}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setShowManage(true)} className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5">
                <Pencil size={13} /> Manage Lead
              </button>
            </div>
          </div>

          {/* Quick actions + counters */}
          <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-brand-lilac/60 pt-4">
            <div className="flex flex-wrap gap-2">
              <QuickBtn icon={PhoneCall}     label="Log Call"   onClick={() => openComposer('call')} />
              <QuickBtn icon={MessageCircle} label="WhatsApp"   onClick={() => openComposer('whatsapp')} />
              <QuickBtn icon={MessageSquare} label="SMS"        onClick={() => openComposer('sms')} />
              <QuickBtn icon={Mail}          label="Email"      onClick={() => openComposer('email')} />
              <QuickBtn icon={StickyNote}    label="Add Note"   onClick={() => openComposer('note')} />
              <QuickBtn icon={CalendarClock} label="Follow-up"  onClick={() => openComposer('followup')} />
            </div>
            <div className="flex flex-wrap gap-2">
              <CountPill icon={PhoneCall}     label="Calls"      value={counts.calls} />
              <CountPill icon={MessageCircle} label="Messages"   value={counts.messages} />
              <CountPill icon={StickyNote}    label="Notes"      value={counts.notes} />
              <CountPill icon={CalendarClock} label="Follow-ups" value={counts.followUps} />
            </div>
          </div>
        </div>

        {/* BODY */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
          {/* LEFT — Lead information */}
          <div className="space-y-5">
            <Panel title="Lead Information" subtitle="Complete record for this lead" icon={UserRound}>
              <div className="space-y-5">
                <InfoGroup title="Contact">
                  <InfoRow icon={Hash}     label="Lead ID"        value={profile.id} mono />
                  <InfoRow icon={UserRound} label="Customer Name" value={profile.name} />
                  <InfoRow icon={Phone}    label="Phone Number"   value={profile.phone} />
                  <InfoRow icon={Mail}     label="Email"          value={profile.email} />
                  <InfoRow icon={MapPin}   label="Location"       value={profile.location} />
                </InfoGroup>

                <InfoGroup title="Classification">
                  <InfoRow icon={Globe}     label="Lead Source"    value={profile.leadSource} />
                  <InfoRow icon={Megaphone} label="Campaign"       value={profile.campaign} />
                  <InfoRow icon={Tag}       label="Category"       value={profile.category} />
                  <InfoRow icon={Flag}      label="Priority"       value={prio.label} />
                  <InfoRow icon={RefreshCw} label="Current Status" value={profile.status} />
                  <InfoRow icon={GitPullRequest} label="Current Stage" value={stage.label} />
                </InfoGroup>

                <InfoGroup title="Assignment">
                  <InfoRow icon={UserCog} label="Assigned Agent" value={profile.assignedAgent || 'Unassigned'} />
                  <InfoRow icon={Users}   label="Assigned Team"  value={profile.assignedTeam} />
                </InfoGroup>

                <InfoGroup title="Dates">
                  <InfoRow icon={Calendar} label="Created Date" value={formatDate(profile.createdAt)} />
                  <InfoRow icon={Clock}    label="Last Contact" value={profile.lastContactDate ? `${formatDateTime(profile.lastContactDate)}` : ''} sub={timeAgo(profile.lastContactDate)} />
                  <InfoRow
                    icon={CalendarClock}
                    label="Next Follow-up"
                    value={profile.nextFollowUp ? formatDateTime(profile.nextFollowUp) : ''}
                    sub={followUpOverdue ? 'Overdue' : ''}
                    danger={followUpOverdue}
                  />
                </InfoGroup>

                {profile.nextFollowUp && (
                  <button
                    type="button"
                    onClick={handleCompleteFollowUp}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 py-2 text-xs font-bold text-emerald-700 transition-all hover:bg-emerald-100"
                  >
                    <CheckCircle2 size={13} /> Mark follow-up as done
                  </button>
                )}
              </div>
            </Panel>
          </div>

          {/* RIGHT — Composer + timeline */}
          <div className="min-w-0 space-y-5">
            <div ref={composerRef} className="scroll-mt-4">
              <Composer key={profile.id} tab={composerTab} onTab={setComposerTab} profile={profile} onSubmit={handleLogActivity} />
            </div>

            <Panel
              title="Lead Activity Timeline"
              subtitle={`${events.length} interaction${events.length === 1 ? '' : 's'} · newest first`}
              icon={Activity}
            >
              <div className="mb-4 flex flex-wrap gap-1.5">
                {FILTERS.map((f) => {
                  const active = filter === f.key;
                  const count = f.key === 'all' ? events.length : events.filter((e) => EVENT_TYPES[e.type]?.group === f.key).length;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => { setFilter(f.key); setVisibleCount(TIMELINE_PAGE); }}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all ${
                        active
                          ? 'bg-gradient-to-r from-brand-magenta to-brand-purple text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)]'
                          : 'text-brand-ink/60 hover:bg-brand-lilac/50 hover:text-brand-magenta'
                      }`}
                    >
                      {f.label}
                      <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${active ? 'bg-white/25 text-white' : 'bg-brand-lilac/60 text-brand-ink/60'}`}>{count}</span>
                    </button>
                  );
                })}
              </div>

              {filteredEvents.length === 0 ? (
                <EmptyState message="No activity in this view yet" />
              ) : (
                <>
                  <ol className="relative space-y-4 pl-1">
                    <span className="absolute bottom-2 left-[19px] top-2 w-px bg-gradient-to-b from-brand-magenta/40 via-brand-lilac to-transparent" aria-hidden="true" />
                    {filteredEvents.slice(0, visibleCount).map((e) => (
                      <TimelineItem key={e.id} event={e} />
                    ))}
                  </ol>

                  {filteredEvents.length > visibleCount && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount((c) => c + TIMELINE_PAGE)}
                      className="mx-auto mt-5 flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:text-brand-magenta"
                    >
                      Show more ({filteredEvents.length - visibleCount} older) <ChevronDown size={13} />
                    </button>
                  )}
                </>
              )}
            </Panel>
          </div>
        </div>

        {showManage && (
          <ManageLeadModal
            profile={profile}
            agents={agents}
            teams={teams}
            onClose={() => setShowManage(false)}
            onSave={handleManageSave}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAD PICKER (no lead selected / not found)
   ═══════════════════════════════════════════════════════════════ */
function LeadPicker({ leads, notFound, activeWebsite, onSelect }) {
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return leads
      .filter((l) => !s || String(l.name ?? '').toLowerCase().includes(s) || String(leadPhone(l)).toLowerCase().includes(s) || String(l.email ?? '').toLowerCase().includes(s) || String(l.id).toLowerCase().includes(s))
      .slice(0, 50);
  }, [leads, q]);

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-[#FDF8FE] via-white to-[#FBF3FF]">
      <div className="relative space-y-5 px-1 py-1 pb-40">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Profile</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <UserRound size={13} className="text-brand-magenta" />
              View and manage complete lead information
            </p>
          </div>
          {activeWebsite?.name && (
            <div className="flex items-center gap-2 rounded-full border border-brand-magenta/25 bg-gradient-to-r from-brand-magenta/[0.12] to-brand-purple/[0.10] px-4 py-2 text-xs font-semibold text-brand-purple shadow-sm">
              <Building2 size={14} /> {activeWebsite.name}
            </div>
          )}
        </div>

        <Panel
          title={notFound ? 'Lead not found' : 'Select a lead'}
          subtitle={notFound ? 'That lead does not exist in this project — pick another one' : 'Choose a lead to open its 360° profile'}
          icon={Search}
        >
          <div className="relative mb-4">
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name, phone, email or lead ID"
              autoFocus
              className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
            />
          </div>

          {rows.length === 0 ? (
            <EmptyState message="No leads found" />
          ) : (
            <div className="overflow-hidden rounded-xl border border-brand-lilac/70 bg-white">
              {rows.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => onSelect(l.id)}
                  className="flex w-full items-center gap-3 border-b border-brand-lilac/50 px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-brand-mist/50"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-[11px] font-bold text-white shadow-sm">
                    {initials(l.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-brand-ink">{l.name || 'Unnamed lead'}</span>
                    <span className="block truncate text-[11px] text-brand-ink/50">{leadPhone(l) || l.email || '—'} · {l.leadSource || 'Unknown'}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-brand-ink/40">{l.id}</span>
                </button>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   COMPOSER
   ═══════════════════════════════════════════════════════════════ */
const COMPOSER_TABS = [
  { key: 'call',     label: 'Call',      icon: PhoneCall },
  { key: 'whatsapp', label: 'WhatsApp',  icon: MessageCircle },
  { key: 'sms',      label: 'SMS',       icon: MessageSquare },
  { key: 'email',    label: 'Email',     icon: Mail },
  { key: 'note',     label: 'Note',      icon: StickyNote },
  { key: 'followup', label: 'Follow-up', icon: CalendarClock },
];

const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';

function Composer({ tab, onTab, profile, onSubmit }) {
  const [outcome, setOutcome] = useState(CALL_OUTCOMES[0]);
  const [duration, setDuration] = useState('');
  const [message, setMessage] = useState('');
  const [subject, setSubject] = useState('');
  const [when, setWhen] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { setError(''); }, [tab]);

  const reset = () => { setMessage(''); setSubject(''); setDuration(''); setWhen(''); setOutcome(CALL_OUTCOMES[0]); setError(''); };

  const submit = (e) => {
    e.preventDefault();
    if (tab === 'call') {
      onSubmit('call', { outcome, duration: duration.trim(), notes: message.trim() });
    } else if (tab === 'followup') {
      if (!when) return setError('Pick a date and time for the follow-up');
      if (Number.isNaN(toTime(when))) return setError('Enter a valid date and time');
      if (toTime(when) <= Date.now()) return setError('Follow-up must be in the future');
      onSubmit('followup', { when, message: message.trim() });
    } else {
      if (!message.trim()) return setError('Write something first');
      if (tab === 'whatsapp' || tab === 'sms') {
        if (!profile.phone) return setError('This lead has no phone number');
      }
      if (tab === 'email' && !profile.email) return setError('This lead has no email address');
      onSubmit(tab, { message: message.trim(), subject: subject.trim() });
    }
    reset();
  };

  const placeholders = {
    call: 'Call notes (optional)',
    whatsapp: 'Type the WhatsApp message…',
    sms: 'Type the SMS…',
    email: 'Write the email…',
    note: 'Add an internal note…',
    followup: 'What should be discussed? (optional)',
  };

  return (
    <Panel title="Log Activity" subtitle="Every interaction is saved to the timeline" icon={Send}>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {COMPOSER_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              aria-pressed={active}
              onClick={() => onTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all ${
                active
                  ? 'bg-gradient-to-r from-brand-magenta to-brand-purple text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)]'
                  : 'text-brand-ink/60 hover:bg-brand-lilac/50 hover:text-brand-magenta'
              }`}
            >
              <Icon size={12} /> {t.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={submit} className="space-y-3">
        {tab === 'call' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className={labelCls}>Call outcome</span>
              <select value={outcome} onChange={(e) => setOutcome(e.target.value)} className={inputCls}>
                {CALL_OUTCOMES.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={labelCls}>Duration (minutes)</span>
              <input value={duration} onChange={(e) => setDuration(e.target.value.replace(/[^\d.]/g, ''))} placeholder="e.g. 4" className={inputCls} inputMode="decimal" />
            </label>
          </div>
        )}

        {tab === 'email' && (
          <label className="block">
            <span className={labelCls}>Subject</span>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Email subject" className={inputCls} />
          </label>
        )}

        {tab === 'followup' && (
          <label className="block">
            <span className={labelCls}>Follow-up date & time</span>
            <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} className={inputCls} />
          </label>
        )}

        <label className="block">
          <span className={labelCls}>{tab === 'call' ? 'Notes' : tab === 'followup' ? 'Agenda' : 'Message'}</span>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder={placeholders[tab]} rows={3} className={`${inputCls} resize-none`} />
        </label>

        {error && (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
            <AlertCircle size={13} /> {error}
          </p>
        )}

        <div className="flex justify-end">
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5">
            <Send size={12} /> {tab === 'call' ? 'Log Call' : tab === 'followup' ? 'Schedule Follow-up' : tab === 'note' ? 'Save Note' : 'Send & Log'}
          </button>
        </div>
      </form>
    </Panel>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TIMELINE ITEM
   ═══════════════════════════════════════════════════════════════ */
const TimelineItem = memo(function TimelineItem({ event: e }) {
  const meta = EVENT_TYPES[e.type] || EVENT_TYPES.note;
  const Icon = meta.icon;
  return (
    <li className="relative flex gap-3">
      <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-white shadow-sm ring-1 ${TONES[meta.tone]}`}>
        <Icon size={15} />
      </span>
      <div className="min-w-0 flex-1 rounded-xl border border-brand-lilac/70 bg-white px-4 py-3 shadow-[0_2px_10px_-6px_rgba(139,47,214,0.2)] transition-all hover:border-brand-magenta/30">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ring-1 ${TONES[meta.tone]}`}>{meta.label}</span>
            <p className="min-w-0 truncate text-sm font-semibold text-brand-ink">{e.title}</p>
          </div>
          <span className="shrink-0 text-[11px] text-brand-ink/50" title={formatDateTime(e.at)}>{timeAgo(e.at) || formatDateTime(e.at)}</span>
        </div>
        {e.detail && <p className="mt-1.5 whitespace-pre-line text-xs text-brand-ink/70">{e.detail}</p>}
        <p className="mt-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-ink/40">
          {e.by} · {formatDateTime(e.at)}
        </p>
      </div>
    </li>
  );
});

/* ═══════════════════════════════════════════════════════════════
   MANAGE LEAD MODAL
   ═══════════════════════════════════════════════════════════════ */
function ManageLeadModal({ profile, agents, teams, onClose, onSave }) {
  useLockBodyScroll();
  const [form, setForm] = useState({
    name: profile.name,
    phone: profile.phone,
    email: profile.email,
    location: profile.location,
    leadSource: profile.leadSource,
    campaign: profile.campaign,
    category: profile.category,
    priority: profile.priority,
    stage: profile.stage,
    status: profile.status,
    assignedAgent: profile.assignedAgent,
    assignedTeam: profile.assignedTeam,
  });
  const [error, setError] = useState('');

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  /* Changing stage suggests the matching status (still editable) */
  const onStageChange = (e) => {
    const stage = e.target.value;
    setForm((f) => ({ ...f, stage, status: deriveStatus(stage) }));
  };
  const onAgentChange = (e) => {
    const name = e.target.value;
    const team = agents.find((a) => a.name === name)?.team;
    setForm((f) => ({ ...f, assignedAgent: name, assignedTeam: team || f.assignedTeam }));
  };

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

  const submit = (e) => {
    e.preventDefault();
    const err = validate();
    if (err) return setError(err);
    onSave({
      ...form,
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      location: form.location.trim(),
      leadSource: form.leadSource.trim() || 'Manual Entry',
      campaign: form.campaign.trim(),
      category: form.category.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Manage lead">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={submit}
        className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <Pencil size={15} />
            </span>
            <div>
              <h2 className="font-display text-[15px] font-bold text-brand-ink">Manage Lead</h2>
              <p className="text-[11px] text-brand-ink/50">Changes are recorded in the activity timeline</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-6 overflow-y-auto overscroll-contain p-6">
          <FormSection icon={UserRound} title="Contact Information">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block"><span className={labelCls}>Name *</span><input value={form.name} onChange={set('name')} placeholder="Full name" className={inputCls} autoFocus /></label>
              <label className="block"><span className={labelCls}>Phone</span><input value={form.phone} onChange={set('phone')} placeholder="+91 98765 43210" className={inputCls} inputMode="tel" /></label>
              <label className="block"><span className={labelCls}>Email</span><input value={form.email} onChange={set('email')} placeholder="name@email.com" className={inputCls} type="email" /></label>
              <label className="block"><span className={labelCls}>Location</span><input value={form.location} onChange={set('location')} placeholder="e.g. Chennai" className={inputCls} /></label>
            </div>
          </FormSection>

          <FormSection icon={Tag} title="Classification">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Lead source</span>
                <input value={form.leadSource} onChange={set('leadSource')} list="lp-sources" placeholder="e.g. Google Ads" className={inputCls} />
                <datalist id="lp-sources">{Object.keys(SOURCE_ICONS).map((s) => <option key={s} value={s} />)}</datalist>
              </label>
              <label className="block"><span className={labelCls}>Campaign</span><input value={form.campaign} onChange={set('campaign')} placeholder="e.g. Diwali Offer" className={inputCls} /></label>
              <label className="block"><span className={labelCls}>Category</span><input value={form.category} onChange={set('category')} placeholder="e.g. Residential" className={inputCls} /></label>
              <label className="block">
                <span className={labelCls}>Priority</span>
                <select value={form.priority} onChange={set('priority')} className={inputCls}>
                  {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </label>
            </div>
          </FormSection>

          <FormSection icon={GitPullRequest} title="Stage & Status">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Current stage</span>
                <select value={form.stage} onChange={onStageChange} className={inputCls}>
                  <optgroup label="Main journey">
                    {STAGES.slice(0, 7).map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </optgroup>
                  <optgroup label="Alternative outcomes">
                    {STAGES.slice(7).map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                  </optgroup>
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Current status</span>
                <select value={form.status} onChange={set('status')} className={inputCls}>
                  {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.value}</option>)}
                </select>
              </label>
            </div>
          </FormSection>

          <FormSection icon={Users} title="Assignment">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={labelCls}>Assigned agent</span>
                <select value={form.assignedAgent} onChange={onAgentChange} className={inputCls}>
                  <option value="">Unassigned</option>
                  {agents.map((a) => <option key={a.id} value={a.name}>{a.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className={labelCls}>Assigned team</span>
                <select value={form.assignedTeam} onChange={set('assignedTeam')} className={inputCls}>
                  <option value="">No team</option>
                  {teams.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </label>
            </div>
          </FormSection>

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
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}

function FormSection({ icon: Icon, title, children }) {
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

/* ═══════════════════════════════════════════════════════════════
   SMALL COMPONENTS
   ═══════════════════════════════════════════════════════════════ */
function QuickBtn({ icon: Icon, label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-3 py-1.5 text-[11px] font-semibold text-brand-ink transition-all hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta"
    >
      <Icon size={12} /> {label}
    </button>
  );
}

function CountPill({ icon: Icon, label, value }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-lilac/50 px-3 py-1.5 text-[11px] font-semibold text-brand-ink/70">
      <Icon size={12} className="text-brand-magenta" />
      <span className="font-bold tabular-nums text-brand-ink">{value}</span> {label}
    </span>
  );
}

function InfoGroup({ title, children }) {
  return (
    <div>
      <p className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand-magenta">{title}</p>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value, sub, mono = false, danger = false }) {
  const empty = value === undefined || value === null || value === '';
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-lilac/50 text-brand-magenta">
        <Icon size={14} />
      </span>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
        <span className="shrink-0 text-brand-ink/50">{label}</span>
        <span className="min-w-0 text-right">
          <span className={`block truncate font-semibold ${empty ? 'text-brand-ink/30' : danger ? 'text-rose-600' : 'text-brand-ink'} ${mono ? 'font-mono text-xs' : ''}`} title={empty ? '' : String(value)}>
            {empty ? '—' : value}
          </span>
          {sub && <span className={`block text-[10px] font-semibold ${danger ? 'text-rose-500' : 'text-brand-ink/40'}`}>{sub}</span>}
        </span>
      </div>
    </div>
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

const EmptyState = memo(function EmptyState({ message }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-lilac text-brand-magenta">
        <Inbox size={22} />
      </span>
      <p className="font-display text-base font-semibold text-brand-ink">{message}</p>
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