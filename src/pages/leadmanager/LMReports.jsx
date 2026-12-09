// src/pages/leadmanager/LMReports.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3, Layers, UserPlus, UserCheck, UserMinus, PhoneCall, Star, BadgeCheck, XCircle,
  Globe, Megaphone, MessageCircle, Phone, Users, Footprints, Share2, Search, Download,
  Building2, Calendar, Filter, TrendingUp, CalendarCheck, Target, Activity, CheckCircle2,
  AlertCircle, Tag, ArrowDown, FileBarChart,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const VIEWS = [
  { key: 'leads',      label: 'Lead Reports',       icon: Layers,     subtitle: 'Where every lead stands in the pipeline' },
  { key: 'source',     label: 'Source Reports',     icon: Globe,      subtitle: 'Compare lead quality across sources' },
  { key: 'agent',      label: 'Agent Reports',      icon: Users,      subtitle: 'Measure how each agent is performing' },
  { key: 'conversion', label: 'Conversion Reports', icon: TrendingUp, subtitle: 'Track leads from first touch to conversion' },
];

const RANGES = [
  { key: 'all', label: 'All time',     days: 0 },
  { key: '7',   label: 'Last 7 days',  days: 7 },
  { key: '30',  label: 'Last 30 days', days: 30 },
  { key: '90',  label: 'Last 90 days', days: 90 },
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

const BAR_COLORS = {
  purple: 'from-brand-purple to-brand-magenta',
  emerald: 'from-emerald-500 to-emerald-400',
  amber: 'from-amber-500 to-orange-400',
  rose: 'from-rose-500 to-rose-400',
  blue: 'from-blue-500 to-blue-400',
};

/* Canonical sources — raw lead sources are matched by keyword */
const SOURCE_DEFS = [
  { key: 'Website',    icon: Globe,         match: ['website', 'web', 'organic', 'seo', 'landing'] },
  { key: 'Google Ads', icon: Search,        match: ['google', 'adwords', 'ppc'] },
  { key: 'Meta Ads',   icon: Share2,        match: ['meta', 'facebook', 'instagram', 'fb'] },
  { key: 'WhatsApp',   icon: MessageCircle, match: ['whatsapp', 'wa'] },
  { key: 'Phone',      icon: Phone,         match: ['phone', 'call', 'ivr', 'inbound'] },
  { key: 'Referral',   icon: Users,         match: ['referral', 'refer', 'reference'] },
  { key: 'Campaign',   icon: Megaphone,     match: ['campaign', 'email', 'sms', 'bulk'] },
  { key: 'Walk-in',    icon: Footprints,    match: ['walk'] },
];
const OTHER_SOURCE = { key: 'Other', icon: Tag, match: [] };

/* Pipeline stages, in order. rank = furthest stage a lead has reached */
const STAGES = [
  { key: 'lead',      label: 'Lead',      rank: 0, icon: Layers },
  { key: 'contact',   label: 'Contact',   rank: 1, icon: PhoneCall },
  { key: 'interested', label: 'Interested', rank: 2, icon: Star },
  { key: 'followup',  label: 'Follow-up', rank: 3, icon: CalendarCheck },
  { key: 'qualified', label: 'Qualified', rank: 4, icon: Target },
  { key: 'converted', label: 'Converted', rank: 5, icon: BadgeCheck },
];

const STATUS_RANK = {
  fresh: 0, new: 0, missed: 0,
  contacted: 1,
  interested: 2,
  followup: 3,
  qualified: 4,
  won: 5, converted: 5,
};
const LOST_STATUSES = ['lost', 'invalid'];

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');
const isAssigned = (l) => !!l.assignedAgent && norm(l.assignedAgent) !== 'unassigned';

const leadDate = (l) => l.createdAt ?? l.capturedAt ?? l.date ?? null;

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

const pct = (n, d) => (d > 0 ? Math.round((n / d) * 1000) / 10 : 0);
const fmtPct = (v) => `${Number.isInteger(v) ? v : v.toFixed(1)}%`;

const rankOfName = (name) => STATUS_RANK[norm(name)] ?? 0;

/* Furthest stage a lead has reached, honouring optional tracking flags on the lead */
function reachedRank(l) {
  const s = norm(l.status);
  const lost = LOST_STATUSES.includes(s);
  let rank = lost
    ? (l.lostAtStage ? rankOfName(l.lostAtStage) : 1) /* a closed lead has normally been contacted */
    : STATUS_RANK[s] ?? 0;

  if (l.contacted || Number(l.callsCompleted) > 0) rank = Math.max(rank, 1);
  if (l.interested) rank = Math.max(rank, 2);
  if (l.followUpDone || Number(l.followUpsCompleted) > 0) rank = Math.max(rank, 3);
  if (l.qualified) rank = Math.max(rank, 4);
  if (l.convertedAt && !lost) rank = 5;
  return rank;
}

const sourceKeyOf = (l) => {
  const raw = String(l.leadSource ?? l.source ?? '').toLowerCase();
  const hit = SOURCE_DEFS.find((d) => d.match.some((m) => raw.includes(m)));
  if (hit) return hit.key;
  return l.campaign ? 'Campaign' : OTHER_SOURCE.key;
};

/* Every lead gets a guaranteed unique id and derived report fields */
const buildLeads = (websiteId) =>
  (LEADS || [])
    .filter((l) => (l.websiteId ?? l.projectId) === websiteId)
    .map((l, i) => {
      const lost = LOST_STATUSES.includes(norm(l.status));
      const rank = reachedRank(l);
      return {
        ...l,
        id: l.id ?? `lead-${i}`,
        status: l.status || 'Fresh',
        assignedAgent: l.assignedAgent || 'Unassigned',
        _rank: rank,
        _lost: lost,
        _won: !lost && rank >= 5,
        _source: sourceKeyOf(l),
      };
    });

const aggregate = (rows) => {
  const total = rows.length;
  const reached = (n) => rows.filter((l) => l._rank >= n).length;
  return {
    total,
    fresh: rows.filter((l) => l._rank === 0 && !l._lost).length,
    assigned: rows.filter(isAssigned).length,
    unassigned: rows.filter((l) => !isAssigned(l)).length,
    contacted: reached(1),
    interested: reached(2),
    followedUp: reached(3),
    qualified: reached(4),
    converted: rows.filter((l) => l._won).length,
    lost: rows.filter((l) => l._lost).length,
  };
};

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const downloadCsv = (filename, headers, rows) => {
  const body = [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
  const blob = new Blob([`﻿${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 0);
};

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LMReports() {
  const { activeWebsiteId, activeWebsite } = useAuth();

  const agents = useMemo(
    () => (AGENTS || []).filter((a) => (a.websiteId ?? a.projectId) === activeWebsiteId),
    [activeWebsiteId]
  );

  const [allLeads, setAllLeads] = useState(() => buildLeads(activeWebsiteId));
  const [activeView, setActiveView] = useState('leads');
  const [range, setRange] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [agentFilter, setAgentFilter] = useState('all');
  const [agentSort, setAgentSort] = useState('conversions');
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  /* Reset on project change */
  useEffect(() => {
    setAllLeads(buildLeads(activeWebsiteId));
    setSourceFilter('all');
    setAgentFilter('all');
  }, [activeWebsiteId]);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const currentView = VIEWS.find((v) => v.key === activeView) || VIEWS[0];
  const rangeMeta = RANGES.find((r) => r.key === range) || RANGES[0];

  /* ========== DERIVED DATA ========== */
  const agentOf = useCallback(
    (l) => agents.find((a) => (l.assignedAgentId && a.id === l.assignedAgentId) || a.name === l.assignedAgent) || null,
    [agents]
  );

  /* Date range → source → agent filters. Leads with no date are kept so nothing silently vanishes */
  const leads = useMemo(() => {
    const cutoff = rangeMeta.days ? Date.now() - rangeMeta.days * 86400000 : null;
    return allLeads.filter((l) => {
      if (cutoff !== null) {
        const t = toTime(leadDate(l));
        if (!Number.isNaN(t) && t < cutoff) return false;
      }
      if (sourceFilter !== 'all' && l._source !== sourceFilter) return false;
      if (agentFilter !== 'all') {
        if (agentFilter === 'none') { if (isAssigned(l)) return false; }
        else if (agentOf(l)?.id !== agentFilter) return false;
      }
      return true;
    });
  }, [allLeads, rangeMeta, sourceFilter, agentFilter, agentOf]);

  const totals = useMemo(() => aggregate(leads), [leads]);

  const sourceRows = useMemo(() => {
    const defs = [...SOURCE_DEFS, OTHER_SOURCE];
    return defs
      .map((d) => {
        const rows = leads.filter((l) => l._source === d.key);
        return { ...d, ...aggregate(rows), share: pct(rows.length, leads.length) };
      })
      .filter((r) => r.key !== OTHER_SOURCE.key || r.total > 0);
  }, [leads]);

  const agentRows = useMemo(() => {
    const rows = agents.map((a) => {
      const mine = leads.filter((l) => agentOf(l)?.id === a.id);
      const agg = aggregate(mine);
      /* Use tracked counts when the data has them, otherwise infer from how far each lead progressed */
      const calls = mine.reduce((s, l) => s + (Number.isFinite(Number(l.callsCompleted)) && l.callsCompleted !== undefined ? Number(l.callsCompleted) : l._rank >= 1 ? 1 : 0), 0);
      const followUps = mine.reduce((s, l) => s + (Number.isFinite(Number(l.followUpsCompleted)) && l.followUpsCompleted !== undefined ? Number(l.followUpsCompleted) : l._rank >= 3 ? 1 : 0), 0);
      return {
        agent: a,
        assigned: agg.total,
        contacted: agg.contacted,
        calls,
        followUps,
        qualified: agg.qualified,
        conversions: agg.converted,
        lost: agg.lost,
        rate: pct(agg.converted, agg.total),
      };
    });
    const by = {
      conversions: (x, y) => y.conversions - x.conversions || y.rate - x.rate,
      rate: (x, y) => y.rate - x.rate || y.conversions - x.conversions,
      assigned: (x, y) => y.assigned - x.assigned,
      calls: (x, y) => y.calls - x.calls,
      name: (x, y) => String(x.agent.name).localeCompare(String(y.agent.name)),
    };
    return rows.sort(by[agentSort] || by.conversions);
  }, [agents, leads, agentOf, agentSort]);

  const agentTotals = useMemo(
    () => agentRows.reduce(
      (t, r) => ({
        assigned: t.assigned + r.assigned, contacted: t.contacted + r.contacted, calls: t.calls + r.calls,
        followUps: t.followUps + r.followUps, qualified: t.qualified + r.qualified,
        conversions: t.conversions + r.conversions, lost: t.lost + r.lost,
      }),
      { assigned: 0, contacted: 0, calls: 0, followUps: 0, qualified: 0, conversions: 0, lost: 0 }
    ),
    [agentRows]
  );

  const funnel = useMemo(() => {
    const counts = [
      totals.total, totals.contacted, totals.interested, totals.followedUp, totals.qualified, totals.converted,
    ];
    return STAGES.map((s, i) => ({
      ...s,
      count: counts[i],
      ofTotal: pct(counts[i], counts[0]),
      ofPrev: i === 0 ? 100 : pct(counts[i], counts[i - 1]),
      dropped: i === 0 ? 0 : Math.max(0, counts[i - 1] - counts[i]),
    }));
  }, [totals]);

  /* Mutually exclusive buckets, so the pipeline bar always adds up to the total */
  const statusMix = useMemo(() => {
    const open = leads.filter((l) => !l._lost && !l._won);
    return [
      { key: 'New',         n: open.filter((l) => l._rank === 0).length, tone: 'purple' },
      { key: 'In progress', n: open.filter((l) => l._rank >= 1 && l._rank <= 3).length, tone: 'amber' },
      { key: 'Qualified',   n: open.filter((l) => l._rank >= 4).length, tone: 'blue' },
      { key: 'Converted',   n: totals.converted, tone: 'emerald' },
      { key: 'Lost',        n: totals.lost, tone: 'rose' },
    ];
  }, [leads, totals]);

  /* Leads captured over time (8 buckets across the dated leads in view) */
  const trend = useMemo(() => {
    const dated = leads.map((l) => toTime(leadDate(l))).filter((t) => !Number.isNaN(t));
    if (dated.length === 0) return null;
    const min = Math.min(...dated);
    const max = Math.max(...dated);
    const buckets = 8;
    const span = Math.max(max - min, 1);
    const data = Array.from({ length: buckets }, (_, i) => ({ start: min + (span / buckets) * i, total: 0, converted: 0 }));
    leads.forEach((l) => {
      const t = toTime(leadDate(l));
      if (Number.isNaN(t)) return;
      const i = Math.min(buckets - 1, Math.floor(((t - min) / span) * buckets));
      data[i].total += 1;
      if (l._won) data[i].converted += 1;
    });
    return data;
  }, [leads]);

  const sourcesInData = useMemo(
    () => [...SOURCE_DEFS, OTHER_SOURCE].filter((d) => allLeads.some((l) => l._source === d.key)),
    [allLeads]
  );

  const filtersActive = range !== 'all' || sourceFilter !== 'all' || agentFilter !== 'all';
  const clearFilters = () => { setRange('all'); setSourceFilter('all'); setAgentFilter('all'); };

  const viewCounts = {
    leads: totals.total,
    source: sourceRows.filter((r) => r.total > 0).length,
    agent: agentRows.length,
    conversion: totals.converted,
  };

  /* ========== EXPORT ========== */
  const exportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    if (activeView === 'leads') {
      downloadCsv(`lead-report-${stamp}.csv`, ['Metric', 'Count', '% of total'], [
        ['Total leads', totals.total, '100%'],
        ['New leads', totals.fresh, fmtPct(pct(totals.fresh, totals.total))],
        ['Assigned leads', totals.assigned, fmtPct(pct(totals.assigned, totals.total))],
        ['Unassigned leads', totals.unassigned, fmtPct(pct(totals.unassigned, totals.total))],
        ['Contacted leads', totals.contacted, fmtPct(pct(totals.contacted, totals.total))],
        ['Interested leads', totals.interested, fmtPct(pct(totals.interested, totals.total))],
        ['Qualified leads', totals.qualified, fmtPct(pct(totals.qualified, totals.total))],
        ['Converted leads', totals.converted, fmtPct(pct(totals.converted, totals.total))],
        ['Lost leads', totals.lost, fmtPct(pct(totals.lost, totals.total))],
      ]);
    } else if (activeView === 'source') {
      downloadCsv(`source-report-${stamp}.csv`,
        ['Source', 'Leads', 'Share', 'Contacted', 'Interested', 'Qualified', 'Converted', 'Lost', 'Conversion rate'],
        sourceRows.map((r) => [r.key, r.total, fmtPct(r.share), r.contacted, r.interested, r.qualified, r.converted, r.lost, fmtPct(pct(r.converted, r.total))]));
    } else if (activeView === 'agent') {
      downloadCsv(`agent-report-${stamp}.csv`,
        ['Agent', 'Team', 'Leads assigned', 'Leads contacted', 'Calls completed', 'Follow-ups completed', 'Qualified', 'Conversions', 'Lost', 'Conversion rate'],
        agentRows.map((r) => [r.agent.name, r.agent.team || '', r.assigned, r.contacted, r.calls, r.followUps, r.qualified, r.conversions, r.lost, fmtPct(r.rate)]));
    } else {
      downloadCsv(`conversion-report-${stamp}.csv`,
        ['Stage', 'Leads', '% of all leads', '% of previous stage', 'Dropped from previous'],
        funnel.map((s) => [s.label, s.count, fmtPct(s.ofTotal), fmtPct(s.ofPrev), s.dropped]));
    }
    showToast(`${currentView.label} exported`);
  };

  const overallRate = pct(totals.converted, totals.total);
  const bestSource = useMemo(
    () => sourceRows.filter((r) => r.total > 0).sort((a, b) => pct(b.converted, b.total) - pct(a.converted, a.total) || b.total - a.total)[0],
    [sourceRows]
  );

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Reports</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <BarChart3 size={13} className="text-brand-magenta" />
              {activeView === 'leads' ? 'Measure lead performance' : currentView.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              disabled={totals.total === 0}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
            >
              <Download size={13} /> Export CSV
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
                {totals.total} lead{totals.total === 1 ? '' : 's'} · {fmtPct(overallRate)} converted
                {bestSource && bestSource.converted > 0 ? ` · best source: ${bestSource.key}` : ''}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <StatCard icon={Layers}     label="Total Leads"   value={totals.total}      color="purple" />
            <StatCard icon={UserPlus}   label="New Leads"     value={totals.fresh}      color="purple" />
            <StatCard icon={UserCheck}  label="Assigned"      value={totals.assigned}   color="emerald" />
            <StatCard icon={UserMinus}  label="Unassigned"    value={totals.unassigned} color="rose" />
            <StatCard icon={PhoneCall}  label="Contacted"     value={totals.contacted}  color="amber" />
            <StatCard icon={Star}       label="Interested"    value={totals.interested} color="amber" />
            <StatCard icon={Target}     label="Qualified"     value={totals.qualified}  color="purple" />
            <StatCard icon={BadgeCheck} label="Converted"     value={totals.converted}  color="emerald" />
            <StatCard icon={XCircle}    label="Lost"          value={totals.lost}       color="rose" />
            <StatCard icon={TrendingUp} label="Conversion %"  value={overallRate}       color="emerald" suffix="%" decimals />
          </div>
          <p className="text-[11px] text-brand-ink/50">
            Contacted, Interested and Qualified count every lead that has reached that stage or gone further.
          </p>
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

            <div className="ml-auto flex flex-wrap items-center gap-2">
              <SelectBox icon={Calendar} value={range} onChange={setRange} label="Date range">
                {RANGES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
              </SelectBox>
              <SelectBox icon={Filter} value={sourceFilter} onChange={setSourceFilter} label="Source">
                <option value="all">All sources</option>
                {sourcesInData.map((s) => <option key={s.key} value={s.key}>{s.key}</option>)}
              </SelectBox>
              <SelectBox icon={UserCheck} value={agentFilter} onChange={setAgentFilter} label="Agent">
                <option value="all">All agents</option>
                <option value="none">Unassigned</option>
                {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </SelectBox>
              {filtersActive && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-brand-magenta hover:bg-brand-magenta/10"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ============ LEAD REPORTS ============ */}
        {activeView === 'leads' && (
          totals.total === 0 ? (
            <Panel title="Lead Reports" subtitle="No data" icon={Layers}>
              <EmptyState icon={FileBarChart} message={filtersActive ? 'No leads match these filters' : 'No leads yet'} hint="Reports fill in as leads are captured and worked." />
            </Panel>
          ) : (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <Panel title="Pipeline Breakdown" subtitle="How the leads in view are distributed" icon={Layers}>
                <div className="mb-4 flex h-3 overflow-hidden rounded-full bg-brand-lilac">
                  {statusMix.filter((p) => p.n > 0).map((p) => (
                    <span
                      key={p.key}
                      title={`${p.key}: ${p.n}`}
                      className={`h-full bg-gradient-to-r ${BAR_COLORS[p.tone] || 'from-brand-purple to-brand-magenta'}`}
                      style={{ width: `${pct(p.n, totals.total)}%` }}
                    />
                  ))}
                </div>
                <div className="space-y-2">
                  {statusMix.map((p) => (
                    <div key={p.key} className="flex items-center gap-3 rounded-xl border border-brand-lilac/60 bg-white px-3 py-2">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${p.tone === 'purple' ? 'bg-brand-purple' : p.tone === 'amber' ? 'bg-amber-500' : p.tone === 'blue' ? 'bg-blue-500' : p.tone === 'emerald' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                      <span className="flex-1 text-xs font-semibold text-brand-ink">{p.key}</span>
                      <span className="font-mono text-[11px] text-brand-ink/60">{fmtPct(pct(p.n, totals.total))}</span>
                      <span className="w-10 text-right font-display text-sm font-bold tabular-nums text-brand-ink">{p.n}</span>
                    </div>
                  ))}
                </div>
              </Panel>

              <Panel title="Assignment Coverage" subtitle="Leads with and without an owner" icon={UserCheck}>
                <div className="space-y-4">
                  <MetricBar label="Assigned" value={totals.assigned} total={totals.total} tone="emerald" />
                  <MetricBar label="Unassigned" value={totals.unassigned} total={totals.total} tone="rose" />
                  <MetricBar label="Contacted" value={totals.contacted} total={totals.total} tone="amber" />
                  <MetricBar label="Not yet contacted" value={totals.total - totals.contacted} total={totals.total} tone="purple" />
                </div>
              </Panel>

              <Panel
                title="Leads Over Time"
                subtitle="Captured leads and conversions across the selected period"
                icon={Activity}
                className="xl:col-span-2"
              >
                {trend ? <TrendChart data={trend} /> : (
                  <EmptyState icon={Calendar} message="No dates on these leads" hint="Add a created date to leads to see this trend." compact />
                )}
              </Panel>
            </div>
          )
        )}

        {/* ============ SOURCE REPORTS ============ */}
        {activeView === 'source' && (
          <Panel title="Source Performance" subtitle="Compare leads generated from each channel" icon={Globe}>
            {totals.total === 0 ? (
              <EmptyState icon={Globe} message="No leads to compare" hint="Source reports appear once leads are captured." />
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {sourceRows.map((r) => (
                    <SourceCard key={r.key} row={r} best={bestSource?.key === r.key && r.converted > 0} />
                  ))}
                </div>

                <DataTable
                  headers={['Source', 'Leads', 'Share', 'Contacted', 'Interested', 'Qualified', 'Converted', 'Lost', 'Conv. rate']}
                  rows={sourceRows.map((r) => ({
                    key: r.key,
                    cells: [
                      <span key="n" className="flex items-center gap-2 font-semibold text-brand-ink"><r.icon size={13} className="text-brand-magenta" />{r.key}</span>,
                      r.total, fmtPct(r.share), r.contacted, r.interested, r.qualified, r.converted, r.lost,
                      <RateChip key="r" value={pct(r.converted, r.total)} />,
                    ],
                  }))}
                  footer={['All sources', totals.total, '100%', totals.contacted, totals.interested, totals.qualified, totals.converted, totals.lost, <RateChip key="f" value={overallRate} />]}
                />
              </div>
            )}
          </Panel>
        )}

        {/* ============ AGENT REPORTS ============ */}
        {activeView === 'agent' && (
          <Panel
            title="Agent Performance"
            subtitle={`${agentRows.length} agent${agentRows.length === 1 ? '' : 's'} in this project`}
            icon={Users}
            action={
              <SelectBox value={agentSort} onChange={setAgentSort} label="Sort agents">
                <option value="conversions">Most conversions</option>
                <option value="rate">Best conversion rate</option>
                <option value="assigned">Most leads</option>
                <option value="calls">Most calls</option>
                <option value="name">Name A–Z</option>
              </SelectBox>
            }
          >
            {agentRows.length === 0 ? (
              <EmptyState icon={Users} message="No agents in this project" hint="Add agents to start measuring performance." />
            ) : (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {agentRows.map((r, i) => <AgentCard key={r.agent.id} row={r} rank={i + 1} />)}
                </div>

                <DataTable
                  headers={['Agent', 'Assigned', 'Contacted', 'Calls', 'Follow-ups', 'Qualified', 'Converted', 'Lost', 'Conv. rate']}
                  rows={agentRows.map((r) => ({
                    key: r.agent.id,
                    cells: [
                      <span key="n" className="flex items-center gap-2 font-semibold text-brand-ink"><Avatar name={r.agent.name} size="xs" />{r.agent.name}</span>,
                      r.assigned, r.contacted, r.calls, r.followUps, r.qualified, r.conversions, r.lost,
                      <RateChip key="r" value={r.rate} />,
                    ],
                  }))}
                  footer={['Team total', agentTotals.assigned, agentTotals.contacted, agentTotals.calls, agentTotals.followUps, agentTotals.qualified, agentTotals.conversions, agentTotals.lost, <RateChip key="f" value={pct(agentTotals.conversions, agentTotals.assigned)} />]}
                />
                <p className="text-[11px] text-brand-ink/50">
                  Calls and follow-ups use each lead’s tracked counts when available; otherwise they are estimated from how far the lead progressed.
                </p>
              </div>
            )}
          </Panel>
        )}

        {/* ============ CONVERSION REPORTS ============ */}
        {activeView === 'conversion' && (
          <Panel title="Conversion Funnel" subtitle="Lead → Contact → Interested → Follow-up → Qualified → Converted" icon={TrendingUp}>
            {totals.total === 0 ? (
              <EmptyState icon={TrendingUp} message="No leads to track" hint="The funnel fills in as leads move through the pipeline." />
            ) : (
              <div className="space-y-5">
                <div className="space-y-1">
                  {funnel.map((s, i) => (
                    <div key={s.key}>
                      {i > 0 && (
                        <div className="flex items-center justify-center gap-2 py-1 text-[10px] font-semibold text-brand-ink/50">
                          <ArrowDown size={11} className="text-brand-magenta" />
                          {fmtPct(s.ofPrev)} continue
                          {s.dropped > 0 && <span className="text-rose-500">· {s.dropped} dropped</span>}
                        </div>
                      )}
                      <FunnelBar stage={s} />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <MiniMetric label="Lead → Contact" value={fmtPct(funnel[1].ofPrev)} />
                  <MiniMetric label="Contact → Qualified" value={fmtPct(pct(totals.qualified, totals.contacted))} />
                  <MiniMetric label="Qualified → Converted" value={fmtPct(funnel[5].ofPrev)} />
                  <MiniMetric label="Lead → Converted" value={fmtPct(overallRate)} />
                </div>
              </div>
            )}
          </Panel>
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   REPORT PIECES
   ═══════════════════════════════════════════════════════════════ */
function FunnelBar({ stage: s }) {
  const Icon = s.icon;
  const width = Math.max(s.ofTotal, s.count > 0 ? 6 : 0);
  return (
    <div className="flex items-center gap-3">
      <span className="flex w-28 shrink-0 items-center gap-2 text-xs font-semibold text-brand-ink">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-lilac/60 text-brand-magenta"><Icon size={13} /></span>
        {s.label}
      </span>
      <div className="relative h-9 flex-1 overflow-hidden rounded-xl bg-brand-lilac/50">
        <div
          className="flex h-full items-center rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple px-3 text-xs font-bold text-white transition-all duration-500"
          style={{ width: `${width}%` }}
        >
          <span className="whitespace-nowrap">{s.count}</span>
        </div>
      </div>
      <span className="w-14 shrink-0 text-right font-mono text-[11px] text-brand-ink/60">{fmtPct(s.ofTotal)}</span>
    </div>
  );
}

function MetricBar({ label, value, total, tone }) {
  const p = Math.min(100, pct(value, total));
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-semibold text-brand-ink/80">{label}</span>
        <span className="font-mono text-brand-ink/60"><span className="font-bold text-brand-ink">{value}</span> · {fmtPct(p)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-brand-lilac">
        <div className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${BAR_COLORS[tone] || BAR_COLORS.purple}`} style={{ width: `${p}%` }} />
      </div>
    </div>
  );
}

function TrendChart({ data }) {
  const max = Math.max(...data.map((d) => d.total), 1);
  const fmt = (t) => new Date(t).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  return (
    <div>
      <div className="flex h-44 items-end gap-2 rounded-xl border border-brand-lilac/60 bg-brand-mist/40 p-3">
        {data.map((d, i) => (
          <div key={i} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${fmt(d.start)} · ${d.total} leads · ${d.converted} converted`}>
            <span className="font-mono text-[10px] font-bold text-brand-ink/70">{d.total}</span>
            <div className="relative flex w-full flex-1 items-end">
              <div className="w-full rounded-t-lg bg-gradient-to-t from-brand-purple to-brand-magenta transition-all duration-500 group-hover:brightness-110" style={{ height: `${(d.total / max) * 100}%`, minHeight: d.total ? 4 : 0 }}>
                {d.converted > 0 && (
                  <div className="w-full rounded-t-lg bg-emerald-400/90" style={{ height: `${(d.converted / d.total) * 100}%` }} />
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        {data.map((d, i) => (
          <span key={i} className="min-w-0 flex-1 truncate text-center font-mono text-[9px] text-brand-ink/50">{fmt(d.start)}</span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-brand-ink/60">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-gradient-to-br from-brand-magenta to-brand-purple" /> Leads captured</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> Converted</span>
      </div>
    </div>
  );
}

function SourceCard({ row: r, best }) {
  const Icon = r.icon;
  const rate = pct(r.converted, r.total);
  return (
    <div className={`group relative overflow-hidden rounded-2xl border-2 bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_36px_-14px_rgba(227,28,121,0.3)] ${best ? 'border-emerald-300' : 'border-brand-lilac/80 hover:border-brand-magenta/50'}`}>
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-md">
          <Icon size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-brand-ink">{r.key}</p>
          <p className="font-mono text-[10px] text-brand-ink/50">{fmtPct(r.share)} of leads</p>
        </div>
        {best && <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES.emerald}`}>Best</span>}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <MiniMetric label="Leads" value={r.total} />
        <MiniMetric label="Converted" value={r.converted} />
        <MiniMetric label="Rate" value={fmtPct(rate)} />
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-brand-lilac">
        <div className={`h-full rounded-full bg-gradient-to-r ${BAR_COLORS.purple}`} style={{ width: `${Math.min(100, r.share)}%` }} />
      </div>
    </div>
  );
}

function AgentCard({ row: r, rank }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border-2 border-brand-lilac/80 bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand-magenta/50 hover:shadow-[0_16px_36px_-14px_rgba(227,28,121,0.3)]">
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-brand-magenta to-brand-purple transition-transform duration-500 group-hover:scale-x-100" />
      <div className="flex items-center gap-3">
        <Avatar name={r.agent.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-semibold text-brand-ink">{r.agent.name}</p>
          <p className="truncate text-xs text-brand-ink/50">{r.agent.team || 'Agent'}</p>
        </div>
        <span className="rounded-full bg-brand-lilac/60 px-2 py-0.5 font-mono text-[10px] font-bold text-brand-purple">#{rank}</span>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        <MiniMetric label="Assigned" value={r.assigned} />
        <MiniMetric label="Calls" value={r.calls} />
        <MiniMetric label="Qualified" value={r.qualified} />
        <MiniMetric label="Won" value={r.conversions} />
      </div>
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[11px]">
          <span className="font-semibold text-brand-ink/70">Conversion rate</span>
          <span className="font-mono font-bold text-brand-ink">{fmtPct(r.rate)}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-brand-lilac">
          <div className={`h-full rounded-full bg-gradient-to-r ${BAR_COLORS.emerald}`} style={{ width: `${Math.min(100, r.rate)}%` }} />
        </div>
      </div>
    </div>
  );
}

function RateChip({ value }) {
  const tone = value >= 20 ? 'emerald' : value >= 8 ? 'amber' : 'slate';
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES[tone]}`}>{fmtPct(value)}</span>;
}

function DataTable({ headers, rows, footer }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-brand-lilac/70 bg-white">
      <table className="w-full min-w-[720px] text-left text-xs">
        <thead>
          <tr className="border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
            {headers.map((h, i) => (
              <th key={h} className={`px-4 py-3 font-medium ${i === 0 ? '' : 'text-right'}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-brand-lilac/50 transition-colors last:border-b-0 hover:bg-brand-mist/50">
              {r.cells.map((c, i) => (
                <td key={i} className={`px-4 py-3 tabular-nums text-brand-ink/80 ${i === 0 ? '' : 'text-right'}`}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr className="border-t-2 border-brand-lilac/70 bg-brand-mist/50 font-bold text-brand-ink">
              {footer.map((c, i) => (
                <td key={i} className={`px-4 py-3 tabular-nums ${i === 0 ? '' : 'text-right'}`}>{c}</td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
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

function MiniMetric({ label, value }) {
  return (
    <div className="rounded-lg border border-brand-lilac/60 bg-white px-1.5 py-2">
      <p className="font-display text-sm font-bold tabular-nums text-brand-ink">{value}</p>
      <p className="font-mono text-[9px] uppercase tracking-wide text-brand-ink/50">{label}</p>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   LEAF COMPONENTS (same as LMAssignment)
   ═══════════════════════════════════════════════════════════════ */
const StatCard = memo(function StatCard({ icon: Icon, label, value, color = 'purple', suffix = '', decimals = false }) {
  const t = STAT_THEMES[color] || STAT_THEMES.purple;
  const shown = decimals
    ? (value || 0).toLocaleString('en-IN', { maximumFractionDigits: 1 })
    : (value || 0).toLocaleString('en-IN');
  return (
    <div className={`group relative flex flex-col items-start gap-2 overflow-hidden rounded-2xl border-2 bg-gradient-to-br from-white via-white to-brand-mist/40 p-4 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.12)] transition-all duration-300 hover:-translate-y-1.5 animate-fade-slide-in ${t.border} ${t.glow}`}>
      <span className={`absolute inset-x-0 top-0 h-1.5 origin-left scale-x-0 bg-gradient-to-r ${t.bar} transition-transform duration-500 group-hover:scale-x-100`} />
      <span className={`flex h-9 w-9 items-center justify-center rounded-xl border ${t.border} ${t.bg} ${t.fg} shadow-sm transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6`}>
        <Icon size={16} />
      </span>
      <div>
        <p className="font-display text-2xl font-bold leading-tight tabular-nums text-brand-ink">{shown}{suffix}</p>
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

const EmptyState = memo(function EmptyState({ icon: Icon = BarChart3, message, hint, compact = false }) {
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