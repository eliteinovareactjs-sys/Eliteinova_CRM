// src/pages/leadmanager/LMConfiguration.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Settings, Globe, Layers, Activity, GitBranch, Star, Tag, SlidersHorizontal, Plus, Pencil,
  Trash2, X, CheckCircle2, AlertCircle, Building2, Search, ArrowUp, ArrowDown, Lock, RotateCcw,
  Type, Hash, Calendar, List, CheckSquare, Eye, EyeOff, Palette, Power,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const COLORS = ['purple', 'emerald', 'amber', 'rose', 'blue', 'slate'];

const TONES = {
  purple:  'bg-violet-100 text-brand-purple ring-violet-200',
  emerald: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  amber:   'bg-amber-100 text-amber-700 ring-amber-200',
  rose:    'bg-rose-100 text-brand-magenta ring-rose-200',
  slate:   'bg-slate-100 text-slate-600 ring-slate-200',
  blue:    'bg-blue-100 text-blue-700 ring-blue-200',
};
const DOTS = {
  purple: 'bg-brand-purple', emerald: 'bg-emerald-500', amber: 'bg-amber-500',
  rose: 'bg-brand-magenta', slate: 'bg-slate-400', blue: 'bg-blue-500',
};

const STAT_THEMES = {
  purple:  { border: 'border-violet-200 hover:border-violet-400', bg: 'bg-violet-50', fg: 'text-brand-purple', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(139,47,214,0.55)]', bar: 'from-brand-purple to-brand-magenta' },
  emerald: { border: 'border-emerald-200 hover:border-emerald-400', bg: 'bg-emerald-50', fg: 'text-emerald-600', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(16,185,129,0.5)]', bar: 'from-emerald-500 to-emerald-400' },
  amber:   { border: 'border-amber-200 hover:border-amber-400', bg: 'bg-amber-50', fg: 'text-amber-600', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(245,158,11,0.5)]', bar: 'from-amber-500 to-orange-400' },
  rose:    { border: 'border-rose-200 hover:border-rose-400', bg: 'bg-rose-50', fg: 'text-brand-magenta', glow: 'hover:shadow-[0_16px_36px_-14px_rgba(227,28,121,0.55)]', bar: 'from-brand-magenta to-brand-purple' },
};

const FIELD_TYPES = [
  { key: 'text',     label: 'Text',      icon: Type },
  { key: 'number',   label: 'Number',    icon: Hash },
  { key: 'date',     label: 'Date',      icon: Calendar },
  { key: 'dropdown', label: 'Dropdown',  icon: List },
  { key: 'checkbox', label: 'Checkbox',  icon: CheckSquare },
];

const mk = (name, extra = {}) => ({ name, color: 'purple', active: true, system: false, description: '', ...extra });

/* One definition per list-style tab. `extras` are the tab-specific inputs shown in the editor. */
const TABS = [
  {
    key: 'sources', label: 'Lead Sources', icon: Globe, noun: 'source', color: false,
    subtitle: 'Where your leads come from',
    usageKey: (l) => l.leadSource,
    extras: [{ key: 'channel', label: 'Channel type', type: 'select', options: ['Online', 'Paid', 'Offline', 'Referral'] }],
    badge: (i) => i.channel,
    defaults: () => [
      mk('Website', { channel: 'Online', system: true }), mk('Google Ads', { channel: 'Paid' }), mk('Meta Ads', { channel: 'Paid' }),
      mk('WhatsApp', { channel: 'Online' }), mk('Phone', { channel: 'Offline' }), mk('Referral', { channel: 'Referral' }),
      mk('Campaign', { channel: 'Paid' }), mk('Walk-in', { channel: 'Offline' }),
    ],
  },
  {
    key: 'categories', label: 'Lead Categories', icon: Layers, noun: 'category', color: false,
    subtitle: 'What each lead is interested in',
    usageKey: (l) => l.category,
    extras: [],
    defaults: () => [
      mk('Residential'), mk('Commercial'), mk('Investment'), mk('Rental'), mk('Other', { system: true }),
    ],
  },
  {
    key: 'status', label: 'Lead Status', icon: Activity, noun: 'status', color: true,
    subtitle: 'The state a lead is currently in',
    usageKey: (l) => l.status,
    extras: [{ key: 'kind', label: 'Counts as', type: 'select', options: ['Open', 'Won', 'Lost'], help: 'Won leads are treated as conversions; Lost leads are closed.' }],
    badge: (i) => i.kind,
    defaults: () => [
      mk('Fresh', { color: 'purple', kind: 'Open', system: true }), mk('Follow Up', { color: 'amber', kind: 'Open' }),
      mk('Qualified', { color: 'blue', kind: 'Open' }), mk('Won', { color: 'emerald', kind: 'Won', system: true }),
      mk('Lost', { color: 'slate', kind: 'Lost', system: true }), mk('Missed', { color: 'rose', kind: 'Open' }),
    ],
  },
  {
    key: 'stages', label: 'Lead Stages', icon: GitBranch, noun: 'stage', color: true,
    subtitle: 'The pipeline a lead moves through, in order',
    ordered: true,
    usageKey: (l) => l.stage,
    extras: [{ key: 'probability', label: 'Win probability (%)', type: 'number', min: 0, max: 100, help: 'Used to estimate pipeline value.' }],
    badge: (i) => `${i.probability ?? 0}%`,
    defaults: () => [
      mk('Lead', { color: 'purple', probability: 5, system: true }), mk('Contact', { color: 'blue', probability: 15 }),
      mk('Interested', { color: 'amber', probability: 35 }), mk('Follow-up', { color: 'amber', probability: 50 }),
      mk('Qualified', { color: 'blue', probability: 70 }), mk('Converted', { color: 'emerald', probability: 100, system: true }),
    ],
  },
  {
    key: 'priority', label: 'Lead Priority', icon: Star, noun: 'priority', color: true,
    subtitle: 'How urgently a lead should be handled',
    ordered: true,
    usageKey: (l) => l.priority,
    extras: [{ key: 'sla', label: 'Respond within (hours)', type: 'number', min: 1, max: 720, help: 'Leads not touched in this time are flagged overdue.' }],
    badge: (i) => `${i.sla ?? 24}h`,
    defaults: () => [
      mk('Low', { color: 'slate', sla: 72 }), mk('Medium', { color: 'blue', sla: 24, system: true }),
      mk('High', { color: 'amber', sla: 8 }), mk('Urgent', { color: 'rose', sla: 2 }),
    ],
  },
  {
    key: 'tags', label: 'Lead Tags', icon: Tag, noun: 'tag', color: true,
    subtitle: 'Flexible labels agents can attach to any lead',
    usageKey: null,
    usageMulti: (l) => (Array.isArray(l.tags) ? l.tags : []),
    extras: [],
    defaults: () => [
      mk('Hot', { color: 'rose' }), mk('VIP', { color: 'purple' }), mk('Callback', { color: 'amber' }),
      mk('Budget issue', { color: 'slate' }), mk('Re-engage', { color: 'blue' }),
    ],
  },
];

const FIELD_TAB = { key: 'fields', label: 'Custom Fields', icon: SlidersHorizontal };
const ALL_TABS = [...TABS, FIELD_TAB];

const DEFAULT_FIELDS = () => [
  { name: 'Budget', type: 'number', required: false, showInList: true, active: true, options: [], help: 'Expected budget in ₹' },
  { name: 'Preferred contact time', type: 'dropdown', required: false, showInList: false, active: true, options: ['Morning', 'Afternoon', 'Evening'], help: '' },
  { name: 'Site visit done', type: 'checkbox', required: false, showInList: false, active: true, options: [], help: '' },
];

const norm = (v) => String(v ?? '').trim().toLowerCase();
const uid = (p) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const seed = () => {
  const data = {};
  TABS.forEach((t) => { data[t.key] = t.defaults().map((i) => ({ ...i, id: uid(t.key) })); });
  data.fields = DEFAULT_FIELDS().map((f) => ({ ...f, id: uid('fld') }));
  return data;
};

/* Ref-counted scroll lock + stacked Escape handling */
let scrollLockCount = 0;
let scrollLockSaved = null;
function useLockBodyScroll() {
  useEffect(() => {
    if (scrollLockCount === 0) {
      scrollLockSaved = { y: window.scrollY, body: document.body.style.overflow, html: document.documentElement.style.overflow };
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

const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LMConfiguration() {
  const { activeWebsiteId, activeWebsite } = useAuth();

  const leads = useMemo(
    () => (LEADS || []).filter((l) => (l.websiteId ?? l.projectId) === activeWebsiteId),
    [activeWebsiteId]
  );

  const [data, setData] = useState(seed);
  const [activeTab, setActiveTab] = useState('sources');
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState(null);   // { tab, item|null }
  const [confirm, setConfirm] = useState(null); // { kind: 'delete'|'reset', tab, item }
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  /* Reset on project change */
  useEffect(() => {
    setData(seed());
    setSearch('');
    setEditor(null);
    setConfirm(null);
  }, [activeWebsiteId]);

  useEffect(() => { setSearch(''); }, [activeTab]);
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const tabDef = TABS.find((t) => t.key === activeTab) || null;
  const currentTab = ALL_TABS.find((t) => t.key === activeTab) || ALL_TABS[0];

  /* ========== DERIVED DATA ========== */
  /* How many leads use each value, so nothing in use is deleted by accident */
  const usage = useMemo(() => {
    const out = {};
    TABS.forEach((t) => {
      const counts = {};
      leads.forEach((l) => {
        const vals = t.usageMulti ? t.usageMulti(l) : [t.usageKey(l)];
        vals.forEach((v) => { if (v) counts[norm(v)] = (counts[norm(v)] || 0) + 1; });
      });
      out[t.key] = counts;
    });
    return out;
  }, [leads]);

  const usageOf = (tabKey, item) => usage[tabKey]?.[norm(item.name)] || 0;

  const stats = {
    sources: data.sources.filter((i) => i.active).length,
    statuses: data.status.filter((i) => i.active).length,
    stages: data.stages.filter((i) => i.active).length,
    tags: data.tags.filter((i) => i.active).length,
    fields: data.fields.filter((i) => i.active).length,
  };

  const tabCounts = Object.fromEntries(ALL_TABS.map((t) => [t.key, data[t.key].length]));

  const listItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const src = data[activeTab] || [];
    return q ? src.filter((i) => `${i.name} ${i.description || ''}`.toLowerCase().includes(q)) : src;
  }, [data, activeTab, search]);

  /* ========== ACTIONS ========== */
  const nameTaken = (tabKey, name, ignoreId) =>
    data[tabKey].some((i) => i.id !== ignoreId && norm(i.name) === norm(name));

  const saveItem = (tabKey, values, existing) => {
    if (existing) {
      setData((p) => ({ ...p, [tabKey]: p[tabKey].map((i) => (i.id === existing.id ? { ...i, ...values } : i)) }));
      showToast(`“${values.name}” updated`);
    } else {
      setData((p) => ({ ...p, [tabKey]: [...p[tabKey], { ...values, id: uid(tabKey), system: false, active: true }] }));
      showToast(`“${values.name}” added`);
    }
    setEditor(null);
  };

  const toggleActive = (tabKey, item) => {
    if (item.system && item.active) return showToast(`“${item.name}” is required and can’t be turned off`, 'error');
    setData((p) => ({ ...p, [tabKey]: p[tabKey].map((i) => (i.id === item.id ? { ...i, active: !i.active } : i)) }));
    showToast(`“${item.name}” ${item.active ? 'turned off' : 'turned on'}`);
  };

  const move = (tabKey, id, dir) => {
    setData((p) => {
      const arr = [...p[tabKey]];
      const i = arr.findIndex((x) => x.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= arr.length) return p;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return { ...p, [tabKey]: arr };
    });
  };

  const askDelete = (tabKey, item) => {
    if (item.system) return showToast(`“${item.name}” is required and can’t be deleted`, 'error');
    const n = tabKey === 'fields' ? 0 : usageOf(tabKey, item);
    if (n > 0) return showToast(`“${item.name}” is used by ${n} lead${n === 1 ? '' : 's'}. Turn it off instead.`, 'error');
    setConfirm({ kind: 'delete', tab: tabKey, item });
  };

  const doConfirm = () => {
    if (!confirm) return;
    if (confirm.kind === 'delete') {
      setData((p) => ({ ...p, [confirm.tab]: p[confirm.tab].filter((i) => i.id !== confirm.item.id) }));
      showToast(`“${confirm.item.name}” deleted`);
    } else {
      setData((p) => {
        const fresh = seed();
        return { ...p, [confirm.tab]: fresh[confirm.tab] };
      });
      showToast(`${currentTab.label} reset to defaults`);
    }
    setConfirm(null);
  };

  const openEditor = (item = null) => setEditor({ tab: activeTab, item });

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Lead Configuration</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Settings size={13} className="text-brand-magenta" />
              Configure sources, statuses, and custom fields
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openEditor(null)}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5"
            >
              <Plus size={13} /> Add {tabDef ? tabDef.noun : 'field'}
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
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Configuration Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">Active options available to your team</h2>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Globe}              label="Sources"       value={stats.sources}  color="purple" />
            <StatCard icon={Activity}           label="Statuses"      value={stats.statuses} color="emerald" />
            <StatCard icon={GitBranch}          label="Stages"        value={stats.stages}   color="amber" />
            <StatCard icon={Tag}                label="Tags"          value={stats.tags}     color="rose" />
            <StatCard icon={SlidersHorizontal}  label="Custom Fields" value={stats.fields}   color="purple" />
          </div>
        </div>

        {/* TABS */}
        <div className="card !p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {ALL_TABS.map((t) => {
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
                    {tabCounts[t.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* PANEL */}
        <Panel
          title={currentTab.label}
          subtitle={tabDef ? tabDef.subtitle : 'Extra information to capture on every lead'}
          icon={currentTab.icon}
          action={
            <button
              type="button"
              onClick={() => setConfirm({ kind: 'reset', tab: activeTab, item: null })}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-ink/60 hover:bg-brand-lilac/50 hover:text-brand-magenta"
            >
              <RotateCcw size={12} /> Reset to defaults
            </button>
          }
        >
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${currentTab.label.toLowerCase()}`}
                className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
              />
            </div>
            {tabDef?.ordered && (
              <span className="text-[11px] text-brand-ink/50">Order here is the order leads move through{search ? ' (clear search to reorder)' : ''}.</span>
            )}
          </div>

          {listItems.length === 0 ? (
            <EmptyState
              icon={currentTab.icon}
              message={search ? 'Nothing matches your search' : `No ${currentTab.label.toLowerCase()} yet`}
              hint={search ? undefined : 'Use the Add button to create the first one.'}
            />
          ) : (
            <div className="space-y-2">
              {listItems.map((item) => {
                const full = data[activeTab];
                const idx = full.findIndex((x) => x.id === item.id);
                const common = { onEdit: () => openEditor(item), onToggle: () => toggleActive(activeTab, item), onDelete: () => askDelete(activeTab, item) };
                return activeTab === 'fields' ? (
                  <FieldRow key={item.id} item={item} {...common} />
                ) : (
                  <ConfigRow
                    key={item.id}
                    def={tabDef}
                    item={item}
                    used={usageOf(activeTab, item)}
                    canUp={!search && idx > 0}
                    canDown={!search && idx < full.length - 1}
                    onUp={() => move(activeTab, item.id, -1)}
                    onDown={() => move(activeTab, item.id, 1)}
                    {...common}
                  />
                );
              })}
            </div>
          )}

          <p className="mt-4 text-[11px] text-brand-ink/50">
            Items marked <Lock size={10} className="mx-0.5 inline" /> are required by the system and can’t be deleted or turned off.
            Anything used by existing leads can be turned off but not deleted, so no lead loses its value.
          </p>
        </Panel>

        {/* MODALS */}
        {editor && editor.tab !== 'fields' && (
          <ItemModal
            def={TABS.find((t) => t.key === editor.tab)}
            item={editor.item}
            isTaken={(name) => nameTaken(editor.tab, name, editor.item?.id)}
            onClose={() => setEditor(null)}
            onSave={(values) => saveItem(editor.tab, values, editor.item)}
          />
        )}
        {editor && editor.tab === 'fields' && (
          <FieldModal
            item={editor.item}
            isTaken={(name) => nameTaken('fields', name, editor.item?.id)}
            onClose={() => setEditor(null)}
            onSave={(values) => saveItem('fields', values, editor.item)}
          />
        )}

        {confirm && (
          <ConfirmDialog
            title={confirm.kind === 'delete' ? `Delete “${confirm.item.name}”?` : `Reset ${currentTab.label}?`}
            message={confirm.kind === 'delete'
              ? 'This can’t be undone. Leads are not affected because nothing is using it.'
              : 'Your changes to this list will be replaced with the standard defaults.'}
            confirmLabel={confirm.kind === 'delete' ? 'Delete' : 'Reset'}
            danger={confirm.kind === 'delete'}
            onCancel={() => setConfirm(null)}
            onConfirm={doConfirm}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   ROWS
   ═══════════════════════════════════════════════════════════════ */
function RowActions({ item, canUp, canDown, onUp, onDown, onEdit, onToggle, onDelete, ordered }) {
  const btn = 'flex h-8 w-8 items-center justify-center rounded-lg border border-brand-lilac bg-white text-brand-ink/60 transition-all hover:border-brand-magenta/40 hover:text-brand-magenta disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-brand-lilac disabled:hover:text-brand-ink/60';
  return (
    <div className="flex shrink-0 items-center gap-1">
      {ordered && (
        <>
          <button type="button" onClick={onUp} disabled={!canUp} aria-label="Move up" className={btn}><ArrowUp size={13} /></button>
          <button type="button" onClick={onDown} disabled={!canDown} aria-label="Move down" className={btn}><ArrowDown size={13} /></button>
        </>
      )}
      <button type="button" onClick={onEdit} aria-label={`Edit ${item.name}`} className={btn}><Pencil size={13} /></button>
      <button type="button" onClick={onDelete} aria-label={`Delete ${item.name}`} className={`${btn} hover:!border-rose-300 hover:!text-rose-500`}><Trash2 size={13} /></button>
      <Toggle checked={item.active} onChange={onToggle} label={`${item.active ? 'Turn off' : 'Turn on'} ${item.name}`} small />
    </div>
  );
}

function ConfigRow({ def, item, used, canUp, canDown, onUp, onDown, onEdit, onToggle, onDelete }) {
  const badge = def.badge ? def.badge(item) : null;
  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-xl border-2 bg-white px-4 py-3 transition-all hover:shadow-md sm:flex-nowrap ${item.active ? 'border-brand-lilac/70 hover:border-brand-magenta/30' : 'border-brand-lilac/50 opacity-65'}`}>
      {def.color ? (
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${TONES[item.color] || TONES.purple}`}>
          <span className={`h-3 w-3 rounded-full ${DOTS[item.color] || DOTS.purple}`} />
        </span>
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-sm">
          <def.icon size={16} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {def.color ? (
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ${TONES[item.color] || TONES.purple}`}>{item.name}</span>
          ) : (
            <p className="truncate text-sm font-semibold text-brand-ink">{item.name}</p>
          )}
          {item.system && <Lock size={11} className="text-brand-ink/40" aria-label="Required by the system" />}
          {badge && <span className="rounded-full bg-brand-lilac/60 px-2 py-0.5 font-mono text-[10px] font-bold text-brand-purple">{badge}</span>}
          {!item.active && <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES.slate}`}>Off</span>}
        </div>
        <p className="truncate text-xs text-brand-ink/55">
          {item.description || 'No description'} · <span className="font-semibold text-brand-ink/70">{used}</span> lead{used === 1 ? '' : 's'} using this
        </p>
      </div>
      <RowActions item={item} ordered={!!def.ordered} canUp={canUp} canDown={canDown} onUp={onUp} onDown={onDown} onEdit={onEdit} onToggle={onToggle} onDelete={onDelete} />
    </div>
  );
}

function FieldRow({ item, onEdit, onToggle, onDelete }) {
  const type = FIELD_TYPES.find((t) => t.key === item.type) || FIELD_TYPES[0];
  const Icon = type.icon;
  return (
    <div className={`flex flex-wrap items-center gap-3 rounded-xl border-2 bg-white px-4 py-3 transition-all hover:shadow-md sm:flex-nowrap ${item.active ? 'border-brand-lilac/70 hover:border-brand-magenta/30' : 'border-brand-lilac/50 opacity-65'}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-sm"><Icon size={16} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate text-sm font-semibold text-brand-ink">{item.name}</p>
          <span className="rounded-full bg-brand-lilac/60 px-2 py-0.5 font-mono text-[10px] font-bold text-brand-purple">{type.label}</span>
          {item.required && <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES.rose}`}>Required</span>}
          {item.showInList && <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES.blue}`}><Eye size={9} /> In lead list</span>}
          {!item.active && <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES.slate}`}>Off</span>}
        </div>
        <p className="truncate text-xs text-brand-ink/55">
          {item.type === 'dropdown' && item.options.length > 0 ? `Options: ${item.options.join(', ')}` : item.help || 'No help text'}
        </p>
      </div>
      <RowActions item={item} ordered={false} onEdit={onEdit} onToggle={onToggle} onDelete={onDelete} />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MODALS
   ═══════════════════════════════════════════════════════════════ */
function ModalShell({ title, subtitle, icon: Icon, onClose, onSubmit, submitLabel, children }) {
  useLockBodyScroll();
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={onSubmit}
        className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />
        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <Icon size={14} />
            </span>
            <div>
              <h2 className="font-display text-[15px] font-bold leading-tight text-brand-ink">{title}</h2>
              {subtitle && <p className="text-[11px] text-brand-ink/50">{subtitle}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta"><X size={16} /></button>
        </div>
        <div className="max-h-[70vh] space-y-4 overflow-y-auto overscroll-contain p-6">{children}</div>
        <div className="flex justify-end gap-2 border-t border-brand-lilac/70 bg-brand-mist/40 px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">Cancel</button>
          <button type="submit" className="rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5">{submitLabel}</button>
        </div>
      </form>
    </div>
  );
}

function ItemModal({ def, item, isTaken, onClose, onSave }) {
  const editing = !!item;
  const [name, setName] = useState(item?.name || '');
  const [description, setDescription] = useState(item?.description || '');
  const [color, setColor] = useState(item?.color || 'purple');
  const [extra, setExtra] = useState(() => {
    const v = {};
    def.extras.forEach((e) => { v[e.key] = item?.[e.key] ?? (e.type === 'number' ? (e.key === 'sla' ? 24 : 0) : e.options?.[0] ?? ''); });
    return v;
  });
  const [error, setError] = useState('');

  const nameLocked = editing && item.system;

  const submit = (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setError(`Enter a name for the ${def.noun}`);
    if (n.length > 40) return setError('Keep the name under 40 characters');
    if (isTaken(n)) return setError(`A ${def.noun} called “${n}” already exists`);
    const values = { name: n, description: description.trim(), ...(def.color ? { color } : {}) };
    for (const f of def.extras) {
      if (f.type === 'number') {
        const num = Number(extra[f.key]);
        if (Number.isNaN(num) || num < f.min || num > f.max) return setError(`${f.label} must be between ${f.min} and ${f.max}`);
        values[f.key] = num;
      } else values[f.key] = extra[f.key];
    }
    onSave(values);
  };

  return (
    <ModalShell
      title={`${editing ? 'Edit' : 'Add'} ${def.noun}`}
      subtitle={def.label}
      icon={editing ? Pencil : Plus}
      onClose={onClose}
      onSubmit={submit}
      submitLabel={editing ? 'Save changes' : `Add ${def.noun}`}
    >
      <label className="block">
        <span className={labelCls}>Name</span>
        <input
          value={name}
          onChange={(e) => { setName(e.target.value); setError(''); }}
          disabled={nameLocked}
          autoFocus
          placeholder={`e.g. ${def.defaults()[0].name}`}
          className={`${inputCls} ${nameLocked ? 'cursor-not-allowed bg-brand-mist/50 text-brand-ink/50' : ''}`}
        />
        {nameLocked && <span className="mt-1 block text-[11px] text-brand-ink/50">Required items keep their name so the system can find them.</span>}
      </label>

      <label className="block">
        <span className={labelCls}>Description (optional)</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short note for your team" className={inputCls} />
      </label>

      {def.color && (
        <div>
          <span className={`${labelCls} flex items-center gap-1.5`}><Palette size={11} /> Colour</span>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={color === c}
                aria-label={c}
                onClick={() => setColor(c)}
                className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 transition-all ${TONES[c]} ${color === c ? 'scale-110 ring-2 shadow-sm' : 'opacity-70 hover:opacity-100'}`}
              >
                <span className={`h-3 w-3 rounded-full ${DOTS[c]}`} />
              </button>
            ))}
          </div>
        </div>
      )}

      {def.extras.map((f) => (
        <label key={f.key} className="block">
          <span className={labelCls}>{f.label}</span>
          {f.type === 'select' ? (
            <select value={extra[f.key]} onChange={(e) => setExtra((p) => ({ ...p, [f.key]: e.target.value }))} className={inputCls}>
              {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
            </select>
          ) : (
            <input
              type="number"
              min={f.min}
              max={f.max}
              value={extra[f.key]}
              onChange={(e) => { setExtra((p) => ({ ...p, [f.key]: e.target.value })); setError(''); }}
              className={`${inputCls} max-w-[140px]`}
            />
          )}
          {f.help && <span className="mt-1 block text-[11px] text-brand-ink/50">{f.help}</span>}
        </label>
      ))}

      {error && <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600"><AlertCircle size={13} /> {error}</p>}
    </ModalShell>
  );
}

function FieldModal({ item, isTaken, onClose, onSave }) {
  const editing = !!item;
  const [name, setName] = useState(item?.name || '');
  const [type, setType] = useState(item?.type || 'text');
  const [required, setRequired] = useState(!!item?.required);
  const [showInList, setShowInList] = useState(!!item?.showInList);
  const [optionsText, setOptionsText] = useState((item?.options || []).join(', '));
  const [help, setHelp] = useState(item?.help || '');
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setError('Enter a name for the field');
    if (n.length > 40) return setError('Keep the name under 40 characters');
    if (isTaken(n)) return setError(`A field called “${n}” already exists`);
    let options = [];
    if (type === 'dropdown') {
      options = Array.from(new Set(optionsText.split(',').map((o) => o.trim()).filter(Boolean)));
      if (options.length < 2) return setError('A dropdown needs at least two options, separated by commas');
    }
    onSave({ name: n, type, required: type === 'checkbox' ? false : required, showInList, options, help: help.trim() });
  };

  return (
    <ModalShell
      title={`${editing ? 'Edit' : 'Add'} custom field`}
      subtitle="Extra information to capture on every lead"
      icon={editing ? Pencil : Plus}
      onClose={onClose}
      onSubmit={submit}
      submitLabel={editing ? 'Save changes' : 'Add field'}
    >
      <label className="block">
        <span className={labelCls}>Field name</span>
        <input value={name} onChange={(e) => { setName(e.target.value); setError(''); }} autoFocus placeholder="e.g. Budget" className={inputCls} />
      </label>

      <div>
        <span className={labelCls}>Field type</span>
        <div className="flex flex-wrap gap-2">
          {FIELD_TYPES.map((t) => {
            const Icon = t.icon;
            const on = type === t.key;
            return (
              <button
                key={t.key}
                type="button"
                aria-pressed={on}
                onClick={() => { setType(t.key); setError(''); }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${on ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/60 hover:bg-brand-lilac/30'}`}
              >
                <Icon size={12} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {type === 'dropdown' && (
        <label className="block">
          <span className={labelCls}>Options (comma separated)</span>
          <textarea value={optionsText} onChange={(e) => { setOptionsText(e.target.value); setError(''); }} rows={2} placeholder="Morning, Afternoon, Evening" className={`${inputCls} resize-none`} />
        </label>
      )}

      <label className="block">
        <span className={labelCls}>Help text (optional)</span>
        <input value={help} onChange={(e) => setHelp(e.target.value)} placeholder="Shown under the field for agents" className={inputCls} />
      </label>

      <div className="space-y-2">
        {type !== 'checkbox' && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-lilac/70 bg-white px-3 py-2.5">
            <span className="text-xs font-semibold text-brand-ink">Required when saving a lead</span>
            <Toggle checked={required} onChange={() => setRequired((v) => !v)} label="Required" small />
          </div>
        )}
        <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-lilac/70 bg-white px-3 py-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink">
            {showInList ? <Eye size={12} /> : <EyeOff size={12} />} Show as a column in the lead list
          </span>
          <Toggle checked={showInList} onChange={() => setShowInList((v) => !v)} label="Show in lead list" small />
        </div>
      </div>

      {error && <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600"><AlertCircle size={13} /> {error}</p>}
    </ModalShell>
  );
}

function ConfirmDialog({ title, message, confirmLabel, danger, onCancel, onConfirm }) {
  useLockBodyScroll();
  useEscape(onCancel);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-panel">
        <div className="mb-4 flex items-center gap-3">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${danger ? 'bg-rose-100 text-rose-500' : 'bg-violet-100 text-brand-purple'}`}>
            {danger ? <Trash2 size={18} /> : <RotateCcw size={18} />}
          </div>
          <h3 className="font-display text-base font-semibold text-brand-ink">{title}</h3>
        </div>
        <p className="mb-5 text-sm text-brand-ink/60">{message}</p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-brand-lilac py-2.5 text-sm font-semibold text-brand-ink hover:bg-brand-lilac/40">Cancel</button>
          <button type="button" onClick={onConfirm} className={`flex-1 rounded-xl py-2.5 text-sm font-semibold text-white ${danger ? 'bg-rose-500 hover:bg-rose-600' : 'bg-gradient-to-r from-brand-magenta to-brand-purple hover:brightness-110'}`}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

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
      <span className={`inline-block transform rounded-full bg-white shadow transition-transform duration-200 ${small ? 'h-4 w-4' : 'h-5 w-5'} ${checked ? (small ? 'translate-x-[18px]' : 'translate-x-[22px]') : 'translate-x-0.5'}`} />
    </button>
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

const EmptyState = memo(function EmptyState({ icon: Icon = Settings, message, hint }) {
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