import { describe, expect, it } from 'vitest';
import {
  DEFAULT_AUDIT_URL_STATE,
  parseAuditUrlState,
  serializeAuditUrlState,
} from './auditUrlState';

describe('admin audit URL state', () => {
  it('parses combined event, date, and pagination filters', () => {
    expect(parseAuditUrlState('?action=transaction.send&severity=warning&status=failure&search=timeout&startDate=2026-11-01&endDate=2026-11-25&page=3&limit=50')).toEqual({
      action: 'transaction.send',
      severity: 'warning',
      status: 'failure',
      search: 'timeout',
      startDate: '2026-11-01',
      endDate: '2026-11-25',
      page: 3,
      limit: 50,
    });
  });

  it('ignores malformed dates, unsupported actions, and invalid pagination values', () => {
    expect(parseAuditUrlState('?action=not.real&startDate=2026-02-31&endDate=nope&page=0&limit=999'))
      .toEqual(DEFAULT_AUDIT_URL_STATE);
  });

  it('serializes shareable filters and restores them unchanged', () => {
    const state = {
      action: 'admin.audit_view' as const,
      severity: 'error' as const,
      status: 'success' as const,
      search: 'audit event',
      startDate: '2026-10-01',
      endDate: '2026-10-31',
      page: 2,
      limit: 10,
    };

    expect(parseAuditUrlState(serializeAuditUrlState(state))).toEqual(state);
  });

  it('omits default values so clearing filters produces a clean URL', () => {
    expect(serializeAuditUrlState(DEFAULT_AUDIT_URL_STATE)).toBe('');
  });
});