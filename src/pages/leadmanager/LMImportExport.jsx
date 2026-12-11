// src/pages/leadmanager/LMImportExport.jsx
//
// NOTE: Excel (.xlsx / .xls) import and export use the "xlsx" package.
//       Install it once with:  npm install xlsx
//       CSV import / export works without it.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Import, Upload, Download, FileSpreadsheet, FileText, History, Copy, CheckCircle2,
  AlertCircle, X, Building2, Layers, UserMinus, Users, UserCheck, Filter, Search,
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronDown, ArrowRight,
  Shuffle, Zap, Calendar, Tag, Megaphone, Globe, Activity, GitMerge, ShieldCheck,
  FileDown, RotateCcw, Columns3, Trash2,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { AGENTS, LEADS } from '../../data/mockData';

/* ═══════════════════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════════════════ */
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 10000;
const PREVIEW_ROWS = 10;
const HISTORY_PAGE_SIZE = 8;
const GROUPS_PAGE = 8;
const DEFAULT_CAPACITY = 25;
const TEAM_NAMES = ['Team Alpha', 'Team Beta', 'Team Gamma'];
const CLOSED_STATUSES = ['won', 'lost', 'invalid'];
const ALL_STATUSES = ['Fresh', 'Follow Up', 'Qualified', 'Won', 'Lost', 'Missed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

const VIEWS = [
  { key: 'import',     label: 'Import Leads',       icon: Upload,   subtitle: 'Upload a spreadsheet, map the columns and bring leads in' },
  { key: 'history',    label: 'Import History',     icon: History,  subtitle: 'Every import, export and merge — who did it and what changed' },
  { key: 'export',     label: 'Export Leads',       icon: Download, subtitle: 'Download leads using the filters you are permitted to use' },
  { key: 'duplicates', label: 'Duplicate Checking', icon: Copy,     subtitle: 'Find and merge leads that exist more than once' },
];

const STEPS = [
  { key: 'upload',   label: 'Upload' },
  { key: 'map',      label: 'Map Fields' },
  { key: 'review',   label: 'Validate' },
  { key: 'assign',   label: 'Assign' },
];

const IMPORT_FIELDS = [
  { key: 'name',     label: 'Name',     required: true, syn: ['name', 'fullname', 'leadname', 'customername', 'contactname', 'clientname'] },
  { key: 'phone',    label: 'Phone',    required: true, syn: ['phone', 'mobile', 'phonenumber', 'mobilenumber', 'contactnumber', 'contactno', 'whatsapp', 'cell'] },
  { key: 'email',    label: 'Email',    syn: ['email', 'emailaddress', 'emailid', 'mail'] },
  { key: 'source',   label: 'Source',   syn: ['source', 'leadsource', 'channel', 'origin'] },
  { key: 'campaign', label: 'Campaign', syn: ['campaign', 'campaignname'] },
  { key: 'category', label: 'Category', syn: ['category', 'type', 'interest', 'product', 'service'] },
  { key: 'city',     label: 'City',     syn: ['city', 'location', 'town', 'place'] },
  { key: 'status',   label: 'Status',   syn: ['status', 'leadstatus'] },
  { key: 'priority', label: 'Priority', syn: ['priority'] },
];

const TEMPLATE_HEADERS = IMPORT_FIELDS.map((f) => f.label);
const TEMPLATE_ROWS = [
  ['Aarav Mehta', '+91 98765 43210', 'aarav@example.com', 'Website', 'Diwali Offer', 'Residential', 'Chennai', 'Fresh', 'Medium'],
  ['Priya Nair', '9123456780', 'priya@example.com', 'Google Ads', 'Search - Brand', 'Commercial', 'Kochi', 'Fresh', 'High'],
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

const STATUS_TONES = {
  Fresh: 'purple', 'Follow Up': 'amber', Qualified: 'blue',
  Won: 'emerald', Lost: 'slate', Missed: 'rose',
};

const HISTORY_TYPES = {
  Import: { icon: Upload,   tone: 'emerald' },
  Export: { icon: Download, tone: 'blue' },
  Merge:  { icon: GitMerge, tone: 'purple' },
};

/* Pipeline stage of a lead, used by the export "Stage" filter */
const STAGE_BY_STATUS = {
  fresh: 'Lead', new: 'Lead', missed: 'Lead',
  contacted: 'Contact', interested: 'Interested', followup: 'Follow-up',
  qualified: 'Qualified', won: 'Converted', converted: 'Converted',
  lost: 'Lost', invalid: 'Lost',
};
const STAGES = ['Lead', 'Contact', 'Interested', 'Follow-up', 'Qualified', 'Converted', 'Lost'];

const norm = (v) => String(v ?? '').toLowerCase().replace(/[\s_-]+/g, '');
const alnum = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const isAssigned = (l) => !!l.assignedAgent && norm(l.assignedAgent) !== 'unassigned';
const isOpen = (l) => !CLOSED_STATUSES.includes(norm(l.status));

const leadPhone = (l) => l.phone ?? l.mobile ?? '';
const leadEmail = (l) => l.email ?? '';
const leadSource = (l) => l.leadSource || 'Unknown';
const leadCampaign = (l) => l.campaign || '';
const leadCategory = (l) => l.category || 'Other';
const leadCity = (l) => l.city || l.location || '';
const leadDate = (l) => l.createdAt ?? l.capturedAt ?? l.date ?? null;
const stageOf = (l) => STAGE_BY_STATUS[norm(l.status)] || 'Lead';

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
const formatBytes = (n) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);

const digits = (v) => String(v ?? '').replace(/\D/g, '');
/* Phones match on their last 10 digits, so +91 98765 43210 equals 9876543210 */
const phoneKey = (v) => {
  const d = digits(v);
  return d.length >= 7 ? d.slice(-10) : '';
};
const emailKey = (v) => {
  const e = String(v ?? '').trim().toLowerCase();
  return /^\S+@\S+\.\S+$/.test(e) ? e : '';
};
const validEmail = (v) => /^\S+@\S+\.\S+$/.test(String(v).trim());

const agentStatusTone = (s) => (s === 'Active' ? 'emerald' : s === 'Break' ? 'amber' : 'slate');

const normalizeStatus = (v) => ALL_STATUSES.find((s) => norm(s) === norm(v)) || 'Fresh';
const normalizePriority = (v) => PRIORITIES.find((p) => norm(p) === norm(v)) || 'Medium';

const buildLeads = (websiteId) =>
  (LEADS || [])
    .filter((l) => (l.websiteId ?? l.projectId) === websiteId)
    .map((l, i) => ({
      ...l,
      id: l.id ?? `lead-${i}`,
      status: l.status || 'Fresh',
      assignedAgent: l.assignedAgent || 'Unassigned',
    }));

/* ---------- CSV ---------- */
function parseCsv(text) {
  const src = String(text).replace(/^﻿/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i += 1; } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (headers, rows) => [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');

function saveBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
const downloadCsv = (filename, headers, rows) =>
  saveBlob(filename, new Blob([`﻿${toCsv(headers, rows)}`], { type: 'text/csv;charset=utf-8;' }));

/* The xlsx package is loaded only when an Excel file is actually used */
async function loadXlsx() {
  const mod = await import('xlsx');
  return mod.read ? mod : mod.default;
}

async function readSpreadsheet(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'csv' || ext === 'txt') {
    return parseCsv(await file.text());
  }
  if (ext === 'xlsx' || ext === 'xls') {
    let X;
    try {
      X = await loadXlsx();
    } catch {
      throw new Error('Excel support needs the "xlsx" package. Run "npm install xlsx", or save the file as CSV.');
    }
    const wb = X.read(await file.arrayBuffer(), { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    if (!ws) throw new Error('The workbook has no sheets.');
    const aoa = X.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
    return aoa.filter((r) => r.some((c) => String(c).trim() !== ''));
  }
  throw new Error('Unsupported file type. Upload a .csv, .xlsx or .xls file.');
}

/* Match file headers to lead fields automatically */
function autoMap(headers) {
  const used = new Set();
  const mapping = {};
  IMPORT_FIELDS.forEach((f) => {
    const idx = headers.findIndex((h, i) => !used.has(i) && f.syn.includes(alnum(h)));
    mapping[f.key] = idx;
    if (idx >= 0) used.add(idx);
  });
  return mapping;
}

/* Union-find, used to group leads that share a phone OR an email */
function groupDuplicates(list, matchOn) {
  const parent = list.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a, b) => { const ra = find(a); const rb = find(b); if (ra !== rb) parent[rb] = ra; };
  const seen = new Map();
  list.forEach((l, i) => {
    const keys = [];
    if (matchOn !== 'email') { const k = phoneKey(leadPhone(l)); if (k) keys.push(`p:${k}`); }
    if (matchOn !== 'phone') { const k = emailKey(leadEmail(l)); if (k) keys.push(`e:${k}`); }
    keys.forEach((k) => { if (seen.has(k)) union(i, seen.get(k)); else seen.set(k, i); });
  });
  const groups = new Map();
  list.forEach((l, i) => {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(l);
  });
  return [...groups.values()].filter((g) => g.length > 1);
}

/* Spread leads over a pool of agents (round-robin or lightest-load first) */
function planAssignment(count, pool, method, baseLoad) {
  if (!pool.length) return Array(count).fill(null);
  const load = {};
  pool.forEach((a) => { load[a.id] = baseLoad[a.id] || 0; });
  const ratio = (a) => load[a.id] / (a.capacity || DEFAULT_CAPACITY);
  let rr = 0;
  return Array.from({ length: count }, () => {
    const agent = method === 'round-robin'
      ? pool[rr++ % pool.length]
      : pool.reduce((best, a) => (ratio(a) < ratio(best) ? a : best), pool[0]);
    load[agent.id] += 1;
    return agent;
  });
}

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
export default function LMImportExport() {
  const { activeWebsiteId, activeWebsite, user } = useAuth();
  const actor = user?.name || 'Admin';

  const agents = useMemo(
    () =>
      (AGENTS || [])
        .filter((a) => (a.websiteId ?? a.projectId) === activeWebsiteId)
        .map((a, i) => ({ ...a, team: a.team || TEAM_NAMES[i % TEAM_NAMES.length], capacity: a.capacity || DEFAULT_CAPACITY })),
    [activeWebsiteId]
  );
  const teams = useMemo(() => Array.from(new Set(agents.map((a) => a.team))), [agents]);

  const [leads, setLeads] = useState(() => buildLeads(activeWebsiteId));
  const [history, setHistory] = useState([]);
  const [activeView, setActiveView] = useState('import');
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  /* ----- import wizard ----- */
  const fileInputRef = useRef(null);
  const [step, setStep] = useState('upload'); // upload | map | review | assign | done
  const [parsed, setParsed] = useState(null);  // { fileName, size, headers, rows }
  const [mapping, setMapping] = useState({});
  const [parseError, setParseError] = useState('');
  const [parsing, setParsing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [dupMode, setDupMode] = useState('skip'); // skip | update | import
  const [reviewFilter, setReviewFilter] = useState('all');
  const [assignMode, setAssignMode] = useState('none'); // none | agent | team | all
  const [assignAgentId, setAssignAgentId] = useState('');
  const [assignTeam, setAssignTeam] = useState('');
  const [defaultSource, setDefaultSource] = useState('Import');
  const [result, setResult] = useState(null);
  const [assignError, setAssignError] = useState('');

  /* ----- history ----- */
  const [historySearch, setHistorySearch] = useState('');
  const [historyType, setHistoryType] = useState('all');
  const [historyPage, setHistoryPage] = useState(1);
  const [openHistoryId, setOpenHistoryId] = useState(null);

  /* ----- export ----- */
  const EXPORT_DEFAULTS = {
    from: '', to: '', source: 'all', status: 'all', agent: 'all', team: 'all',
    campaign: 'all', category: 'all', stage: 'all',
  };
  const [ef, setEf] = useState(EXPORT_DEFAULTS);
  const [exportFormat, setExportFormat] = useState('csv');
  const [exportCols, setExportCols] = useState(() => new Set(['name', 'phone', 'email', 'source', 'campaign', 'category', 'status', 'stage', 'agent', 'team', 'created']));
  const [exporting, setExporting] = useState(false);

  /* ----- duplicates ----- */
  const [matchOn, setMatchOn] = useState('either');
  const [groupLimit, setGroupLimit] = useState(GROUPS_PAGE);
  const [checkQuery, setCheckQuery] = useState('');
  const [confirmMerge, setConfirmMerge] = useState(null); // null | 'all' | group index key

  /* Reset on project change */
  useEffect(() => {
    setLeads(buildLeads(activeWebsiteId));
    setHistory([]);
    setStep('upload');
    setParsed(null);
    setMapping({});
    setResult(null);
    setParseError('');
    setEf(EXPORT_DEFAULTS);
    setConfirmMerge(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWebsiteId]);

  useEffect(() => { setHistoryPage(1); }, [historySearch, historyType]);
  useEffect(() => { setGroupLimit(GROUPS_PAGE); }, [matchOn]);
  useEffect(() => () => { if (toastTimerRef.current) clearTimeout(toastTimerRef.current); }, []);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2800);
  }, []);

  const addHistory = useCallback((entry) => {
    setHistory((prev) => [{ id: `H-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, by: actor, at: new Date().toISOString(), ...entry }, ...prev]);
  }, [actor]);

  const currentView = VIEWS.find((v) => v.key === activeView) || VIEWS[0];

  /* ========== DERIVED DATA ========== */
  const agentOf = useCallback(
    (l) => agents.find((a) => (l.assignedAgentId && a.id === l.assignedAgentId) || a.name === l.assignedAgent) || null,
    [agents]
  );

  const baseLoad = useMemo(() => {
    const load = Object.fromEntries(agents.map((a) => [a.id, 0]));
    leads.forEach((l) => {
      const a = agentOf(l);
      if (a && isOpen(l)) load[a.id] += 1;
    });
    return load;
  }, [leads, agents, agentOf]);

  /* Lookup of existing leads by phone / email key, for duplicate detection */
  const existingIndex = useMemo(() => {
    const byPhone = new Map();
    const byEmail = new Map();
    leads.forEach((l) => {
      const p = phoneKey(leadPhone(l));
      const e = emailKey(leadEmail(l));
      if (p && !byPhone.has(p)) byPhone.set(p, l);
      if (e && !byEmail.has(e)) byEmail.set(e, l);
    });
    return { byPhone, byEmail };
  }, [leads]);

  const dupGroups = useMemo(() => groupDuplicates(leads, matchOn), [leads, matchOn]);
  const extraRecords = dupGroups.reduce((s, g) => s + g.length - 1, 0);

  const importedTotal = history.filter((h) => h.type === 'Import').reduce((s, h) => s + (h.stats?.imported || 0), 0);
  const lastImport = history.find((h) => h.type === 'Import');

  const stats = {
    total: leads.length,
    imported: importedTotal,
    unassigned: leads.filter((l) => !isAssigned(l)).length,
    dupGroups: dupGroups.length,
    dupExtra: extraRecords,
  };

  const viewCounts = { import: undefined, history: history.length, export: undefined, duplicates: dupGroups.length };

  /* ---------- import: map → validate ---------- */
  const records = useMemo(() => {
    if (!parsed) return [];
    const { rows } = parsed;
    const get = (row, key) => {
      const i = mapping[key];
      return i >= 0 && i != null ? String(row[i] ?? '').trim() : '';
    };
    const seenPhone = new Map();
    const seenEmail = new Map();
    return rows.map((row, idx) => {
      const data = {
        name: get(row, 'name'), phone: get(row, 'phone'), email: get(row, 'email'),
        source: get(row, 'source'), campaign: get(row, 'campaign'), category: get(row, 'category'),
        city: get(row, 'city'), status: get(row, 'status'), priority: get(row, 'priority'),
      };
      const errors = [];
      if (!data.name) errors.push('Name is missing');
      if (!data.phone) errors.push('Phone is missing');
      else if (digits(data.phone).length < 7 || digits(data.phone).length > 15) errors.push('Phone is not valid');
      if (data.email && !validEmail(data.email)) errors.push('Email is not valid');

      const pk = phoneKey(data.phone);
      const ek = emailKey(data.email);
      let dup = null;
      let dupLead = null;
      if (!errors.length) {
        dupLead = (pk && existingIndex.byPhone.get(pk)) || (ek && existingIndex.byEmail.get(ek)) || null;
        if (dupLead) dup = 'existing';
        else if ((pk && seenPhone.has(pk)) || (ek && seenEmail.has(ek))) dup = 'file';
        if (pk && !seenPhone.has(pk)) seenPhone.set(pk, idx);
        if (ek && !seenEmail.has(ek)) seenEmail.set(ek, idx);
      }
      return { rowNum: idx + 2, data, errors, dup, dupLead };
    });
  }, [parsed, mapping, existingIndex]);

  const summary = useMemo(() => {
    const invalid = records.filter((r) => r.errors.length).length;
    const dupExisting = records.filter((r) => r.dup === 'existing').length;
    const dupFile = records.filter((r) => r.dup === 'file').length;
    const clean = records.length - invalid - dupExisting - dupFile;
    return { total: records.length, invalid, dupExisting, dupFile, clean };
  }, [records]);

  /* What will actually happen to each row, given the chosen duplicate handling */
  const plan = useMemo(() => {
    const ok = records.filter((r) => !r.errors.length);
    const toCreate = ok.filter((r) => !r.dup || dupMode === 'import');
    const toUpdate = dupMode === 'update' ? ok.filter((r) => r.dup === 'existing') : [];
    const skipped = ok.length - toCreate.length - toUpdate.length;
    return { toCreate, toUpdate, skipped };
  }, [records, dupMode]);

  const mappingErrors = IMPORT_FIELDS.filter((f) => f.required && !(mapping[f.key] >= 0));

  const reviewRows = useMemo(() => {
    const rows = records.filter((r) => {
      if (reviewFilter === 'valid') return !r.errors.length && !r.dup;
      if (reviewFilter === 'duplicate') return !!r.dup && !r.errors.length;
      if (reviewFilter === 'invalid') return r.errors.length > 0;
      return true;
    });
    return { rows: rows.slice(0, PREVIEW_ROWS), total: rows.length };
  }, [records, reviewFilter]);

  /* ---------- history ---------- */
  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return history.filter((h) => {
      if (historyType !== 'all' && h.type !== historyType) return false;
      if (!q) return true;
      return [h.fileName, h.by, h.type, h.detail].some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  }, [history, historySearch, historyType]);
  const historyPages = Math.max(1, Math.ceil(filteredHistory.length / HISTORY_PAGE_SIZE));
  const safeHistoryPage = Math.min(historyPage, historyPages);
  const historyStart = (safeHistoryPage - 1) * HISTORY_PAGE_SIZE;
  const historyEnd = Math.min(safeHistoryPage * HISTORY_PAGE_SIZE, filteredHistory.length);
  const historyRows = filteredHistory.slice(historyStart, historyStart + HISTORY_PAGE_SIZE);

  /* ---------- export ---------- */
  const filterOptions = useMemo(() => ({
    sources: Array.from(new Set(leads.map(leadSource))).sort(),
    campaigns: Array.from(new Set(leads.map(leadCampaign).filter(Boolean))).sort(),
    categories: Array.from(new Set(leads.map(leadCategory))).sort(),
  }), [leads]);

  const EXPORT_COLUMNS = useMemo(() => [
    { key: 'name',     label: 'Name',      get: (l) => l.name || '' },
    { key: 'phone',    label: 'Phone',     get: (l) => leadPhone(l) },
    { key: 'email',    label: 'Email',     get: (l) => leadEmail(l) },
    { key: 'source',   label: 'Source',    get: (l) => leadSource(l) },
    { key: 'campaign', label: 'Campaign',  get: (l) => leadCampaign(l) },
    { key: 'category', label: 'Category',  get: (l) => leadCategory(l) },
    { key: 'city',     label: 'City',      get: (l) => leadCity(l) },
    { key: 'status',   label: 'Status',    get: (l) => l.status || 'Fresh' },
    { key: 'stage',    label: 'Stage',     get: (l) => stageOf(l) },
    { key: 'priority', label: 'Priority',  get: (l) => l.priority || 'Medium' },
    { key: 'agent',    label: 'Agent',     get: (l) => (isAssigned(l) ? l.assignedAgent : 'Unassigned') },
    { key: 'team',     label: 'Team',      get: (l) => agentOf(l)?.team || '' },
    { key: 'created',  label: 'Created',   get: (l) => (Number.isNaN(toTime(leadDate(l))) ? '' : new Date(toTime(leadDate(l))).toISOString().slice(0, 10)) },
  ], [agentOf]);

  const exportLeads = useMemo(() => {
    const from = ef.from ? new Date(`${ef.from}T00:00:00`).getTime() : null;
    const to = ef.to ? new Date(`${ef.to}T23:59:59`).getTime() : null;
    return leads.filter((l) => {
      if (from !== null || to !== null) {
        const t = toTime(leadDate(l));
        if (Number.isNaN(t)) return false;
        if (from !== null && t < from) return false;
        if (to !== null && t > to) return false;
      }
      if (ef.source !== 'all' && leadSource(l) !== ef.source) return false;
      if (ef.status !== 'all' && (l.status || 'Fresh') !== ef.status) return false;
      if (ef.campaign !== 'all' && leadCampaign(l) !== ef.campaign) return false;
      if (ef.category !== 'all' && leadCategory(l) !== ef.category) return false;
      if (ef.stage !== 'all' && stageOf(l) !== ef.stage) return false;
      if (ef.agent !== 'all') {
        if (ef.agent === 'none') { if (isAssigned(l)) return false; }
        else if (agentOf(l)?.id !== ef.agent) return false;
      }
      if (ef.team !== 'all' && agentOf(l)?.team !== ef.team) return false;
      return true;
    });
  }, [leads, ef, agentOf]);

  const exportFiltersActive = JSON.stringify(ef) !== JSON.stringify(EXPORT_DEFAULTS);
  const activeExportCols = EXPORT_COLUMNS.filter((c) => exportCols.has(c.key));

  /* ---------- duplicate checker ---------- */
  const checkMatches = useMemo(() => {
    const q = checkQuery.trim();
    if (!q) return null;
    const pk = phoneKey(q);
    const ek = emailKey(q);
    if (!pk && !ek) return { invalid: true, rows: [] };
    return {
      invalid: false,
      rows: leads.filter((l) => (pk && phoneKey(leadPhone(l)) === pk) || (ek && emailKey(leadEmail(l)) === ek)),
    };
  }, [checkQuery, leads]);

  /* ========== IMPORT HANDLERS ========== */
  const resetImport = () => {
    setStep('upload');
    setParsed(null);
    setMapping({});
    setParseError('');
    setResult(null);
    setDupMode('skip');
    setReviewFilter('all');
    setAssignMode('none');
    setAssignAgentId('');
    setAssignTeam('');
    setAssignError('');
    setDefaultSource('Import');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFile = async (file) => {
    if (!file) return;
    setParseError('');
    if (file.size > MAX_FILE_BYTES) {
      setParseError(`That file is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_FILE_BYTES)} — split it into smaller files.`);
      return;
    }
    setParsing(true);
    try {
      const aoa = await readSpreadsheet(file);
      if (aoa.length < 2) throw new Error('The file needs a header row and at least one lead.');
      const headers = aoa[0].map((h, i) => String(h ?? '').trim() || `Column ${i + 1}`);
      const rows = aoa.slice(1);
      if (rows.length > MAX_ROWS) throw new Error(`The file has ${rows.length.toLocaleString('en-IN')} rows. The limit is ${MAX_ROWS.toLocaleString('en-IN')} per import.`);
      setParsed({ fileName: file.name, size: file.size, headers, rows });
      setMapping(autoMap(headers));
      setStep('map');
    } catch (err) {
      setParseError(err.message || 'Could not read that file.');
    } finally {
      setParsing(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const downloadTemplate = () => {
    downloadCsv('lead-import-template.csv', TEMPLATE_HEADERS, TEMPLATE_ROWS);
  };

  const downloadErrorReport = (recs, name = 'import') => {
    const bad = recs.filter((r) => r.errors.length);
    if (!bad.length) return;
    downloadCsv(`${name}-errors.csv`, ['Row', 'Name', 'Phone', 'Email', 'Issues'],
      bad.map((r) => [r.rowNum, r.data.name, r.data.phone, r.data.email, r.errors.join('; ')]));
  };

  const goReview = () => {
    if (mappingErrors.length) return;
    setStep('review');
  };

  const runImport = () => {
    setAssignError('');
    let pool = [];
    if (assignMode === 'agent') {
      const a = agents.find((x) => x.id === assignAgentId);
      if (!a) return setAssignError('Choose an agent to assign the leads to');
      pool = [a];
    } else if (assignMode === 'team') {
      pool = agents.filter((a) => a.team === (assignTeam || teams[0]));
      if (!pool.length) return setAssignError('Choose a team with at least one agent');
    } else if (assignMode === 'all') {
      pool = agents.filter((a) => a.status === 'Active');
      if (!pool.length) return setAssignError('There are no active agents to distribute to');
    }

    const now = new Date().toISOString();
    const batch = `IMP-${Date.now()}`;
    const owners = assignMode === 'none'
      ? Array(plan.toCreate.length).fill(null)
      : planAssignment(plan.toCreate.length, pool, assignMode === 'all' ? 'round-robin' : 'workload', baseLoad);

    const created = plan.toCreate.map((r, i) => {
      const owner = owners[i];
      return {
        id: `${batch}-${i}`,
        websiteId: activeWebsiteId,
        name: r.data.name,
        phone: r.data.phone,
        email: r.data.email,
        leadSource: r.data.source || defaultSource.trim() || 'Import',
        campaign: r.data.campaign,
        category: r.data.category || 'Other',
        city: r.data.city,
        status: normalizeStatus(r.data.status),
        priority: normalizePriority(r.data.priority),
        assignedAgent: owner ? owner.name : 'Unassigned',
        assignedAgentId: owner ? owner.id : '',
        assignedAt: owner ? now : null,
        createdAt: now,
        importBatch: batch,
      };
    });

    /* Updates only fill what the file provides; owner and status history stay put */
    const updates = new Map();
    plan.toUpdate.forEach((r) => {
      const patch = {};
      if (r.data.name) patch.name = r.data.name;
      if (r.data.email) patch.email = r.data.email;
      if (r.data.source) patch.leadSource = r.data.source;
      if (r.data.campaign) patch.campaign = r.data.campaign;
      if (r.data.category) patch.category = r.data.category;
      if (r.data.city) patch.city = r.data.city;
      if (r.data.priority) patch.priority = normalizePriority(r.data.priority);
      updates.set(r.dupLead.id, { ...(updates.get(r.dupLead.id) || {}), ...patch });
    });

    setLeads((prev) => [...created, ...prev.map((l) => (updates.has(l.id) ? { ...l, ...updates.get(l.id) } : l))]);

    const assigned = created.filter((l) => l.assignedAgentId).length;
    const errorRecords = records.filter((r) => r.errors.length);
    const stats = {
      rows: summary.total,
      imported: created.length,
      updated: updates.size,
      skipped: plan.skipped,
      invalid: summary.invalid,
      assigned,
    };
    addHistory({
      type: 'Import',
      fileName: parsed.fileName,
      detail: `Duplicates: ${dupMode === 'skip' ? 'skipped' : dupMode === 'update' ? 'updated existing' : 'imported anyway'} · ${assignMode === 'none' ? 'left unassigned' : `${assigned} assigned`}`,
      stats,
      errors: errorRecords.map((r) => ({ row: r.rowNum, name: r.data.name, phone: r.data.phone, email: r.data.email, issues: r.errors.join('; ') })),
    });
    setResult({ ...stats, fileName: parsed.fileName, errorRecords });
    setStep('done');
    showToast(`${created.length} lead${created.length === 1 ? '' : 's'} imported`);
  };

  /* ========== EXPORT HANDLER ========== */
  const runExport = async () => {
    if (exportLeads.length === 0) return showToast('No leads match these filters', 'error');
    if (activeExportCols.length === 0) return showToast('Select at least one column', 'error');
    const stamp = new Date().toISOString().slice(0, 10);
    const headers = activeExportCols.map((c) => c.label);
    const rows = exportLeads.map((l) => activeExportCols.map((c) => c.get(l)));
    setExporting(true);
    try {
      let fileName;
      if (exportFormat === 'xlsx') {
        let X;
        try { X = await loadXlsx(); } catch {
          showToast('Excel export needs the "xlsx" package — run npm install xlsx', 'error');
          return;
        }
        const ws = X.utils.aoa_to_sheet([headers, ...rows]);
        const wb = X.utils.book_new();
        X.utils.book_append_sheet(wb, ws, 'Leads');
        fileName = `leads-${stamp}.xlsx`;
        X.writeFile(wb, fileName);
      } else {
        fileName = `leads-${stamp}.csv`;
        downloadCsv(fileName, headers, rows);
      }
      const used = Object.entries(ef).filter(([k, v]) => v && v !== 'all').map(([k, v]) => `${k}: ${v}`);
      addHistory({
        type: 'Export',
        fileName,
        detail: used.length ? `Filters — ${used.join(', ')}` : 'No filters — all leads',
        stats: { rows: exportLeads.length, columns: activeExportCols.length },
        errors: [],
      });
      showToast(`${exportLeads.length} lead${exportLeads.length === 1 ? '' : 's'} exported`);
    } finally {
      setExporting(false);
    }
  };

  const toggleCol = (key) =>
    setExportCols((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });

  /* ========== DUPLICATE MERGE ========== */
  /* Keeps the oldest record, fills its blanks from the others, then removes the rest */
  const mergeGroups = (groups) => {
    if (!groups.length) return;
    const removeIds = new Set();
    const patches = new Map();
    let removed = 0;

    groups.forEach((g) => {
      const sorted = [...g].sort((a, b) => (toTime(leadDate(a)) || Infinity) - (toTime(leadDate(b)) || Infinity));
      const keep = sorted[0];
      const rest = sorted.slice(1);
      const patch = {};
      ['name', 'phone', 'email', 'campaign', 'city', 'category', 'leadSource'].forEach((f) => {
        if (!keep[f]) {
          const donor = rest.find((o) => o[f]);
          if (donor) patch[f] = donor[f];
        }
      });
      if (!isAssigned(keep)) {
        const donor = rest.find(isAssigned);
        if (donor) { patch.assignedAgent = donor.assignedAgent; patch.assignedAgentId = donor.assignedAgentId || ''; patch.assignedAt = donor.assignedAt || null; }
      }
      const mergedNotes = [...(keep.notes || []), ...rest.flatMap((o) => o.notes || [])];
      if (mergedNotes.length) patch.notes = mergedNotes;
      patches.set(keep.id, patch);
      rest.forEach((o) => { removeIds.add(o.id); removed += 1; });
    });

    setLeads((prev) => prev.filter((l) => !removeIds.has(l.id)).map((l) => (patches.has(l.id) ? { ...l, ...patches.get(l.id) } : l)));
    addHistory({
      type: 'Merge',
      fileName: '—',
      detail: `Matched on ${matchOn === 'either' ? 'phone or email' : matchOn}`,
      stats: { groups: groups.length, removed },
      errors: [],
    });
    showToast(`${groups.length} group${groups.length === 1 ? '' : 's'} merged · ${removed} duplicate${removed === 1 ? '' : 's'} removed`);
  };

  const filtersChanged = (patch) => setEf((p) => ({ ...p, ...patch }));

  const headerAction =
    activeView === 'import' && step === 'upload' ? (
      <button
        type="button"
        onClick={downloadTemplate}
        className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-purple shadow-sm transition-all hover:border-brand-magenta/40 hover:text-brand-magenta"
      >
        <FileDown size={13} /> Download template
      </button>
    ) : null;

  const stepIndex = Math.max(0, STEPS.findIndex((s) => s.key === step));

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
            <h1 className="font-display text-xl font-semibold text-brand-ink">Import / Export</h1>
            <p className="flex items-center gap-1.5 text-sm text-brand-ink/50">
              <Import size={13} className="text-brand-magenta" />
              {activeView === 'import' ? 'Manage large lead databases' : currentView.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {headerAction}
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
              <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-brand-magenta">Database Snapshot</p>
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                {lastImport ? `Last import: ${lastImport.fileName} · ${formatDateTime(lastImport.at)}` : 'No imports yet in this session'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
            <StatCard icon={Layers}    label="Total Leads"        value={stats.total}      color="purple" />
            <StatCard icon={Upload}    label="Imported (session)" value={stats.imported}   color="emerald" />
            <StatCard icon={UserMinus} label="Unassigned"         value={stats.unassigned} color="rose" />
            <StatCard icon={Copy}      label="Duplicate Groups"   value={stats.dupGroups}  color="amber" />
            <StatCard icon={GitMerge}  label="Extra Records"      value={stats.dupExtra}   color="amber" />
          </div>
        </div>

        {/* VIEW TABS */}
        <div className="card !p-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {VIEWS.map((v) => {
              const Icon = v.icon;
              const active = activeView === v.key;
              const count = viewCounts[v.key];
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
                  {count !== undefined && (
                    <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${active ? 'bg-white/25 text-white' : 'bg-brand-lilac/60 text-brand-ink/60'}`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ============ IMPORT ============ */}
        {activeView === 'import' && (
          <Panel
            title="Import Leads"
            subtitle="CSV or Excel · field mapping · validation · duplicate checking · bulk assignment"
            icon={Upload}
            action={step !== 'upload' && step !== 'done' ? (
              <button type="button" onClick={resetImport} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-magenta hover:bg-brand-magenta/10">
                <RotateCcw size={12} /> Start over
              </button>
            ) : null}
          >
            {step !== 'done' && (
              <ol className="mb-6 flex flex-wrap items-center gap-2">
                {STEPS.map((s, i) => {
                  const done = i < stepIndex;
                  const on = i === stepIndex;
                  return (
                    <li key={s.key} className="flex items-center gap-2">
                      <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${
                        on ? 'bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-[0_4px_12px_-4px_rgba(227,28,121,0.5)]'
                          : done ? 'bg-emerald-100 text-emerald-700' : 'bg-brand-lilac/60 text-brand-ink/50'
                      }`}>
                        {done ? <CheckCircle2 size={14} /> : i + 1}
                      </span>
                      <span className={`text-xs font-semibold ${on ? 'text-brand-ink' : 'text-brand-ink/50'}`}>{s.label}</span>
                      {i < STEPS.length - 1 && <ChevronRight size={13} className="text-brand-ink/30" />}
                    </li>
                  );
                })}
              </ol>
            )}

            {/* STEP 1 — UPLOAD */}
            {step === 'upload' && (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <div
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={onDrop}
                    className={`flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-all ${
                      dragOver ? 'border-brand-magenta bg-brand-magenta/[0.06]' : 'border-brand-lilac bg-brand-mist/30 hover:border-brand-magenta/40'
                    }`}
                  >
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-md">
                      <Upload size={22} />
                    </span>
                    <div>
                      <p className="font-display text-base font-semibold text-brand-ink">
                        {parsing ? 'Reading your file…' : 'Drag a file here, or browse'}
                      </p>
                      <p className="mt-1 text-xs text-brand-ink/50">
                        CSV, XLSX or XLS · up to {formatBytes(MAX_FILE_BYTES)} and {MAX_ROWS.toLocaleString('en-IN')} leads per file
                      </p>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.xlsx,.xls,text/csv"
                      className="hidden"
                      onChange={(e) => handleFile(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      disabled={parsing}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2.5 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <FileSpreadsheet size={13} /> Choose file
                    </button>
                  </div>

                  {parseError && (
                    <p className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-600">
                      <AlertCircle size={14} className="mt-0.5 shrink-0" /> {parseError}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">Before you upload</p>
                  {[
                    { icon: FileText, title: 'First row = column headers', text: 'Name and Phone are required. Everything else is optional.' },
                    { icon: Zap, title: 'Columns are matched for you', text: 'You can adjust the mapping in the next step.' },
                    { icon: ShieldCheck, title: 'Checked before anything is saved', text: 'Bad rows and duplicates are shown first — you decide what happens.' },
                  ].map((t) => (
                    <div key={t.title} className="flex items-start gap-3 rounded-xl border border-brand-lilac/70 bg-white p-3">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-lilac/50 text-brand-magenta"><t.icon size={14} /></span>
                      <div>
                        <p className="text-xs font-semibold text-brand-ink">{t.title}</p>
                        <p className="text-[11px] text-brand-ink/55">{t.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 2 — MAP FIELDS */}
            {step === 'map' && parsed && (
              <div className="space-y-5">
                <FileChip name={parsed.fileName} size={parsed.size} rows={parsed.rows.length} />

                <div className="overflow-hidden rounded-xl border border-brand-lilac/70 bg-white">
                  <div className="grid grid-cols-[minmax(0,1fr)_24px_minmax(0,1.4fr)_minmax(0,1.2fr)] items-center gap-3 border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
                    <span>Lead field</span><span />
                    <span>Your file column</span>
                    <span>Sample</span>
                  </div>
                  {IMPORT_FIELDS.map((f) => {
                    const idx = mapping[f.key] ?? -1;
                    const sample = idx >= 0 ? parsed.rows.slice(0, 2).map((r) => r[idx]).filter(Boolean).join(' · ') : '';
                    const missing = f.required && idx < 0;
                    return (
                      <div key={f.key} className="grid grid-cols-[minmax(0,1fr)_24px_minmax(0,1.4fr)_minmax(0,1.2fr)] items-center gap-3 border-b border-brand-lilac/50 px-4 py-2.5 last:border-b-0">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-brand-ink">
                          {f.label}
                          {f.required && <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[8px] font-bold uppercase text-brand-magenta">Required</span>}
                        </span>
                        <ArrowRight size={13} className="text-brand-magenta" />
                        <select
                          value={idx}
                          onChange={(e) => setMapping((p) => ({ ...p, [f.key]: Number(e.target.value) }))}
                          aria-label={`Column for ${f.label}`}
                          className={`w-full rounded-xl border bg-white px-3 py-2 text-xs font-semibold text-brand-ink focus:outline-none focus:ring-2 focus:ring-brand-magenta/20 ${missing ? 'border-rose-300' : 'border-brand-lilac focus:border-brand-magenta/50'}`}
                        >
                          <option value={-1}>{f.required ? 'Choose a column…' : 'Don’t import'}</option>
                          {parsed.headers.map((h, i) => <option key={`${h}-${i}`} value={i}>{h}</option>)}
                        </select>
                        <span className="truncate text-[11px] text-brand-ink/50">{sample || '—'}</span>
                      </div>
                    );
                  })}
                </div>

                {mappingErrors.length > 0 && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
                    <AlertCircle size={13} /> Map the required field{mappingErrors.length === 1 ? '' : 's'}: {mappingErrors.map((f) => f.label).join(', ')}
                  </p>
                )}

                <div className="flex justify-between gap-2">
                  <button type="button" onClick={resetImport} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">Back</button>
                  <button
                    type="button"
                    onClick={goReview}
                    disabled={mappingErrors.length > 0}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                  >
                    Validate <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3 — VALIDATE & DUPLICATES */}
            {step === 'review' && parsed && (
              <div className="space-y-5">
                <FileChip name={parsed.fileName} size={parsed.size} rows={parsed.rows.length} />

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <MiniMetric label="Ready" value={summary.clean} tone="emerald" />
                  <MiniMetric label="Duplicates" value={summary.dupExisting + summary.dupFile} tone="amber" />
                  <MiniMetric label="Invalid" value={summary.invalid} tone="rose" />
                  <MiniMetric label="Total rows" value={summary.total} />
                </div>

                {/* Duplicate handling */}
                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">When a lead already exists</p>
                  <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                    {[
                      { key: 'skip',   label: 'Skip duplicates',     desc: 'Keep what you already have' },
                      { key: 'update', label: 'Update existing',     desc: 'Fill in details from the file' },
                      { key: 'import', label: 'Import anyway',       desc: 'Create them as new leads' },
                    ].map((o) => (
                      <button
                        key={o.key}
                        type="button"
                        aria-pressed={dupMode === o.key}
                        onClick={() => setDupMode(o.key)}
                        className={`rounded-xl border-2 px-3 py-2.5 text-left transition-all ${dupMode === o.key ? 'border-brand-magenta/50 bg-brand-magenta/[0.06]' : 'border-brand-lilac/70 bg-white hover:border-brand-magenta/30'}`}
                      >
                        <span className="block text-xs font-bold text-brand-ink">{o.label}</span>
                        <span className="block text-[11px] text-brand-ink/55">{o.desc}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-[11px] text-brand-ink/50">
                    Leads match on phone number (last 10 digits) or email. {summary.dupExisting} already in your database, {summary.dupFile} repeated inside this file.
                  </p>
                </div>

                {/* Preview */}
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">Row check</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <SelectBox icon={Filter} value={reviewFilter} onChange={setReviewFilter} label="Show rows">
                        <option value="all">All rows</option>
                        <option value="valid">Ready only</option>
                        <option value="duplicate">Duplicates</option>
                        <option value="invalid">Invalid</option>
                      </SelectBox>
                      {summary.invalid > 0 && (
                        <button type="button" onClick={() => downloadErrorReport(records, 'import-preview')} className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100">
                          <Download size={12} /> Error report
                        </button>
                      )}
                    </div>
                  </div>

                  {reviewRows.total === 0 ? (
                    <EmptyState icon={CheckCircle2} message="No rows in this view" compact />
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-brand-lilac/70 bg-white">
                      <table className="w-full min-w-[640px] text-left text-xs">
                        <thead>
                          <tr className="border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
                            <th className="px-4 py-3 font-medium">Row</th>
                            <th className="px-4 py-3 font-medium">Name</th>
                            <th className="px-4 py-3 font-medium">Phone</th>
                            <th className="px-4 py-3 font-medium">Email</th>
                            <th className="px-4 py-3 font-medium">Result</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reviewRows.rows.map((r) => (
                            <tr key={r.rowNum} className="border-b border-brand-lilac/50 last:border-b-0">
                              <td className="px-4 py-2.5 font-mono text-brand-ink/50">{r.rowNum}</td>
                              <td className="px-4 py-2.5 font-semibold text-brand-ink">{r.data.name || '—'}</td>
                              <td className="px-4 py-2.5 text-brand-ink/80">{r.data.phone || '—'}</td>
                              <td className="px-4 py-2.5 text-brand-ink/80">{r.data.email || '—'}</td>
                              <td className="px-4 py-2.5">
                                {r.errors.length ? (
                                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES.rose}`} title={r.errors.join('; ')}>{r.errors[0]}{r.errors.length > 1 ? ` +${r.errors.length - 1}` : ''}</span>
                                ) : r.dup ? (
                                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES.amber}`}>
                                    {r.dup === 'existing' ? `Matches ${r.dupLead?.name || 'existing lead'}` : 'Repeated in file'}
                                  </span>
                                ) : (
                                  <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES.emerald}`}>Ready</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {reviewRows.total > PREVIEW_ROWS && (
                    <p className="mt-2 text-center text-[11px] text-brand-ink/50">Showing first {PREVIEW_ROWS} of {reviewRows.total} rows</p>
                  )}
                </div>

                <div className="rounded-xl border border-brand-lilac/70 bg-brand-mist/40 p-3 text-xs text-brand-ink/70">
                  This import will <span className="font-bold text-emerald-600">create {plan.toCreate.length}</span>,
                  {' '}<span className="font-bold text-brand-purple">update {plan.toUpdate.length}</span> and
                  {' '}<span className="font-bold text-amber-600">skip {plan.skipped}</span> lead{plan.skipped === 1 ? '' : 's'}.
                  {summary.invalid > 0 && <> {summary.invalid} invalid row{summary.invalid === 1 ? '' : 's'} will be left out.</>}
                </div>

                <div className="flex justify-between gap-2">
                  <button type="button" onClick={() => setStep('map')} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">Back</button>
                  <button
                    type="button"
                    onClick={() => setStep('assign')}
                    disabled={plan.toCreate.length + plan.toUpdate.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                  >
                    Continue <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4 — BULK ASSIGNMENT */}
            {step === 'assign' && parsed && (
              <div className="space-y-5">
                <FileChip name={parsed.fileName} size={parsed.size} rows={parsed.rows.length} />

                <div>
                  <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
                    Assign {plan.toCreate.length} new lead{plan.toCreate.length === 1 ? '' : 's'}
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {[
                      { key: 'none',  icon: UserMinus, label: 'Leave unassigned',      desc: 'Assign them later from Lead Assignment' },
                      { key: 'agent', icon: UserCheck, label: 'One agent',             desc: 'Give every lead to a single agent' },
                      { key: 'team',  icon: Users,     label: 'A team',                desc: 'Spread across the team, lightest load first' },
                      { key: 'all',   icon: Shuffle,   label: 'All active agents',     desc: 'Round-robin across everyone who is active' },
                    ].map((o) => {
                      const Icon = o.icon;
                      const on = assignMode === o.key;
                      return (
                        <button
                          key={o.key}
                          type="button"
                          aria-pressed={on}
                          onClick={() => { setAssignMode(o.key); setAssignError(''); }}
                          className={`flex items-start gap-3 rounded-xl border-2 p-3 text-left transition-all ${on ? 'border-brand-magenta/50 bg-brand-magenta/[0.06] shadow-sm' : 'border-brand-lilac/70 bg-white hover:border-brand-magenta/30'}`}
                        >
                          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${on ? 'bg-gradient-to-br from-brand-magenta to-brand-purple text-white' : 'bg-brand-lilac/50 text-brand-magenta'}`}><Icon size={15} /></span>
                          <span className="min-w-0">
                            <span className="block text-xs font-bold text-brand-ink">{o.label}</span>
                            <span className="block text-[11px] leading-snug text-brand-ink/55">{o.desc}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {assignMode === 'agent' && (
                    <select value={assignAgentId} onChange={(e) => { setAssignAgentId(e.target.value); setAssignError(''); }} className="mt-3 w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20">
                      <option value="">Choose an agent…</option>
                      {agents.map((a) => <option key={a.id} value={a.id}>{a.name} · {baseLoad[a.id] || 0}/{a.capacity} open{a.status && a.status !== 'Active' ? ` · ${a.status}` : ''}</option>)}
                    </select>
                  )}
                  {assignMode === 'team' && (
                    <select value={assignTeam || teams[0] || ''} onChange={(e) => { setAssignTeam(e.target.value); setAssignError(''); }} className="mt-3 w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20">
                      {teams.length === 0 && <option value="">No teams available</option>}
                      {teams.map((t) => <option key={t} value={t}>{t} · {agents.filter((a) => a.team === t).length} agents</option>)}
                    </select>
                  )}
                  {assignMode === 'all' && (
                    <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-brand-ink/60">
                      Active agents:
                      {agents.filter((a) => a.status === 'Active').map((a) => (
                        <span key={a.id} className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES[agentStatusTone(a.status)]}`}>{a.name}</span>
                      ))}
                      {agents.filter((a) => a.status === 'Active').length === 0 && <span className="font-semibold text-rose-600">none</span>}
                    </p>
                  )}
                </div>

                <label className="block max-w-sm">
                  <span className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">Source for rows without one</span>
                  <input
                    value={defaultSource}
                    onChange={(e) => setDefaultSource(e.target.value)}
                    className="w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                  />
                </label>

                {assignError && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-rose-600"><AlertCircle size={13} /> {assignError}</p>
                )}

                <div className="flex justify-between gap-2">
                  <button type="button" onClick={() => setStep('review')} className="rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40">Back</button>
                  <button
                    type="button"
                    onClick={runImport}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5"
                  >
                    <Upload size={13} /> Import {plan.toCreate.length + plan.toUpdate.length} lead{plan.toCreate.length + plan.toUpdate.length === 1 ? '' : 's'}
                  </button>
                </div>
              </div>
            )}

            {/* DONE */}
            {step === 'done' && result && (
              <div className="flex flex-col items-center gap-4 py-6 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                  <CheckCircle2 size={28} />
                </span>
                <div>
                  <h3 className="font-display text-lg font-semibold text-brand-ink">Import complete</h3>
                  <p className="text-xs text-brand-ink/50">{result.fileName}</p>
                </div>
                <div className="grid w-full max-w-2xl grid-cols-2 gap-3 sm:grid-cols-5">
                  <MiniMetric label="Imported" value={result.imported} tone="emerald" />
                  <MiniMetric label="Updated" value={result.updated} tone="blue" />
                  <MiniMetric label="Skipped" value={result.skipped} tone="amber" />
                  <MiniMetric label="Invalid" value={result.invalid} tone="rose" />
                  <MiniMetric label="Assigned" value={result.assigned} />
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {result.invalid > 0 && (
                    <button type="button" onClick={() => downloadErrorReport(result.errorRecords, 'import')} className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-100">
                      <Download size={12} /> Download error report
                    </button>
                  )}
                  <button type="button" onClick={() => setActiveView('history')} className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink hover:border-brand-magenta/40 hover:text-brand-magenta">
                    <History size={12} /> View history
                  </button>
                  <button type="button" onClick={resetImport} className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5">
                    <Upload size={12} /> Import another file
                  </button>
                </div>
              </div>
            )}
          </Panel>
        )}

        {/* ============ HISTORY ============ */}
        {activeView === 'history' && (
          <Panel title="Import History" subtitle={`${filteredHistory.length} record${filteredHistory.length === 1 ? '' : 's'}`} icon={History}>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
                <input
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search file name, person or details"
                  className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                />
              </div>
              <SelectBox icon={Activity} value={historyType} onChange={setHistoryType} label="Type">
                <option value="all">All activity</option>
                {Object.keys(HISTORY_TYPES).map((t) => <option key={t} value={t}>{t}s</option>)}
              </SelectBox>
            </div>

            {filteredHistory.length === 0 ? (
              <EmptyState
                icon={History}
                message={history.length === 0 ? 'No import or export activity yet' : 'No records match your filters'}
                hint="Every import, export and duplicate merge is recorded here with who did it and when."
              />
            ) : (
              <>
                <div className="space-y-2">
                  {historyRows.map((h) => (
                    <HistoryRow
                      key={h.id}
                      entry={h}
                      open={openHistoryId === h.id}
                      onToggle={() => setOpenHistoryId((cur) => (cur === h.id ? null : h.id))}
                      onErrors={() => downloadCsv(`${String(h.fileName).replace(/\.[^.]+$/, '')}-errors.csv`, ['Row', 'Name', 'Phone', 'Email', 'Issues'], h.errors.map((e) => [e.row, e.name, e.phone, e.email, e.issues]))}
                    />
                  ))}
                </div>
                <Pager page={safeHistoryPage} totalPages={historyPages} setPage={setHistoryPage} start={historyStart} end={historyEnd} total={filteredHistory.length} noun="records" />
              </>
            )}
          </Panel>
        )}

        {/* ============ EXPORT ============ */}
        {activeView === 'export' && (
          <Panel
            title="Export Leads"
            subtitle="Choose filters and columns, then download"
            icon={Download}
            action={exportFiltersActive ? (
              <button type="button" onClick={() => setEf(EXPORT_DEFAULTS)} className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-magenta hover:bg-brand-magenta/10">
                <X size={12} /> Clear filters
              </button>
            ) : null}
          >
            <div className="space-y-5">
              <div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">1 · Filters</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <FieldWrap label="Created from" icon={Calendar}>
                    <input type="date" value={ef.from} max={ef.to || undefined} onChange={(e) => filtersChanged({ from: e.target.value })} className={FIELD_CLS} />
                  </FieldWrap>
                  <FieldWrap label="Created to" icon={Calendar}>
                    <input type="date" value={ef.to} min={ef.from || undefined} onChange={(e) => filtersChanged({ to: e.target.value })} className={FIELD_CLS} />
                  </FieldWrap>
                  <FieldWrap label="Source" icon={Globe}>
                    <select value={ef.source} onChange={(e) => filtersChanged({ source: e.target.value })} className={FIELD_CLS}>
                      <option value="all">All sources</option>
                      {filterOptions.sources.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </FieldWrap>
                  <FieldWrap label="Status" icon={Activity}>
                    <select value={ef.status} onChange={(e) => filtersChanged({ status: e.target.value })} className={FIELD_CLS}>
                      <option value="all">All statuses</option>
                      {ALL_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </FieldWrap>
                  <FieldWrap label="Agent" icon={UserCheck}>
                    <select value={ef.agent} onChange={(e) => filtersChanged({ agent: e.target.value })} className={FIELD_CLS}>
                      <option value="all">All agents</option>
                      <option value="none">Unassigned</option>
                      {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </FieldWrap>
                  <FieldWrap label="Team" icon={Users}>
                    <select value={ef.team} onChange={(e) => filtersChanged({ team: e.target.value })} className={FIELD_CLS}>
                      <option value="all">All teams</option>
                      {teams.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </FieldWrap>
                  <FieldWrap label="Campaign" icon={Megaphone}>
                    <select value={ef.campaign} onChange={(e) => filtersChanged({ campaign: e.target.value })} className={FIELD_CLS}>
                      <option value="all">All campaigns</option>
                      {filterOptions.campaigns.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </FieldWrap>
                  <FieldWrap label="Category" icon={Tag}>
                    <select value={ef.category} onChange={(e) => filtersChanged({ category: e.target.value })} className={FIELD_CLS}>
                      <option value="all">All categories</option>
                      {filterOptions.categories.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </FieldWrap>
                  <FieldWrap label="Stage" icon={Layers}>
                    <select value={ef.stage} onChange={(e) => filtersChanged({ stage: e.target.value })} className={FIELD_CLS}>
                      <option value="all">All stages</option>
                      {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </FieldWrap>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">2 · Columns ({activeExportCols.length})</p>
                  <button
                    type="button"
                    onClick={() => setExportCols(exportCols.size === EXPORT_COLUMNS.length ? new Set() : new Set(EXPORT_COLUMNS.map((c) => c.key)))}
                    className="text-xs font-semibold text-brand-magenta hover:underline"
                  >
                    {exportCols.size === EXPORT_COLUMNS.length ? 'Clear all' : 'Select all'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EXPORT_COLUMNS.map((c) => {
                    const on = exportCols.has(c.key);
                    return (
                      <button
                        key={c.key}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleCol(c.key)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-all ${on ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/60 hover:bg-brand-lilac/30'}`}
                      >
                        {on && <CheckCircle2 size={11} />} {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">3 · Preview</p>
                {exportLeads.length === 0 ? (
                  <EmptyState icon={Search} message="No leads match these filters" hint="Widen the filters to include more leads." compact />
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-brand-lilac/70 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-brand-lilac/70 bg-gradient-to-r from-brand-mist/70 to-transparent font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
                          {activeExportCols.map((c) => <th key={c.key} className="whitespace-nowrap px-4 py-3 font-medium">{c.label}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {exportLeads.slice(0, 5).map((l) => (
                          <tr key={l.id} className="border-b border-brand-lilac/50 last:border-b-0">
                            {activeExportCols.map((c) => <td key={c.key} className="whitespace-nowrap px-4 py-2.5 text-brand-ink/80">{c.get(l) || '—'}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-lilac bg-white px-4 py-3 shadow-[0_4px_16px_-8px_rgba(139,47,214,0.15)]">
                <p className="text-xs text-brand-ink/60">
                  <span className="font-bold text-brand-magenta">{exportLeads.length}</span> of {leads.length} lead{leads.length === 1 ? '' : 's'} will be exported
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex rounded-full border border-brand-lilac bg-white p-0.5">
                    {[{ k: 'csv', label: 'CSV', icon: FileText }, { k: 'xlsx', label: 'Excel', icon: FileSpreadsheet }].map((f) => {
                      const Icon = f.icon;
                      return (
                        <button
                          key={f.k}
                          type="button"
                          aria-pressed={exportFormat === f.k}
                          onClick={() => setExportFormat(f.k)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${exportFormat === f.k ? 'bg-gradient-to-r from-brand-magenta to-brand-purple text-white shadow-sm' : 'text-brand-ink/60 hover:text-brand-magenta'}`}
                        >
                          <Icon size={12} /> {f.label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={runExport}
                    disabled={exporting || exportLeads.length === 0 || activeExportCols.length === 0}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-5 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
                  >
                    <Download size={13} /> {exporting ? 'Exporting…' : 'Export leads'}
                  </button>
                </div>
              </div>
            </div>
          </Panel>
        )}

        {/* ============ DUPLICATES ============ */}
        {activeView === 'duplicates' && (
          <div className="space-y-5">
            <Panel title="Check a Contact" subtitle="See whether a phone number or email is already in your database" icon={ShieldCheck}>
              <div className="relative max-w-md">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-ink/40" />
                <input
                  value={checkQuery}
                  onChange={(e) => setCheckQuery(e.target.value)}
                  placeholder="Type a phone number or email"
                  className="w-full rounded-full border border-brand-lilac bg-white py-2 pl-9 pr-3 text-xs text-brand-ink placeholder:text-brand-ink/40 focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20"
                />
              </div>
              {checkMatches && (
                <div className="mt-3">
                  {checkMatches.invalid ? (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-600"><AlertCircle size={13} /> Enter a full phone number (7+ digits) or a valid email.</p>
                  ) : checkMatches.rows.length === 0 ? (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600"><CheckCircle2 size={13} /> Not found — safe to add.</p>
                  ) : (
                    <div className="space-y-1.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-600"><AlertCircle size={13} /> {checkMatches.rows.length} existing lead{checkMatches.rows.length === 1 ? '' : 's'} found</p>
                      {checkMatches.rows.map((l) => <DupLeadRow key={l.id} lead={l} />)}
                    </div>
                  )}
                </div>
              )}
            </Panel>

            <Panel
              title="Duplicate Leads"
              subtitle={`${dupGroups.length} group${dupGroups.length === 1 ? '' : 's'} · ${extraRecords} extra record${extraRecords === 1 ? '' : 's'}`}
              icon={Copy}
              action={dupGroups.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setConfirmMerge('all')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-brand-magenta to-brand-purple px-4 py-2 text-xs font-semibold text-white shadow-[0_4px_14px_-4px_rgba(227,28,121,0.5)] transition-all hover:-translate-y-0.5"
                >
                  <GitMerge size={13} /> Merge all
                </button>
              ) : null}
            >
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-brand-ink/60">Match on</span>
                {[{ k: 'either', label: 'Phone or email' }, { k: 'phone', label: 'Phone' }, { k: 'email', label: 'Email' }].map((o) => (
                  <button
                    key={o.k}
                    type="button"
                    aria-pressed={matchOn === o.k}
                    onClick={() => setMatchOn(o.k)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all ${matchOn === o.k ? 'border-brand-magenta bg-brand-magenta/10 text-brand-magenta' : 'border-brand-lilac text-brand-ink/60 hover:bg-brand-lilac/30'}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>

              {dupGroups.length === 0 ? (
                <EmptyState icon={ShieldCheck} message="No duplicates found" hint="Every lead has a unique phone number and email." />
              ) : (
                <div className="space-y-3">
                  {dupGroups.slice(0, groupLimit).map((g, gi) => (
                    <div key={g.map((l) => l.id).join('|')} className="overflow-hidden rounded-xl border-2 border-brand-lilac/70 bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-lilac/60 bg-gradient-to-r from-brand-mist/60 to-transparent px-4 py-2.5">
                        <p className="flex items-center gap-2 text-xs font-semibold text-brand-ink">
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${TONES.amber}`}>{g.length} records</span>
                          <span className="text-brand-ink/60">{leadPhone(g[0]) || leadEmail(g[0])}</span>
                        </p>
                        <button type="button" onClick={() => setConfirmMerge(gi)} className="inline-flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-3 py-1.5 text-[11px] font-semibold text-brand-purple hover:border-brand-magenta/40 hover:text-brand-magenta">
                          <GitMerge size={12} /> Merge group
                        </button>
                      </div>
                      <div className="space-y-1.5 p-3">
                        {g.map((l) => <DupLeadRow key={l.id} lead={l} />)}
                      </div>
                    </div>
                  ))}
                  {dupGroups.length > groupLimit && (
                    <button
                      type="button"
                      onClick={() => setGroupLimit((n) => n + GROUPS_PAGE)}
                      className="mx-auto flex items-center gap-1.5 rounded-full border border-brand-lilac bg-white px-4 py-2 text-xs font-semibold text-brand-ink/70 hover:border-brand-magenta/40 hover:text-brand-magenta"
                    >
                      <ChevronDown size={13} /> Show {Math.min(GROUPS_PAGE, dupGroups.length - groupLimit)} more groups
                    </button>
                  )}
                  <p className="text-[11px] text-brand-ink/50">
                    Merging keeps the oldest record, fills any blank details from the others, keeps all notes and removes the extra copies.
                  </p>
                </div>
              )}
            </Panel>
          </div>
        )}

        {confirmMerge !== null && (
          <ConfirmDialog
            title={confirmMerge === 'all' ? `Merge ${dupGroups.length} duplicate group${dupGroups.length === 1 ? '' : 's'}?` : 'Merge this group?'}
            message={
              confirmMerge === 'all'
                ? `${extraRecords} extra record${extraRecords === 1 ? '' : 's'} will be removed. The oldest lead in each group is kept and filled in from the others. This is recorded in the history.`
                : 'The oldest lead is kept and filled in from the others; the extra copies are removed. This is recorded in the history.'
            }
            confirmLabel="Merge"
            onCancel={() => setConfirmMerge(null)}
            onConfirm={() => {
              mergeGroups(confirmMerge === 'all' ? dupGroups : [dupGroups[confirmMerge]].filter(Boolean));
              setConfirmMerge(null);
            }}
          />
        )}

        {toast && <Toast message={toast.msg} type={toast.type} />}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   PAGE-SPECIFIC PIECES
   ═══════════════════════════════════════════════════════════════ */
const FIELD_CLS = 'w-full rounded-xl border border-brand-lilac bg-white px-3 py-2.5 text-sm text-brand-ink focus:border-brand-magenta/50 focus:outline-none focus:ring-2 focus:ring-brand-magenta/20';

function FieldWrap({ label, icon: Icon, children }) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-brand-ink/50">
        {Icon && <Icon size={11} className="text-brand-magenta" />} {label}
      </span>
      {children}
    </label>
  );
}

function FileChip({ name, size, rows }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-brand-lilac/70 bg-brand-mist/40 p-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-magenta to-brand-purple text-white shadow-sm">
        <FileSpreadsheet size={17} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-brand-ink">{name}</p>
        <p className="font-mono text-[10px] text-brand-ink/50">{formatBytes(size)} · {rows.toLocaleString('en-IN')} lead row{rows === 1 ? '' : 's'}</p>
      </div>
    </div>
  );
}

function MiniMetric({ label, value, tone }) {
  const cls = tone ? `${TONES[tone]} ring-1` : 'bg-white border border-brand-lilac/60 text-brand-ink';
  return (
    <div className={`rounded-xl px-3 py-2.5 text-center ${cls}`}>
      <p className="font-display text-lg font-bold tabular-nums">{value}</p>
      <p className="font-mono text-[9px] uppercase tracking-wide opacity-70">{label}</p>
    </div>
  );
}

function DupLeadRow({ lead: l }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-brand-lilac/60 bg-white px-3 py-2">
      <Avatar name={l.name} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-brand-ink">{l.name || 'Unnamed lead'}</p>
        <p className="truncate text-[11px] text-brand-ink/50">{leadPhone(l) || '—'}{leadEmail(l) ? ` · ${leadEmail(l)}` : ''}</p>
      </div>
      <span className="hidden shrink-0 text-[11px] text-brand-ink/50 sm:inline">{leadSource(l)}</span>
      <span className="hidden shrink-0 text-[11px] text-brand-ink/50 md:inline">{formatDate(leadDate(l))}</span>
      <span className="hidden shrink-0 text-[11px] font-semibold text-brand-ink/70 md:inline">{isAssigned(l) ? l.assignedAgent : 'Unassigned'}</span>
      <span className={`inline-flex h-6 w-20 shrink-0 items-center justify-center rounded-full text-[9px] font-bold uppercase ring-1 ${TONES[STATUS_TONES[l.status] || 'slate']}`}>{l.status || 'Fresh'}</span>
    </div>
  );
}

function HistoryRow({ entry: h, open, onToggle, onErrors }) {
  const meta = HISTORY_TYPES[h.type] || HISTORY_TYPES.Import;
  const Icon = meta.icon;
  const s = h.stats || {};
  const headline =
    h.type === 'Import' ? `${s.imported ?? 0} imported · ${s.updated ?? 0} updated · ${s.skipped ?? 0} skipped · ${s.invalid ?? 0} invalid`
    : h.type === 'Export' ? `${s.rows ?? 0} leads · ${s.columns ?? 0} columns`
    : `${s.groups ?? 0} group${s.groups === 1 ? '' : 's'} merged · ${s.removed ?? 0} removed`;

  return (
    <div className="rounded-xl border-2 border-brand-lilac/70 bg-white transition-all hover:border-brand-magenta/30 hover:shadow-md">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left sm:flex-nowrap">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${TONES[meta.tone]}`}><Icon size={16} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-sm font-semibold text-brand-ink">{h.fileName}</p>
            <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ring-1 ${TONES[meta.tone]}`}>{h.type}</span>
          </div>
          <p className="truncate text-xs text-brand-ink/60">{headline}</p>
        </div>
        <div className="shrink-0 text-right text-[11px]">
          <p className="font-semibold text-brand-ink/70">by {h.by}</p>
          <p className="text-brand-ink/50">{formatDateTime(h.at)}</p>
        </div>
        <ChevronDown size={14} className={`shrink-0 text-brand-ink/40 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="space-y-3 border-t border-brand-lilac/60 bg-brand-mist/30 px-5 py-4">
          {h.detail && <p className="text-xs text-brand-ink/70">{h.detail}</p>}
          {h.type === 'Import' && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              <MiniMetric label="Rows" value={s.rows ?? 0} />
              <MiniMetric label="Imported" value={s.imported ?? 0} tone="emerald" />
              <MiniMetric label="Updated" value={s.updated ?? 0} tone="blue" />
              <MiniMetric label="Skipped" value={s.skipped ?? 0} tone="amber" />
              <MiniMetric label="Invalid" value={s.invalid ?? 0} tone="rose" />
              <MiniMetric label="Assigned" value={s.assigned ?? 0} />
            </div>
          )}
          {h.errors?.length > 0 && (
            <button type="button" onClick={onErrors} className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100">
              <Download size={12} /> Download error report ({h.errors.length})
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Avatar({ name, size = 'md' }) {
  const sizes = { sm: 'h-9 w-9 rounded-xl text-[11px]', md: 'h-12 w-12 rounded-xl text-sm' };
  return (
    <span className={`flex shrink-0 items-center justify-center bg-gradient-to-br from-brand-magenta to-brand-purple font-bold text-white shadow-sm ${sizes[size]}`}>
      {initials(name)}
    </span>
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
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-brand-purple">
            <GitMerge size={18} />
          </div>
          <h3 className="font-display text-base font-semibold text-brand-ink">{title}</h3>
        </div>
        <p className="mb-5 text-sm text-brand-ink/60">{message}</p>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="flex-1 rounded-xl border border-brand-lilac py-2.5 text-sm font-semibold text-brand-ink hover:bg-brand-lilac/40">Cancel</button>
          <button type="button" onClick={onConfirm} className="flex-1 rounded-xl bg-gradient-to-r from-brand-magenta to-brand-purple py-2.5 text-sm font-semibold text-white hover:brightness-110">{confirmLabel}</button>
        </div>
      </div>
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

const EmptyState = memo(function EmptyState({ icon: Icon = Import, message, hint, compact = false }) {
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