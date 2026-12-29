// User groups: who can do what. Each person has one group (people/{id}.group). Settings live in meta/groups and are edited by the Owner.
// The office app is open to groups with `office`; the crew app (routes, FLHAs, clock) to groups with `crew` (on for all by default), as long as the person has a PIN.
export const GROUPS = [
  { id: 'owner', name: 'Owner', crew: true, addresses: true, dispatch: true, reports: true, admin: true, office: true, limit: null, poAll: true, poBooks: true, poReceive: true, manage: true, assets: true, tickets: true, po: true, contracts: true, time: true, sforms: true, offOn: true },
  { id: 'cfo', name: 'CFO', crew: true, addresses: true, dispatch: true, reports: true, admin: true, office: true, limit: null, poAll: true, poBooks: true, poReceive: false, manage: false, assets: false, tickets: false, po: true, contracts: true, time: true, sforms: false, offOn: true },
  { id: 'office', name: 'Office Manager', crew: true, addresses: true, dispatch: true, reports: true, admin: true, office: true, limit: 5000, poAll: true, poBooks: true, poReceive: true, manage: false, assets: true, tickets: true, po: true, contracts: true, time: true, sforms: true, offOn: false },
  { id: 'ops', name: 'Operations Manager', crew: true, addresses: true, dispatch: true, reports: true, admin: true, office: true, limit: 5000, poAll: true, poBooks: false, poReceive: true, manage: false, assets: true, tickets: true, po: true, contracts: false, time: 'approve', sforms: true, offOn: false },
  { id: 'shop', name: 'Shop Foreman', crew: true, addresses: true, dispatch: false, reports: false, admin: false, office: false, limit: 500, poAll: true, poBooks: false, poReceive: true, manage: false, assets: true, tickets: true, po: true, contracts: false, time: false, sforms: false, offOn: false },
  { id: 'mech', name: 'Mechanic', crew: true, addresses: true, dispatch: false, reports: false, admin: false, office: false, limit: 0, poAll: false, poBooks: false, poReceive: false, manage: false, assets: true, tickets: false, po: false, contracts: false, time: false, sforms: false, offOn: false },
  { id: 'safety', name: 'Safety', crew: true, addresses: true, dispatch: false, reports: false, admin: false, office: true, limit: 0, poAll: false, poBooks: false, poReceive: false, manage: false, assets: false, tickets: false, po: true, contracts: false, time: false, sforms: true, offOn: false },
  { id: 'crew', name: 'Crew', crew: true, addresses: false, dispatch: false, reports: false, admin: false, office: false, limit: 0, poAll: false, poBooks: false, poReceive: false, manage: false, assets: false, tickets: false, po: false, contracts: false, time: false, sforms: false, offOn: false }
];
// What each setting means (shown in the Groups card).
export const GROUP_FLAGS = [['crew', 'Crew app'], ['office', 'Office app'], ['addresses', 'Address Book'], ['dispatch', 'Dispatch & Jobs'], ['reports', 'Reports Centre'], ['admin', 'Admin (employees, import & backup)'], ['offOn', 'Turn people off / on'], ['po', 'Purchasing'], ['contracts', 'Contracts & billing'], ['time', 'Time tab (timesheets)'], ['poAll', 'Sees all POs'], ['poReceive', 'PO Orders Received'], ['poBooks', 'Marks POs entered in QuickBooks'], ['assets', 'Assets & work orders'], ['tickets', 'Edits field tickets'], ['sforms', 'Safety forms'], ['manage', 'Changes groups']];
export function groupsCfg(m) {
  return GROUPS.map(g => { const o = (m && m.groups && m.groups[g.id]) || {}; return { ...g, ...o, id: g.id }; });
}
export const groupId = p => (p && p.group) || (p && p.role === 'admin' ? 'office' : 'crew');
// Extra switches on one person (people/{id}.extra), on top of their group: shop = work orders and shop time (mechanics who are crew).
export const groupOf = (cfg, p) => (g => p && p.extra && p.extra.shop && !g.assets ? { ...g, assets: true } : g)(cfg.find(g => g.id === groupId(p)) || cfg[cfg.length - 1]);
// Approval limit in dollars: null = no limit, 0 = can't approve.
export const canApprove = (cfg, p, amount) => { const g = groupOf(cfg, p); return g.limit == null || (g.limit > 0 && amount <= g.limit + 0.005); };
export const limitTxt = l => l == null ? 'No limit' : l > 0 ? '$' + Number(l).toLocaleString() : 'Can’t approve';

/* ---------- Modules not yet turned on for staff ----------
   A module that isn't "launched" (meta/groups.launched[mod]) is only visible to the Owner (Jody), so it can be tried on real data
   first. Once launched, each group's own setting decides. */
export const MODULES = [['po', 'Purchasing (POs)'], ['assets', 'Assets, work orders & pre-use inspections'], ['contracts', 'Contracts & billing'], ['time', 'Time tab (timesheets)'], ['tickets', 'Editing field tickets'], ['sforms', 'Safety forms (office)']];
export const isOwner = p => !!p && (groupId(p) === 'owner' || /^jody\b/i.test((p.name || '').trim()));
export const launchedOf = m => ({ ...((m && m.launched) || {}) });
// People who can look at every office module before it's turned on for them, without changing anything (Settings → Groups & access).
// Until the Owner saves that list, Ryan, Dianna and Art preview.
export const PREVIEW_DEFAULT = /^(ryan|dianna|art)\b/i;
export const isPreview = (m, p) => !!p && !isOwner(p) && (m && Array.isArray(m.preview) ? m.preview.includes(p.id) : PREVIEW_DEFAULT.test((p.name || '').trim()));
let PV = false; export const setPv = v => { PV = !!v; }; export const pvMe = () => PV;
// Modules a group can have Off, View (look but not change) or Edit. Stored in the group as false / 'view' / true.
// The Time tab also has Approve: see everything, give the first-level (Operations) OK on timesheets, change nothing else.
export const LEVEL_MODS = ['dispatch', 'po', 'contracts', 'time', 'assets', 'sforms'];
// Office-app areas that are always on (no launch step); each group decides who sees them.
export const OFFICE_MODS = ['addresses', 'dispatch', 'reports', 'admin'];
export const levelOf = (m, cfg, p, mod) => !p ? '' : isOwner(p) ? 'edit' : !(OFFICE_MODS.includes(mod) || launchedOf(m)[mod]) ? '' : (v => (v === 'view' || v === 'approve') && mod !== 'addresses' ? v : v ? 'edit' : '')(groupOf(cfg, p)[mod]);
// The crew app and field-ticket editing need Edit; the office app shows a module for View too (viewAlso) and blocks saving there.
export const canUse = (m, cfg, p, mod, viewAlso = false) => viewAlso ? !!levelOf(m, cfg, p, mod) : levelOf(m, cfg, p, mod) === 'edit';
