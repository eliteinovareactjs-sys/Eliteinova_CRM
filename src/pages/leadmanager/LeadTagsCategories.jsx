// src/pages/leadmanager/LeadTagsCategories.jsx
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Tags, Plus, Search, X, Pencil, Trash2, Check, AlertCircle,
  CheckCircle2, Layers, Tag, Hash, Palette, Settings2,
  Copy, Sparkles, TrendingUp, Users,
  Building2, Star, Flame, Crown, Zap, Clock, Phone, Gift,
  BarChart3,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const TAG_COLORS = [
  { key: 'rose',    label: 'Rose',    bg: 'bg-rose-100',    text: 'text-rose-700',    border: 'border-rose-300',    dot: 'bg-rose-500',    from: 'from-rose-500',    ring: 'ring-rose-200' },
  { key: 'amber',   label: 'Amber',   bg: 'bg-amber-100',   text: 'text-amber-700',   border: 'border-amber-300',   dot: 'bg-amber-500',   from: 'from-amber-500',   ring: 'ring-amber-200' },
  { key: 'emerald', label: 'Emerald', bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300', dot: 'bg-emerald-500', from: 'from-emerald-500', ring: 'ring-emerald-200' },
  { key: 'violet',  label: 'Violet',  bg: 'bg-violet-100',  text: 'text-brand-purple', border: 'border-violet-300', dot: 'bg-violet-500',  from: 'from-violet-500',  ring: 'ring-violet-200' },
  { key: 'sky',     label: 'Sky',     bg: 'bg-sky-100',     text: 'text-sky-700',     border: 'border-sky-300',     dot: 'bg-sky-500',     from: 'from-sky-500',     ring: 'ring-sky-200' },
  { key: 'pink',    label: 'Pink',    bg: 'bg-pink-100',    text: 'text-brand-magenta', border: 'border-pink-300', dot: 'bg-pink-500',   from: 'from-pink-500',    ring: 'ring-pink-200' },
  { key: 'slate',   label: 'Slate',   bg: 'bg-slate-100',   text: 'text-slate-700',   border: 'border-slate-300',   dot: 'bg-slate-500',   from: 'from-slate-500',   ring: 'ring-slate-200' },
  { key: 'orange',  label: 'Orange',  bg: 'bg-orange-100',  text: 'text-orange-700',  border: 'border-orange-300',  dot: 'bg-orange-500',  from: 'from-orange-500',  ring: 'ring-orange-200' },
];

const colorMeta = (key) => TAG_COLORS.find((c) => c.key === key) || TAG_COLORS[0];

/* Category types — a tag can belong to one of these groups */
const CATEGORY_TYPES = [
  { key: 'intent',    label: 'Intent',      icon: Flame,     desc: 'Buying intent & urgency signals' },
  { key: 'value',     label: 'Value',       icon: Crown,     desc: 'Customer value & lifetime worth' },
  { key: 'source',    label: 'Source',      icon: Layers,    desc: 'Where the lead originated' },
  { key: 'status',    label: 'Status',      icon: Clock,     desc: 'Lifecycle or follow-up state' },
  { key: 'custom',    label: 'Custom',      icon: Settings2, desc: 'Project-specific custom labels' },
];

const categoryMeta = (key) =>
  CATEGORY_TYPES.find((c) => c.key === key) || CATEGORY_TYPES[4];

/* Default seed tags (configurable per project) */
const SEED_TAGS = [
  { id: 'tag_1',  name: 'Hot Lead',          category: 'intent', color: 'rose',    description: 'High intent — ready to buy soon',        icon: Flame,          count: 24 },
  { id: 'tag_2',  name: 'Premium Customer',  category: 'value',  color: 'amber',   description: 'High-value, premium segment customer',    icon: Crown,          count: 8  },
  { id: 'tag_3',  name: 'High Value',        category: 'value',  color: 'violet',  description: 'Deal size above threshold',              icon: TrendingUp,     count: 15 },
  { id: 'tag_4',  name: 'Urgent',            category: 'intent', color: 'orange',  description: 'Needs immediate follow-up',              icon: Zap,            count: 11 },
  { id: 'tag_5',  name: 'Callback',          category: 'status', color: 'sky',     description: 'Requested a callback',                   icon: Phone,          count: 19 },
  { id: 'tag_6',  name: 'Interested',        category: 'intent', color: 'emerald', description: 'Shown explicit interest',                icon: Star,           count: 32 },
  { id: 'tag_7',  name: 'Existing Customer', category: 'status', color: 'pink',    description: 'Already a paying customer',              icon: Users,          count: 6  },
  { id: 'tag_8',  name: 'Referral',          category: 'source', color: 'emerald', description: 'Referred by an existing contact',        icon: Gift,           count: 13 },
  { id: 'tag_9',  name: 'Campaign Lead',     category: 'source', color: 'slate',   description: 'Captured via a marketing campaign',      icon: Sparkles,       count: 41 },
];

const norm = (v) => String(v ?? '').toLowerCase().trim();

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

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function LeadTagsCategories() {
  const { activeWebsite, activeWebsiteId } = useAuth();

  const [tags, setTags] = useState(SEED_TAGS);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [colorFilter, setColorFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');

  const [showEditor, setShowEditor] = useState(null); // null | 'new' | tag object
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  /* Reset on project change */
  useEffect(() => {
    setTags(SEED_TAGS);
    setSearch('');
    setCategoryFilter('all');
    setColorFilter('all');
    setShowEditor(null);
    setConfirmDelete(null);
  }, [activeWebsiteId]);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2400);
  }, []);

  /* Counts */
  const stats = useMemo(() => {
    const byCategory = {};
    CATEGORY_TYPES.forEach((c) => { byCategory[c.key] = tags.filter((t) => t.category === c.key).length; });
    const totalLeads = tags.reduce((sum, t) => sum + (t.count || 0), 0);
    return { total: tags.length, byCategory, totalLeads };
  }, [tags]);

  /* Filtering & sorting */
  const filtered = useMemo(() => {
    const q = norm(search);
    const rows = tags.filter((t) => {
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (colorFilter !== 'all' && t.color !== colorFilter) return false;
      if (!q) return true;
      return norm(t.name).includes(q) || norm(t.description).includes(q);
    });
    const sorted = [...rows];
    if (sortBy === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'count') sorted.sort((a, b) => (b.count || 0) - (a.count || 0));
    else if (sortBy === 'category') sorted.sort((a, b) => a.category.localeCompare(b.category));
    return sorted;
  }, [tags, search, categoryFilter, colorFilter, sortBy]);

  /* Grouped by category for the grouped view */
  const grouped = useMemo(() => {
    const map = {};
    CATEGORY_TYPES.forEach((c) => { map[c.key] = filtered.filter((t) => t.category === c.key); });
    return map;
  }, [filtered]);

  /* ACTIONS */
  const saveTag = (data) => {
    if (showEditor === 'new') {
      const newTag = { ...data, id: `tag_${Date.now()}`, count: 0 };
      setTags((prev) => [...prev, newTag]);
      showToast(`Tag "${newTag.name}" created`);
    } else {
      setTags((prev) => prev.map((t) => (t.id === showEditor.id ? { ...t, ...data } : t)));
      showToast(`Tag "${data.name}" updated`);
    }
    setShowEditor(null);
  };

  const deleteTag = (id) => {
    const tag = tags.find((t) => t.id === id);
    setTags((prev) => prev.filter((t) => t.id !== id));
    setConfirmDelete(null);
    showToast(`Tag "${tag?.name}" deleted`, 'error');
  };

  const duplicateTag = (tag) => {
    const taken = new Set(tags.map((t) => norm(t.name)));
    const base = tag.name.slice(0, 30);
    let name = `${base} (copy)`;
    let n = 2;
    while (taken.has(norm(name))) { name = `${base} (copy ${n})`; n += 1; }
    const copy = { ...tag, id: `tag_${Date.now()}`, name, count: 0 };
    setTags((prev) => [...prev, copy]);
    showToast(`Tag "${tag.name}" duplicated as "${name}"`);
  };

  const clearFilters = () => { setSearch(''); setCategoryFilter('all'); setColorFilter('all'); };
  const filtersActive = search || categoryFilter !== 'all' || colorFilter !== 'all';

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
              Lead Tags & Categories
            </h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Tags size={13} className="text-brand-magenta" />
              Organize leads using tags, categories and custom labels
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeWebsite?.name && (
              <div className="flex items-center gap-2 rounded-full border border-brand-magenta/25 bg-gradient-to-r from-brand-magenta/[0.12] to-brand-purple/[0.10] px-4 py-2 text-xs font-semibold text-brand-purple shadow-sm">
                <Building2 size={14} /> {activeWebsite.name}
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowEditor('new')}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5 hover:brightness-110"
            >
              <Plus size={14} /> New Tag
            </button>
          </div>
        </div>

        {/* SNAPSHOT */}
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="h-5 w-1 rounded-full bg-gradient-to-b from-brand-magenta to-brand-purple" />
            <div>
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Tag Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {stats.total} tags across {stats.totalLeads.toLocaleString('en-IN')} tagged leads
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Tags}      label="Total Tags"      value={stats.total}                    color="purple" />
            <StatCard icon={Flame}     label="Intent Tags"     value={stats.byCategory.intent}        color="rose" />
            <StatCard icon={Crown}     label="Value Tags"      value={stats.byCategory.value}         color="amber" />
            <StatCard icon={Layers}    label="Source Tags"     value={stats.byCategory.source}        color="emerald" />
            <StatCard icon={Users}     label="Tagged Leads"    value={stats.totalLeads}               color="purple" />
          </div>
        </div>

        {/* FILTER TABS */}
        <div className="card !p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <FilterTab
              label="All Tags"
              icon={Tag}
              count={tags.length}
              active={categoryFilter === 'all'}
              onClick={() => setCategoryFilter('all')}
            />
            {CATEGORY_TYPES.map((c) => (
              <FilterTab
                key={c.key}
                label={c.label}
                icon={c.icon}
                count={stats.byCategory[c.key]}
                active={categoryFilter === c.key}
                onClick={() => setCategoryFilter(c.key)}
              />
            ))}
          </div>
        </div>

        {/* TOOLBAR + GROUPED TAGS */}
        <Panel title="Manage Tags" subtitle={`${filtered.length} tag${filtered.length === 1 ? '' : 's'} shown`} icon={Settings2}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tags by name or description"
                className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
              />
            </div>

            <SelectBox icon={Palette} value={colorFilter} onChange={setColorFilter} label="Color">
              <option value="all">All colors</option>
              {TAG_COLORS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
            </SelectBox>

            <SelectBox icon={BarChart3} value={sortBy} onChange={setSortBy} label="Sort">
              <option value="name">Name A–Z</option>
              <option value="count">Most used</option>
              <option value="category">Category</option>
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

          {filtered.length === 0 ? (
            <EmptyState
              message={filtersActive ? 'No tags match your filters' : 'No tags yet'}
              hint={filtersActive ? 'Try a different search or clear the filters.' : 'Create a tag to start organizing your leads.'}
              onCreate={filtersActive ? undefined : () => setShowEditor('new')}
            />
          ) : (
            <div className="space-y-6">
              {CATEGORY_TYPES.map((cat) => {
                const rows = grouped[cat.key] || [];
                if (rows.length === 0) return null;
                const CatIcon = cat.icon;
                return (
                  <div key={cat.key}>
                    <div className="mb-3 flex items-center gap-2 border-b border-brand-lilac/60 pb-1.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-brand-magenta/10 to-brand-purple/10 text-brand-magenta">
                        <CatIcon size={12} />
                      </span>
                      <h4 className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand-ink/60">
                        {cat.label}
                      </h4>
                      <span className="rounded-full bg-brand-lilac/60 px-1.5 py-0.5 font-mono text-[9px] font-bold text-brand-ink/60">
                        {rows.length}
                      </span>
                      <p className="ml-1 text-[11px] text-brand-ink/40">{cat.desc}</p>
                    </div>

                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                      {rows.map((tag) => (
                        <TagCard
                          key={tag.id}
                          tag={tag}
                          onEdit={() => setShowEditor(tag)}
                          onDuplicate={() => duplicateTag(tag)}
                          onDelete={() => setConfirmDelete(tag)}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        {/* MODALS */}
        {showEditor && (
          <TagEditorModal
            tag={showEditor === 'new' ? null : showEditor}
            existingTags={tags}
            onClose={() => setShowEditor(null)}
            onSave={saveTag}
          />
        )}

        {confirmDelete && (
          <ConfirmDialog
            title={`Delete tag "${confirmDelete.name}"?`}
            message={`This will remove the tag from ${confirmDelete.count || 0} lead(s). This action cannot be undone.`}
            confirmLabel="Delete Tag"
            onCancel={() => setConfirmDelete(null)}
            onConfirm={() => deleteTag(confirmDelete.id)}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TAG CARD
   ═══════════════════════════════════════════════════════════════ */
function TagCard({ tag, onEdit, onDuplicate, onDelete }) {
  const c = colorMeta(tag.color);
  const cat = categoryMeta(tag.category);
  const CatIcon = cat.icon;
  const Icon = tag.icon || Tag;

  return (
    <div className="group relative flex flex-col rounded-2xl border-2 border-brand-lilac/80 bg-white p-4 shadow-sm transition-all duration-500 hover:-translate-y-1 hover:border-brand-magenta/40 hover:shadow-[0_20px_45px_-15px_rgba(227,28,121,0.2)]">
      <span className={`pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 rounded-t-2xl bg-gradient-to-r ${c.from} to-brand-purple/60 transition-transform duration-500 group-hover:scale-x-100`} />

      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 ${c.border} ${c.bg} ${c.text} shadow-sm transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3`}>
          <Icon size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="truncate font-display text-sm font-semibold text-brand-ink">{tag.name}</h3>
            <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${c.dot}`} title={c.label} />
          </div>
          <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-brand-ink/40">
            <CatIcon size={9} /> {cat.label}
          </p>
        </div>
      </div>

      <p className="mt-2.5 line-clamp-2 min-h-[32px] text-[11px] leading-snug text-brand-ink/55">
        {tag.description || 'No description'}
      </p>

      <div className="mt-3 flex items-center justify-between border-t border-brand-lilac/50 pt-2.5">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${c.bg} ${c.text} ${c.ring}`}>
          <Users size={9} /> {tag.count || 0} leads
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onEdit}
            className="rounded-lg p-1.5 text-brand-ink/50 transition-colors hover:bg-brand-magenta/10 hover:text-brand-magenta"
            title="Edit tag"
          >
            <Pencil size={12} />
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            className="rounded-lg p-1.5 text-brand-ink/50 transition-colors hover:bg-sky-50 hover:text-sky-600"
            title="Duplicate tag"
          >
            <Copy size={12} />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="rounded-lg p-1.5 text-brand-ink/50 transition-colors hover:bg-rose-50 hover:text-rose-500"
            title="Delete tag"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   TAG EDITOR MODAL
   ═══════════════════════════════════════════════════════════════ */
const TAG_ICON_OPTIONS = [
  { key: 'Flame', icon: Flame }, { key: 'Crown', icon: Crown }, { key: 'TrendingUp', icon: TrendingUp },
  { key: 'Zap', icon: Zap }, { key: 'Star', icon: Star }, { key: 'Phone', icon: Phone },
  { key: 'Users', icon: Users }, { key: 'Gift', icon: Gift }, { key: 'Sparkles', icon: Sparkles },
  { key: 'Tag', icon: Tag }, { key: 'Hash', icon: Hash }, { key: 'Clock', icon: Clock },
];

function TagEditorModal({ tag, existingTags, onClose, onSave }) {
  useLockBodyScroll();

  const isEdit = !!tag;
  const [form, setForm] = useState({
    name: tag?.name || '',
    description: tag?.description || '',
    category: tag?.category || 'custom',
    color: tag?.color || 'violet',
    icon: tag?.icon || Tag,
  });
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const validate = () => {
    if (!form.name.trim()) return 'Tag name is required';
    if (form.name.trim().length > 40) return 'Tag name must be 40 characters or less';
    const clash = existingTags.some(
      (t) => norm(t.name) === norm(form.name) && (!isEdit || t.id !== tag.id)
    );
    if (clash) return 'A tag with this name already exists';
    return null;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const err = validate();
    if (err) return setError(err);
    onSave({
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      color: form.color,
      icon: form.icon,
      count: tag?.count || 0,
    });
  };

  const inputCls = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';
  const labelCls = 'mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50';

  /* Preview derived values — extracted to capitalized variables for valid JSX */
  const previewColor = colorMeta(form.color);
  const PreviewIcon = form.icon;
  const previewCat = categoryMeta(form.category);
  const PreviewCatIcon = previewCat.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={isEdit ? 'Edit tag' : 'Create tag'}>
      <div className="absolute inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-brand-lilac bg-gradient-to-br from-white via-white to-brand-mist/40 shadow-[0_24px_60px_-20px_rgba(139,47,214,0.45)]"
      >
        <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-magenta to-brand-purple" />

        <div className="flex items-center justify-between border-b border-brand-lilac/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]">
              <Tags size={15} />
            </span>
            <h2 className="font-display text-[15px] font-bold text-brand-ink">
              {isEdit ? 'Edit Tag' : 'Create Tag'}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-brand-ink/50 hover:bg-brand-lilac/50 hover:text-brand-magenta">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto overscroll-contain p-6">
          {/* Live preview */}
          <div className="rounded-xl border border-brand-lilac/60 bg-brand-mist/40 p-4">
            <p className="mb-2 font-mono text-[9px] uppercase tracking-wider text-brand-ink/40">Preview</p>
            <div className="flex items-center gap-3">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl border-2 ${previewColor.border} ${previewColor.bg} ${previewColor.text}`}>
                <PreviewIcon size={16} />
              </span>
              <div>
                <p className="font-display text-sm font-semibold text-brand-ink">{form.name || 'Tag name'}</p>
                <span className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${previewColor.bg} ${previewColor.text} ${previewColor.ring}`}>
                  <PreviewCatIcon size={9} /> {previewCat.label}
                </span>
              </div>
            </div>
          </div>

          <label className="block">
            <span className={labelCls}>Tag Name *</span>
            <input
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="e.g. Hot Lead"
              className={inputCls}
              autoFocus
              maxLength={40}
            />
          </label>

          <label className="block">
            <span className={labelCls}>Description</span>
            <textarea
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Short description of when to use this tag…"
              rows={2}
              className={`${inputCls} resize-none`}
            />
          </label>

          <div>
            <span className={labelCls}>Category</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CATEGORY_TYPES.map((c) => {
                const CatIcon = c.icon;
                const active = form.category === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => set('category', c.key)}
                    className={`flex items-center gap-1.5 rounded-xl border-2 px-2.5 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta'
                        : 'border-brand-lilac bg-white text-brand-ink/60 hover:border-brand-magenta/40'
                    }`}
                  >
                    <CatIcon size={12} /> {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className={labelCls}>Color</span>
            <div className="flex flex-wrap gap-2">
              {TAG_COLORS.map((c) => {
                const active = form.color === c.key;
                return (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => set('color', c.key)}
                    title={c.label}
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-all ${
                      active ? 'border-brand-ink scale-110 shadow-md' : 'border-transparent hover:scale-105'
                    } ${c.bg}`}
                  >
                    {active && <Check size={13} className={c.text} />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className={labelCls}>Icon</span>
            <div className="flex flex-wrap gap-1.5">
              {TAG_ICON_OPTIONS.map((opt) => {
                const OptIcon = opt.icon;
                const active = form.icon === opt.icon;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => set('icon', opt.icon)}
                    title={opt.key}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-all ${
                      active
                        ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta'
                        : 'border-brand-lilac bg-white text-brand-ink/50 hover:border-brand-magenta/40 hover:text-brand-magenta'
                    }`}
                  >
                    <OptIcon size={13} />
                  </button>
                );
              })}
            </div>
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
          <button type="submit" className="rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] hover:-translate-y-0.5">
            {isEdit ? 'Save Changes' : 'Create Tag'}
          </button>
        </div>
      </form>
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
      <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${active ? 'bg-white/25 text-white' : 'bg-brand-lilac/60 text-brand-ink/60'}`}>
        {count ?? 0}
      </span>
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

const EmptyState = memo(function EmptyState({ message, hint, onCreate }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-lilac text-brand-magenta">
        <Tags size={22} />
      </span>
      <p className="font-display text-base font-semibold text-brand-ink">{message}</p>
      {hint && <p className="max-w-sm text-sm text-brand-ink/50">{hint}</p>}
      {onCreate && (
        <button
          type="button"
          onClick={onCreate}
          className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] hover:-translate-y-0.5"
        >
          <Plus size={13} /> Create Tag
        </button>
      )}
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