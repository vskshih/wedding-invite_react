export interface ApprovalCard {
  type: 'rsvp_approval_card';
  draft_id: string;
  summary_message: string;
  data: Record<string, unknown>;
}

export interface AgentChatRequest {
  session_id: string;
  message: string;
}

export interface AgentChatResponse {
  session_id: string;
  reply: string;
  card?: ApprovalCard | null;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  card?: ApprovalCard | null;
}
