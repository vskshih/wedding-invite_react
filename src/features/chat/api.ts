import { apiClient } from '../../lib/apiClient';
import type { AgentChatRequest, AgentChatResponse, ApprovalCard } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isApprovalCard(value: unknown): value is ApprovalCard {
  return isRecord(value)
    && value.type === 'rsvp_approval_card'
    && typeof value.draft_id === 'string'
    && typeof value.summary_message === 'string'
    && isRecord(value.data);
}

export async function sendMessage(request: AgentChatRequest): Promise<AgentChatResponse> {
  const { data } = await apiClient.post<unknown>('/api/agent/chat', request);
  if (
    !isRecord(data)
    || typeof data.session_id !== 'string'
    || typeof data.reply !== 'string'
    || (data.card != null && !isApprovalCard(data.card))
  ) {
    throw new Error('後端回傳的資料格式不正確。');
  }
  return { session_id: data.session_id, reply: data.reply, card: data.card };
}

export async function confirmDraft(card: ApprovalCard): Promise<void> {
  const { data } = await apiClient.post<unknown>(
    `/api/rsvp/confirm/${encodeURIComponent(card.draft_id)}`,
    card.data,
  );
  if (!isRecord(data) || data.status !== 'confirmed') {
    throw new Error('無法確認送出結果，資料可能已處理，請向新人確認後再操作。');
  }
}
