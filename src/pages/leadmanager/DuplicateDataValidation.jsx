// src/pages/leadmanager/DuplicateDataValidation.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ShieldCheck, Search, X, Filter, Check, AlertCircle, CheckCircle2,
  Copy, Ban, Merge, ArrowRightCircle, Phone, Mail, User, Hash,
  Globe, Layers, Tag, ShieldAlert, Eye, Pencil, Trash2, Plus,
  Settings2, ToggleLeft, ToggleRight, Building2, Users, Activity,
  FileCheck2, FileWarning, ArrowRightLeft, ChevronRight, Info,
  ListChecks, BadgeCheck, CircleAlert, Sparkles, Database,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const norm = (v) => String(v ?? '').toLowerCase().trim();
const digitsOnly = (v) => String(v ?? '').replace(/\D/g, '');
const isEmail = (v) => /^\S+@\S+\.\S+$/.test(String(v ?? '').trim());
const isPhone = (v) => digitsOnly(v).length >= 7 && digitsOnly(v).length <= 15;

/* Configurable matching criteria — can be toggled per project */
const MATCH_FIELDS = [
  { key: 'phone',      label: 'Phone Number',      icon: Phone,  desc: 'Normalized digits must match' },
  { key: 'email',      label: 'Email Address',     icon: Mail,   desc: 'Case-insensitive email match' },
  { key: 'customerId', label: 'Customer ID',       icon: User,   desc: 'Exact customer identifier match' },
  { key: 'externalId', label: 'External Lead ID',  icon: Hash,   desc: 'Match on external/CRM reference' },
  { key: 'nameCity',   label: 'Name + City',       icon: Globe,  desc: 'Project-specific fuzzy match' },
];

/* Validation rule definitions */
const VALIDATION_RULES = [
  { key: 'required',  label: 'Required Fields',    icon: ListChecks, desc: 'Name, phone or email must be present' },
  { key: 'phone',     label: 'Phone Validation',   icon: Phone,      desc: '7–15 digits, numeric format' },
  { key: 'email',     label: 'Email Validation',   icon: Mail,       desc: 'Valid email address format' },
  { key: 'source',    label: 'Source Validation',  icon: Layers,     desc: 'Source must be from allowed list' },
  { key: 'category',  label: 'Category Validation',icon: Tag,        desc: 'Category must exist in project config' },
  { key: 'duplicate', label: 'Duplicate Checking', icon: Copy,       desc: 'Run duplicate match before save' },
];

const ALLOWED_SOURCES = ['Website', 'Landing Page', 'Google Ads', 'Meta Ads', 'WhatsApp', 'Referral', 'Manual Entry', 'Excel/CSV Import'];
const ALLOWED_CATEGORIES = ['Hot Lead', 'Premium Customer', 'High Value', 'Urgent', 'Callback', 'Interested', 'Existing Customer', 'Referral', 'Campaign Lead'];

/* TONES for badge chips */
const TONES = {
  purple:  'bg-violet-100 text-brand-purple ring-violet-200',
  emerald: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  amber:   'bg-amber-100 text-amber-700 ring-amber-200',
  rose:    'bg-rose-100 text-brand-magenta ring-rose-200',
  slate:   'bg-slate-100 text-slate-600 ring-slate-200',
  sky:     'bg-sky-100 text-sky-700 ring-sky-200',
};

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadSource = (l) => l.leadSource || 'Unknown';
const leadName = (l) => l.name || 'Unnamed lead';
const initials = (name) =>
  String(name || '?').split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase();

/* Lock background page scroll while a modal is open */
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

/* Group leads that share at least one enabled match field */
function findDuplicateGroups(leads, matchConfig) {
  const enabled = MATCH_FIELDS.filter((f) => matchConfig[f.key]?.enabled);
  if (enabled.length === 0) return [];

  const buckets = new Map(); // key -> list of leads

  const keyFor = (lead, field) => {
    if (field.key === 'phone') return digitsOnly(leadPhone(lead));
    if (field.key === 'email') return norm(leadEmail(lead));
    if (field.key === 'customerId') return norm(lead.customerId);
    if (field.key === 'externalId') return norm(lead.externalId);
    if (field.key === 'nameCity') return `${norm(leadName(lead))}|${norm(lead.city)}`;
    return '';
  };

  leads.forEach((lead) => {
    enabled.forEach((field) => {
      const key = keyFor(lead, field);
      if (!key) return;
      const bucketKey = `${field.key}:${key}`;
      if (!buckets.has(bucketKey)) buckets.set(bucketKey, { field: field.key, key, leads: [] });
      buckets.get(bucketKey).leads.push(lead);
    });
  });

  // Build unique groups — merge leads that are connected via ANY match
  const groups = [];
  const visited = new Set();

  const bucketsList = [...buckets.values()].filter((b) => b.leads.length > 1);

  const groupMap = new Map(); // leadId -> group index
  bucketsList.forEach((b) => {
    b.leads.forEach((lead) => {
      if (!groupMap.has(lead.id)) {
        const g = { id: `grp_${groups.length + 1}`, reason: b.field, leads: [], matchedOn: new Set() };
        groups.push(g);
        groupMap.set(lead.id, groups.length - 1);
      }
      const gIdx = groupMap.get(lead.id);
      if (!groups[gIdx].leads.some((l) => l.id === lead.id)) groups[gIdx].leads.push(lead);
      groups[gIdx].matchedOn.add(b.field);
    });
  });

  // Merge overlapping groups
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < groups.length; i += 1) {
      for (let j = i + 1; j < groups.length; j += 1) {
        const overlaps = groups[i].leads.some((l) => groups[j].leads.some((x) => x.id === l.id));
        if (overlaps) {
          groups[i].leads = [
            ...groups[i].leads,
            ...groups[j].leads.filter((l) => !groups[i].leads.some((x) => x.id === l.id)),
          ];
          groups[j].matchedOn.forEach((m) => groups[i].matchedOn.add(m));
          groups.splice(j, 1);
          merged = true;
          break;
        }
      }
      if (merged) break;
    }
  }

  return groups.map((g, i) => ({
    ...g,
    id: `grp_${i + 1}`,
    matchedOn: [...g.matchedOn],
  }));
}

/* Run validation against config */
function validateLead(lead, validationConfig) {
  const issues = [];
  const reqs = validationConfig.required;

  if (reqs.enabled) {
    if (!leadName(lead) || leadName(lead) === 'Unnamed lead') issues.push({ rule: 'required', msg: 'Missing name' });
    if (!leadPhone(lead) && !leadEmail(lead)) issues.push({ rule: 'required', msg: 'Missing phone or email' });
  }
  if (validationConfig.phone.enabled && leadPhone(lead) && !isPhone(leadPhone(lead))) {
    issues.push({ rule: 'phone', msg: 'Invalid phone format' });
  }
  if (validationConfig.email.enabled && leadEmail(lead) && !isEmail(leadEmail(lead))) {
    issues.push({ rule: 'email', msg: 'Invalid email format' });
  }
  if (validationConfig.source.enabled && !ALLOWED_SOURCES.includes(leadSource(lead))) {
    issues.push({ rule: 'source', msg: `Unknown source "${leadSource(lead)}"` });
  }
  if (validationConfig.category.enabled && lead.category && !ALLOWED_CATEGORIES.includes(lead.category)) {
    issues.push({ rule: 'category', msg: `Unknown category "${lead.category}"` });
  }
  return issues;
}

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function DuplicateDataValidation() {
  const { activeWebsiteId, activeWebsite } = useAuth();

  /* Project leads */
  const [leads, setLeads] = useState(() =>
    (LEADS || [])
      .filter((l) => l.websiteId === activeWebsiteId)
      .map((l) => ({
        ...l,
        customerId: l.customerId || '',
        externalId: l.externalId || '',
        category: l.category || (l.tags && l.tags[0]) || '',
      }))
  );

  useEffect(() => {
    setLeads(
      (LEADS || [])
        .filter((l) => l.websiteId === activeWebsiteId)
        .map((l) => ({
          ...l,
          customerId: l.customerId || '',
          externalId: l.externalId || '',
          category: l.category || (l.tags && l.tags[0]) || '',
        }))
    );
  }, [activeWebsiteId]);

  /* Config */
  const [matchConfig, setMatchConfig] = useState(() =>
    Object.fromEntries(MATCH_FIELDS.map((f, i) => [f.key, { enabled: i < 2 }]))
  );
  const [validationConfig, setValidationConfig] = useState(() =>
    Object.fromEntries(VALIDATION_RULES.map((r) => [r.key, { enabled: true }]))
  );
  const [autoBlock, setAutoBlock] = useState(true);

  /* UI */
  const [activeTab, setActiveTab] = useState('duplicates');
  const [search, setSearch] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [reviewing, setReviewing] = useState(null); // { group, primaryId }
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);
  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  /* Derived data */
  const duplicateGroups = useMemo(() => findDuplicateGroups(leads, matchConfig), [leads, matchConfig]);

  const validationIssues = useMemo(() => {
    const rows = [];
    leads.forEach((lead) => {
      const issues = validateLead(lead, validationConfig);
      if (issues.length > 0) rows.push({ lead, issues });
    });
    return rows;
  }, [leads, validationConfig]);

  const stats = useMemo(() => {
    const enabledMatches = MATCH_FIELDS.filter((f) => matchConfig[f.key]?.enabled).length;
    const enabledRules = VALIDATION_RULES.filter((r) => validationConfig[r.key]?.enabled).length;
    const dupLeadCount = duplicateGroups.reduce((sum, g) => sum + g.leads.length, 0);
    const dupExcess = duplicateGroups.reduce((sum, g) => sum + Math.max(0, g.leads.length - 1), 0);
    return {
      groups: duplicateGroups.length,
      dupLeadCount,
      dupExcess,
      issueCount: validationIssues.length,
      enabledMatches,
      enabledRules,
    };
  }, [duplicateGroups, validationIssues, matchConfig, validationConfig]);

  /* Filtered duplicate groups */
  const filteredGroups = useMemo(() => {
    const q = norm(search);
    if (!q) return duplicateGroups;
    return duplicateGroups.filter((g) => {
      if (norm(g.id).includes(q)) return true;
      return g.leads.some((l) => norm(leadName(l)).includes(q) || norm(leadPhone(l)).includes(q) || norm(leadEmail(l)).includes(q));
    });
  }, [duplicateGroups, search]);

  /* Filtered validation rows */
  const filteredIssues = useMemo(() => {
    const q = norm(search);
    if (!q) return validationIssues;
    return validationIssues.filter(({ lead }) =>
      norm(leadName(lead)).includes(q) || norm(leadPhone(lead)).includes(q) || norm(leadEmail(lead)).includes(q)
    );
  }, [validationIssues, search]);

  /* Config toggles */
  const toggleMatch = (key) => setMatchConfig((prev) => ({ ...prev, [key]: { ...prev[key], enabled: !prev[key].enabled } }));
  const toggleRule = (key) => setValidationConfig((prev) => ({ ...prev, [key]: { ...prev[key], enabled: !prev[key].enabled } }));

  /* Merge action */
  const mergeGroup = (groupId, primaryId) => {
    const group = duplicateGroups.find((g) => g.id === groupId);
    if (!group) return;
    const primary = group.leads.find((l) => l.id === primaryId);
    if (!primary) return;

    const otherIds = new Set(group.leads.filter((l) => l.id !== primaryId).map((l) => l.id));
    setLeads((prev) => prev.filter((l) => !otherIds.has(l.id)));
    setReviewing(null);
    setSelectedGroupId(null);
    showToast(`Merged ${otherIds.size} duplicate(s) into ${leadName(primary)}`);
  };

  /* Delete single lead (from a validation issue row) */
  const deleteLead = (leadId) => {
    const lead = leads.find((l) => l.id === leadId);
    setLeads((prev) => prev.filter((l) => l.id !== leadId));
    showToast(`Lead "${lead ? leadName(lead) : ''}" deleted`, 'error');
  };

  /* Tabs */
  const TABS = [
    { key: 'duplicates', label: 'Duplicate Detection', icon: Copy,        count: duplicateGroups.length },
    { key: 'validation', label: 'Data Validation',    icon: ShieldAlert, count: validationIssues.length },
    { key: 'rules',      label: 'Rules & Configuration', icon: Settings2, count: null },
  ];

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
              Duplicate & Data Validation
            </h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <ShieldCheck size={13} className="text-brand-magenta" />
              Detect duplicate records and maintain accurate lead information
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
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Data Health Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {stats.groups} duplicate group{stats.groups === 1 ? '' : 's'} · {stats.issueCount} validation issue{stats.issueCount === 1 ? '' : 's'} detected
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Database}    label="Total Leads"        value={leads.length}          color="purple" />
            <StatCard icon={Copy}        label="Duplicate Groups"   value={stats.groups}          color="rose" />
            <StatCard icon={CircleAlert} label="Duplicate Records"  value={stats.dupExcess}       color="amber" />
            <StatCard icon={ShieldAlert} label="Validation Issues"  value={stats.issueCount}      color="rose" />
            <StatCard icon={CheckCircle2} label="Match Fields On"   value={stats.enabledMatches}  color="emerald" />
          </div>
        </div>

        {/* TABS */}
        <div className="card !p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {TABS.map((t) => (
              <FilterTab
                key={t.key}
                label={t.label}
                icon={t.icon}
                count={t.count}
                active={activeTab === t.key}
                onClick={() => setActiveTab(t.key)}
              />
            ))}
          </div>
        </div>

        {/* TAB CONTENT */}
        {activeTab !== 'rules' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, phone, email or group ID"
                className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
              />
            </div>
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-semibold text-brand-magenta hover:bg-brand-magenta/10"
              >
                <X size={12} /> Clear
              </button>
            )}
          </div>
        )}

        {activeTab === 'duplicates' && (
          <Panel
            title="Potential Duplicates"
            subtitle={`${filteredGroups.length} group${filteredGroups.length === 1 ? '' : 's'} matched on ${stats.enabledMatches} field${stats.enabledMatches === 1 ? '' : 's'}`}
            icon={Copy}
          >
            {filteredGroups.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                message="No duplicates detected"
                hint="Enable more match fields in Rules & Configuration to widen the search."
              />
            ) : (
              <div className="space-y-4">
                {filteredGroups.map((group) => (
                  <DuplicateGroupCard
                    key={group.id}
                    group={group}
                    expanded={selectedGroupId === group.id}
                    onToggle={() => setSelectedGroupId(selectedGroupId === group.id ? null : group.id)}
                    onReview={() => setReviewing({ group, primaryId: group.leads[0]?.id })}
                    onMerge={() => setReviewing({ group, primaryId: group.leads[0]?.id })}
                  />
                ))}
              </div>
            )}
          </Panel>
        )}

        {activeTab === 'validation' && (
          <Panel
            title="Validation Issues"
            subtitle={`${filteredIssues.length} lead${filteredIssues.length === 1 ? '' : 's'} with issues`}
            icon={ShieldAlert}
          >
            {filteredIssues.length === 0 ? (
              <EmptyState
                icon={BadgeCheck}
                message="All leads pass validation"
                hint="No issues detected with the current rule set."
              />
            ) : (
              <div className="overflow-hidden rounded-xl border border-brand-lilac/70 bg-white">
                <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,2.2fr)_120px] items-center gap-4 border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
                  <span>Lead</span>
                  <span>Contact</span>
                  <span>Issues</span>
                  <span className="text-right">Actions</span>
                </div>
                {filteredIssues.map(({ lead, issues }) => (
                  <ValidationRow
                    key={lead.id}
                    lead={lead}
                    issues={issues}
                    onDelete={() => deleteLead(lead.id)}
                  />
                ))}
              </div>
            )}
          </Panel>
        )}

        {activeTab === 'rules' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Panel title="Duplicate Matching Criteria" subtitle="Select fields used to detect duplicates" icon={Copy}>
              <div className="space-y-2">
                {MATCH_FIELDS.map((f) => {
                  const Icon = f.icon;
                  const enabled = matchConfig[f.key]?.enabled;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => toggleMatch(f.key)}
                      className={`flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                        enabled
                          ? 'border-brand-magenta/40 bg-brand-magenta/[0.04]'
                          : 'border-brand-lilac bg-white hover:border-brand-magenta/30'
                      }`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${enabled ? 'bg-gradient-to-br from-brand-magenta to-brand-purple text-white' : 'bg-brand-lilac/60 text-brand-ink/50'}`}>
                        <Icon size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-brand-ink">{f.label}</p>
                        <p className="text-[11px] text-brand-ink/50">{f.desc}</p>
                      </div>
                      {enabled ? <ToggleRight size={22} className="shrink-0 text-brand-magenta" /> : <ToggleLeft size={22} className="shrink-0 text-brand-ink/30" />}
                    </button>
                  );
                })}
              </div>
            </Panel>

            <Panel title="Validation Rules" subtitle="Enable checks applied before creating or importing a lead" icon={ListChecks}>
              <div className="space-y-2">
                {VALIDATION_RULES.map((r) => {
                  const Icon = r.icon;
                  const enabled = validationConfig[r.key]?.enabled;
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => toggleRule(r.key)}
                      className={`flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                        enabled
                          ? 'border-emerald-400/50 bg-emerald-50/60'
                          : 'border-brand-lilac bg-white hover:border-emerald-300'
                      }`}
                    >
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${enabled ? 'bg-gradient-to-br from-emerald-500 to-emerald-400 text-white' : 'bg-brand-lilac/60 text-brand-ink/50'}`}>
                        <Icon size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-brand-ink">{r.label}</p>
                        <p className="text-[11px] text-brand-ink/50">{r.desc}</p>
                      </div>
                      {enabled ? <ToggleRight size={22} className="shrink-0 text-emerald-500" /> : <ToggleLeft size={22} className="shrink-0 text-brand-ink/30" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-xl border border-brand-lilac/70 bg-brand-mist/40 p-3">
                <div className="flex items-start gap-2">
                  <Info size={14} className="mt-0.5 shrink-0 text-brand-magenta" />
                  <div>
                    <p className="text-xs font-semibold text-brand-ink">Block on duplicate</p>
                    <p className="text-[11px] text-brand-ink/55">When enabled, duplicate detection blocks new leads from being saved.</p>
                    <button
                      type="button"
                      onClick={() => setAutoBlock((v) => !v)}
                      className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all ${
                        autoBlock ? 'bg-emerald-500 text-white hover:bg-emerald-600' : 'bg-brand-lilac text-brand-ink/60 hover:bg-brand-lilac/70'
                      }`}
                    >
                      {autoBlock ? <><ShieldCheck size={12} /> Enabled</> : <><Ban size={12} /> Disabled</>}
                    </button>
                  </div>
                </div>
              </div>
            </Panel>
          </div>
        )}

        {/* MODALS */}
        {reviewing && (
          <MergeReviewModal
            group={reviewing.group}
            initialPrimaryId={reviewing.primaryId}
            onClose={() => setReviewing(null)}
            onMerge={(primaryId) => mergeGroup(reviewing.group.id, primaryId)}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   DUPLICATE GROUP CARD
   ═══════════════════════════════════════════════════════════════ */
function DuplicateGroupCard({ group, expanded, onToggle, onMerge }) {
  const primary = group.leads[0];
  const matchedFields = group.matchedOn.map((k) => MATCH_FIELDS.find((f) => f.key === k)).filter(Boolean);

  return (
    <div className={`overflow-hidden rounded-2xl border-2 transition-all ${expanded ? 'border-brand-magenta/50 bg-brand-magenta/[0.02]' : 'border-brand-lilac bg-white'}`}>
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-brand-mist/40"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-sm">
          <Copy size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[9px] uppercase tracking-wider text-brand-magenta">{group.id}</p>
          <p className="truncate font-display text-sm font-semibold text-brand-ink">
            {primary.name || 'Unnamed'} + {group.leads.length - 1} other{group.leads.length - 1 === 1 ? '' : 's'}
          </p>
        </div>
        <div className="hidden flex-wrap items-center gap-1 sm:flex">
          {matchedFields.map((f) => {
            const Icon = f.icon;
            return (
              <span key={f.key} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES.amber}`}>
                <Icon size={9} /> {f.label}
              </span>
            );
          })}
        </div>
        <ChevronRight size={16} className={`shrink-0 text-brand-ink/40 transition-transform ${expanded ? 'rotate-90' : ''}`} />
      </button>

      {expanded && (
        <div className="border-t border-brand-lilac/70 bg-white px-4 py-4">
          <div className="space-y-2">
            {group.leads.map((l, idx) => (
              <div key={l.id} className="flex items-center gap-3 rounded-xl border border-brand-lilac/60 bg-brand-mist/30 px-3 py-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-[11px] font-bold text-white">
                  {initials(l.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-brand-ink">{l.name || 'Unnamed lead'}</p>
                  <p className="truncate text-[11px] text-brand-ink/50">
                    {leadPhone(l) || '—'} · {leadEmail(l) || '—'}
                  </p>
                </div>
                {idx === 0 && (
                  <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES.emerald}`}>
                    <BadgeCheck size={9} /> Suggested Primary
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={onMerge}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] hover:-translate-y-0.5"
            >
              <Merge size={12} /> Review & Merge
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   VALIDATION ROW
   ═══════════════════════════════════════════════════════════════ */
function ValidationRow({ lead, issues, onDelete }) {
  return (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_minmax(0,2.2fr)_120px] items-center gap-4 border-b border-brand-lilac/50 px-4 py-3 text-xs last:border-b-0 hover:bg-brand-mist/50">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-[11px] font-bold text-white">
          {initials(lead.name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-brand-ink">{lead.name || 'Unnamed lead'}</p>
          <p className="truncate text-[11px] text-brand-ink/50">{lead.id}</p>
        </div>
      </div>
      <div className="min-w-0">
        <p className="truncate font-medium text-brand-ink/80">{leadPhone(lead) || '—'}</p>
        {leadEmail(lead) && <p className="truncate text-[11px] text-brand-ink/50">{leadEmail(lead)}</p>}
      </div>
      <div className="flex min-w-0 flex-wrap gap-1">
        {issues.map((iss, i) => (
          <span key={`${iss.rule}-${i}`} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES.rose}`}>
            <AlertCircle size={9} /> {iss.msg}
          </span>
        ))}
      </div>
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-500 hover:bg-rose-100"
        >
          <Trash2 size={12} /> Delete
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MERGE REVIEW MODAL
   ═══════════════════════════════════════════════════════════════ */
function MergeReviewModal({ group, initialPrimaryId, onClose, onMerge }) {
  useLockBodyScroll();
  const [primaryId, setPrimaryId] = useState(initialPrimaryId || group.leads[0]?.id);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const primary = group.leads.find((l) => l.id === primaryId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Review duplicate merge">
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]">
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <Merge size={15} />
            </span>
            <div>
              <h2 className="font-display text-[15px] font-bold text-brand-ink">Review Duplicate Group</h2>
              <p className="text-[11px] text-brand-ink/55">Pick which record should be kept — others will be removed.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[65vh] space-y-3 overflow-y-auto overscroll-contain p-5">
          {group.leads.map((l) => {
            const isPrimary = l.id === primaryId;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => setPrimaryId(l.id)}
                className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition-all ${
                  isPrimary
                    ? 'border-brand-magenta bg-brand-magenta/[0.05] shadow-sm'
                    : 'border-brand-lilac bg-white hover:border-brand-magenta/40'
                }`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white ${isPrimary ? 'bg-gradient-to-br from-brand-magenta to-brand-purple' : 'bg-slate-400'}`}>
                  {initials(l.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-display text-sm font-semibold text-brand-ink">{l.name || 'Unnamed lead'}</p>
                    {isPrimary && (
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES.emerald}`}>
                        <BadgeCheck size={9} /> Keep
                      </span>
                    )}
                  </div>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-brand-ink/60">
                    <span className="inline-flex items-center gap-1"><Phone size={10} /> {leadPhone(l) || '—'}</span>
                    <span className="inline-flex items-center gap-1"><Mail size={10} /> {leadEmail(l) || '—'}</span>
                    <span className="inline-flex items-center gap-1"><Globe size={10} /> {leadSource(l)}</span>
                  </p>
                </div>
                <div className="shrink-0 pt-1">
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full border-2 ${isPrimary ? 'border-brand-magenta bg-brand-magenta' : 'border-brand-lilac bg-white'}`}>
                    {isPrimary && <Check size={10} className="text-white" />}
                  </span>
                </div>
              </button>
            );
          })}

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800">
            <p className="flex items-start gap-1.5">
              <AlertCircle size={13} className="mt-0.5 shrink-0" />
              <span>
                <strong>{group.leads.length - 1}</strong> duplicate record{group.leads.length - 1 === 1 ? '' : 's'} will be permanently removed. This cannot be undone.
              </span>
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-brand-lilac/70 bg-brand-mist/40 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => primary && onMerge(primary.id)}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] hover:-translate-y-0.5"
          >
            <Merge size={12} /> Merge & Keep Selected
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

const FilterTab = memo(function FilterTab({ label, icon: Icon, count, active, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`group inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
        active
          ? 'bg-gradient-to-r from-brand-magenta to-brand-purple text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] scale-[1.02]'
          : 'text-brand-ink/60 hover:bg-brand-lilac/50 hover:text-brand-magenta'
      }`}
    >
      <Icon size={13} />
      {label}
      {count != null && (
        <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${active ? 'bg-white/25 text-white' : 'bg-brand-lilac/60 text-brand-ink/60'}`}>
          {count}
        </span>
      )}
    </button>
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

const EmptyState = memo(function EmptyState({ icon: Icon = ShieldCheck, message, hint }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-500">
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