import { adminClient } from '../admin/api';

export interface RsvpData {
  guest_name: string;
  attendance: 'attending' | 'declined';
  adult_count: number;
  child_count: number;
  high_chair_count: number;
  dietary_notes: string;
  invitation_type: 'digital' | 'paper' | 'none';
  contact_info: string | null;
  mailing_address: string | null;
  relationship_group: string | null;
  notes: string | null;
}

export interface RsvpRecord extends Omit<RsvpData, 'attendance'> {
  id: number;
  attendance: RsvpData['attendance'] | 'tentative';
  updated_at: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isRsvpRecord(value: unknown): value is RsvpRecord {
  return isRecord(value)
    && typeof value.id === 'number'
    && typeof value.guest_name === 'string'
    && (value.attendance === 'attending' || value.attendance === 'declined' || value.attendance === 'tentative')
    && typeof value.adult_count === 'number'
    && typeof value.child_count === 'number'
    && typeof value.high_chair_count === 'number'
    && typeof value.dietary_notes === 'string'
    && (value.invitation_type === 'digital' || value.invitation_type === 'paper' || value.invitation_type === 'none')
    && isNullableString(value.contact_info)
    && isNullableString(value.mailing_address)
    && isNullableString(value.relationship_group)
    && isNullableString(value.notes)
    && typeof value.updated_at === 'string';
}

export async function listRecords(offset: number, limit: number, signal: AbortSignal): Promise<RsvpRecord[]> {
  const { data } = await adminClient.get<unknown>('/api/rsvp/records', { params: { offset, limit }, signal });
  if (!Array.isArray(data) || !data.every(isRsvpRecord)) {
    throw new Error('後端回傳的賓客資料格式不正確。');
  }
  return data;
}

export async function getRecord(id: number): Promise<RsvpRecord> {
  const { data } = await adminClient.get<unknown>(`/api/rsvp/records/${id}`);
  if (!isRsvpRecord(data) || data.id !== id) {
    throw new Error('後端回傳的賓客資料格式不正確。');
  }
  return data;
}

function checkResult(data: unknown, status: string, id?: number): void {
  if (!isRecord(data) || data.status !== status || typeof data.record_id !== 'number' || (id !== undefined && data.record_id !== id)) {
    throw new Error('無法確認操作結果，請重新查詢後再操作。');
  }
}

export async function createRecord(record: RsvpData): Promise<void> {
  const { data } = await adminClient.post<unknown>('/api/rsvp/records', record);
  checkResult(data, 'created');
}

export async function updateRecord(id: number, record: RsvpData): Promise<void> {
  const { data } = await adminClient.put<unknown>(`/api/rsvp/records/${id}`, record);
  checkResult(data, 'updated', id);
}

export async function deleteRecord(id: number): Promise<void> {
  const { data } = await adminClient.delete<unknown>(`/api/rsvp/records/${id}`);
  checkResult(data, 'deleted', id);
}
