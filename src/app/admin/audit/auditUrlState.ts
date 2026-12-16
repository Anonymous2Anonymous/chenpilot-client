import type { AuditAction, AuditSeverity } from '@/types';

export interface AuditUrlState {
  action: AuditAction | '';
  severity: AuditSeverity | '';
  status: 'success' | 'failure' | 'pending' | '';
  search: string;
  startDate: string;
  endDate: string;
  page: number;
  limit: number;
}

export const DEFAULT_AUDIT_URL_STATE: AuditUrlState = {
  action: '',
  severity: '',
  status: '',
  search: '',
  startDate: '',
  endDate: '',
  page: 1,
  limit: 25,
};

const AUDIT_ACTIONS: AuditAction[] = [
  'user.login', 'user.logout', 'user.register', 'user.update_profile',
  'user.delete_account', 'user.password_change', 'user.email_verify', 'user.token_refresh',
  'transaction.create', 'transaction.send', 'transaction.receive', 'transaction.swap',
  'contact.create', 'contact.update', 'contact.delete', 'agent.query', 'agent.tool_execute',
  'auth.google_auth', 'admin.access', 'admin.audit_view', 'settings.update',
  'account.deploy', 'account.fund', 'liquidity.query',
];

const PAGE_LIMITS = [10, 25, 50, 100];
const AUDIT_SEVERITIES: AuditSeverity[] = ['info', 'warning', 'error', 'critical'];
const AUDIT_STATUSES = ['success', 'failure', 'pending'] as const;

function parseDate(value: string | null): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value
    ? ''
    : value;
}

export function parseAuditUrlState(search: string): AuditUrlState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const action = params.get('action') ?? '';
  const severity = params.get('severity') ?? '';
  const status = params.get('status') ?? '';
  const page = Number.parseInt(params.get('page') ?? '', 10);
  const limit = Number.parseInt(params.get('limit') ?? '', 10);

  return {
    action: AUDIT_ACTIONS.includes(action as AuditAction) ? action as AuditAction : '',
    severity: AUDIT_SEVERITIES.includes(severity as AuditSeverity) ? severity as AuditSeverity : '',
    status: AUDIT_STATUSES.includes(status as typeof AUDIT_STATUSES[number]) ? status as typeof AUDIT_STATUSES[number] : '',
    search: params.get('search')?.trim() ?? '',
    startDate: parseDate(params.get('startDate')),
    endDate: parseDate(params.get('endDate')),
    page: Number.isFinite(page) && page > 0 ? page : 1,
    limit: PAGE_LIMITS.includes(limit) ? limit : 25,
  };
}

export function serializeAuditUrlState(state: AuditUrlState): string {
  const params = new URLSearchParams();
  if (state.action) params.set('action', state.action);
  if (state.severity) params.set('severity', state.severity);
  if (state.status) params.set('status', state.status);
  if (state.search) params.set('search', state.search);
  if (state.startDate) params.set('startDate', state.startDate);
  if (state.endDate) params.set('endDate', state.endDate);
  if (state.page !== 1) params.set('page', String(state.page));
  if (state.limit !== 25) params.set('limit', String(state.limit));
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}