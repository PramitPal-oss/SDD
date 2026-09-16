import { parseCreateTransferRequest } from './features/transfer-request/transfer-request.validator.js';
import { TransferRequestError } from './features/transfer-request/transfer-request.errors.js';

const validPayload = {
  proposedDepartmentId: '11111111-1111-1111-1111-111111111111',
  proposedLocationId: '22222222-2222-2222-2222-222222222222',
  proposedJobPositionId: '33333333-3333-3333-3333-333333333333',
  effectiveDate: '2999-10-01',
  reason: 'Career growth opportunity'
};

function fieldsOf(payload: unknown): string[] {
  try {
    parseCreateTransferRequest(payload);
    return [];
  } catch (error) {
    if (error instanceof TransferRequestError) return error.fieldErrors.map((detail) => detail.field);
    throw error;
  }
}

describe('employee-transfer-request.T04/T05 payload validation', () => {
  it('UT04 — accepts a valid request without a reason', () => {
    const { reason, ...withoutReason } = validPayload;
    expect(parseCreateTransferRequest(withoutReason).reason).toBeUndefined();
  });

  it('UT04 — accepts a valid request with a reason', () => {
    expect(parseCreateTransferRequest(validPayload).reason).toBe('Career growth opportunity');
  });

  it('UT05 — rejects a missing proposed department and identifies the field', () => {
    const { proposedDepartmentId, ...missingDepartment } = validPayload;
    expect(fieldsOf(missingDepartment)).toContain('proposedDepartmentId');
  });

  it('UT05 — rejects missing proposed location and job position', () => {
    const { proposedLocationId, ...noLocation } = validPayload;
    const { proposedJobPositionId, ...noJobPosition } = validPayload;
    expect(fieldsOf(noLocation)).toContain('proposedLocationId');
    expect(fieldsOf(noJobPosition)).toContain('proposedJobPositionId');
  });

  it('UT06 — rejects a missing effective date', () => {
    const { effectiveDate, ...missingDate } = validPayload;
    expect(fieldsOf(missingDate)).toContain('effectiveDate');
  });

  it('UT03 — rejects an effective date in the past', () => {
    expect(fieldsOf({ ...validPayload, effectiveDate: '2020-01-01' })).toContain('effectiveDate');
  });

  it('UT03 — accepts today as the effective date per BUS-RULE-007', () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(parseCreateTransferRequest({ ...validPayload, effectiveDate: today }).effectiveDate).toBe(today);
  });

  it('UT03 — rejects a malformed effective date', () => {
    expect(fieldsOf({ ...validPayload, effectiveDate: '01-10-2026' })).toContain('effectiveDate');
  });

  it('rejects a reason longer than the approved 1000-character limit', () => {
    expect(fieldsOf({ ...validPayload, reason: 'x'.repeat(1001) })).toContain('reason');
  });

  it('UT09 — ignores any client-supplied employee identity in the payload', () => {
    const parsed = parseCreateTransferRequest({ ...validPayload, employeeId: 'another-employee' }) as Record<string, unknown>;
    expect(parsed.employeeId).toBeUndefined();
  });

  it('rejects non-object payloads safely', () => {
    expect(() => parseCreateTransferRequest(null)).toThrow(TransferRequestError);
    expect(() => parseCreateTransferRequest('nope')).toThrow(TransferRequestError);
  });
});
