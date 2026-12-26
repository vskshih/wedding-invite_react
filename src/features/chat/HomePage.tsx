import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert, Button, CircularProgress, TextField } from '@mui/material';
import axios from 'axios';
import { confirmDraft, sendMessage } from './api';
import type { ApprovalCard, ChatMessage } from './types';

const fieldLabels: Record<string, string> = {
  guest_name: '姓名',
  attendance: '出席意願',
  adult_count: '大人人數',
  child_count: '小孩人數',
  high_chair_count: '兒童椅數量',
  dietary_notes: '飲食需求',
  invitation_type: '喜帖形式',
  contact_info: '聯絡方式',
  mailing_address: '郵寄地址',
  relationship_group: '親友關係',
  notes: '備註',
};
const valueLabels: Record<string, string> = {
  attending: '出席',
  declined: '不克出席',
  digital: '電子喜帖',
  paper: '紙本喜帖',
  none: '不需要',
};

function createSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

interface DraftState {
  status: 'submitting' | 'confirmed' | 'processed' | 'error';
  error?: string;
}

function DraftCard({ card, state, onConfirm }: {
  card: ApprovalCard;
  state?: DraftState;
  onConfirm: (card: ApprovalCard) => void;
}) {
  const confirmed = state?.status === 'confirmed';
  const submitting = state?.status === 'submitting';
  const processed = state?.status === 'processed';

  return (
    <section className="draft-card" aria-label="出席資料草稿">
      <div className="draft-heading"><span>RSVP DRAFT</span><span>{confirmed ? '已確認' : processed ? '已處理' : '待確認'}</span></div>
      <h3>出席資料草稿</h3>
      <p>{card.summary_message}</p>
      <dl>
        {Object.entries(card.data).map(([key, value]) => (
          <div className="draft-row" key={key}>
            <dt>{fieldLabels[key] ?? key}</dt>
            <dd>{value == null || value === '' ? '未提供' : typeof value === 'string' ? (valueLabels[value] ?? value) : JSON.stringify(value)}</dd>
          </div>
        ))}
      </dl>
      {confirmed ? (
        <Alert severity="success">出席資料已確認送出，謝謝你的回覆！</Alert>
      ) : (
        <>
          <p className="draft-notice">請確認資料無誤後再送出。</p>
          {state?.error && <Alert severity="error" className="draft-error">{state.error}</Alert>}
          <Button
            type="button"
            variant="contained"
            disableElevation
            disabled={submitting || processed}
            onClick={() => onConfirm(card)}
            className="draft-confirm"
          >
            {submitting ? '送出中...' : '確認送出'}
          </Button>
        </>
      )}
    </section>
  );
}

export default function HomePage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [draftStates, setDraftStates] = useState<Record<string, DraftState>>({});
  const chatBodyRef = useRef<HTMLDivElement>(null);
  const sessionId = useRef<string | null>(null);
  const pendingDrafts = useRef(new Set<string>());

  useEffect(() => {
    const chatBody = chatBodyRef.current;
    if (chatBody) {
      chatBody.scrollTop = chatBody.scrollHeight;
    }
  }, [messages]);

  async function handleConfirm(card: ApprovalCard) {
    if (pendingDrafts.current.has(card.draft_id) || draftStates[card.draft_id]?.status === 'confirmed' || draftStates[card.draft_id]?.status === 'processed') return;

    pendingDrafts.current.add(card.draft_id);
    setDraftStates((previous) => ({ ...previous, [card.draft_id]: { status: 'submitting' } }));
    try {
      await confirmDraft(card);
      setDraftStates((previous) => ({ ...previous, [card.draft_id]: { status: 'confirmed' } }));
    } catch (caught) {
      const processed = axios.isAxiosError(caught) && caught.response?.status === 409;
      const message = processed
        ? '此草稿已處理，請向新人確認出席資料。'
        : axios.isAxiosError(caught) && caught.response?.status === 404
          ? '找不到此草稿，請重新與小管家確認資料。'
          : caught instanceof Error && !axios.isAxiosError(caught)
            ? caught.message
            : '確認送出失敗，資料可能已處理，請向新人確認後再試。';
      setDraftStates((previous) => ({
        ...previous,
        [card.draft_id]: { status: processed ? 'processed' : 'error', error: message },
      }));
    } finally {
      pendingDrafts.current.delete(card.draft_id);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = input.trim();
    if (!message || sending) return;

    setSending(true);
    setError('');
    try {
      sessionId.current ??= createSessionId();
      const response = await sendMessage({ session_id: sessionId.current, message });
      sessionId.current = response.session_id;
      setMessages((previous) => [
        ...previous,
        { role: 'user', text: message },
        { role: 'assistant', text: response.reply, card: response.card },
      ]);
      setInput('');
    } catch (caught) {
      if (axios.isAxiosError(caught)) {
        setError('連線失敗，請確認後端服務與 API 設定。訊息可能已被處理，重新送出前請留意。');
      } else {
        setError(caught instanceof Error ? caught.message : '發生未知錯誤，請稍後再試。');
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <div className="eyebrow"><span /> A LITTLE NOTE FOR YOU</div>
          <h1>因為有你，<br />這一天<span>更美好。</span></h1>
          <p>人生中重要的時刻，想邀請你一起分享。<br />讓我們從一段輕鬆的對話，開始這份期待。</p>
          <a className="hero-button" href="#conversation">填寫出席回覆 <span aria-hidden="true">↗</span></a>
        </div>
        {/* <div className="hero-art" aria-hidden="true">
          <div className="art-frame">
            <div className="art-sun" />
            <div className="art-flower flower-one">✳</div>
            <div className="art-flower flower-two">✳</div>
            <div className="art-flower flower-three">✳</div>
            <div className="art-stem stem-one" />
            <div className="art-stem stem-two" />
            <div className="art-caption">a day to<br /><em>remember.</em></div>
            <div className="art-bottom">TOGETHER IS A BEAUTIFUL PLACE TO BE</div>
          </div>
          <div className="art-tag">WITH LOVE <span>♡</span></div>
        </div> */}
        <div className="hero-index">01 / THE INVITATION</div>
      </section>

      <section className="story-section" aria-labelledby="story-title">
        <div className="story-heading">
          <div>
            <div className="eyebrow"><span /> OUR STORY</div>
            <h2 id="story-title">一起走到<span>這一天。</span></h2>
          </div>
          <p>從每一個相視而笑的瞬間，到牽手走向未來，想把這份喜悅與你分享。</p>
        </div>

        <div className="story-gallery">
          <figure className="story-photo story-photo-featured">
            <img
              src="/images/wedding/KING1554.jpg"
              alt="兩人在綠意環繞的石階邊相視牽手"
              width="1800"
              height="1200"
              loading="lazy"
              decoding="async"
            />
            <figcaption><span>01</span> ALWAYS BY YOUR SIDE</figcaption>
          </figure>
          <figure className="story-photo story-photo-adventure">
            <img
              src="/images/wedding/KING1711.jpg"
              alt="兩人在草地上牽手，開心地向前奔跑"
              width="1800"
              height="1200"
              loading="lazy"
              decoding="async"
            />
            <figcaption><span>02</span> A LITTLE ADVENTURE</figcaption>
          </figure>
          <figure className="story-photo story-photo-playful">
            <img
              src="/images/wedding/KING1589.jpg"
              alt="新娘走在石階前回頭微笑，新郎在後方比出愛心"
              width="1800"
              height="1200"
              loading="lazy"
              decoding="async"
            />
            <figcaption><span>03</span> JUST FOR FUN</figcaption>
          </figure>
          <figure className="story-photo story-photo-smiles">
            <img
              src="/images/wedding/KING1696.jpg"
              alt="兩人依偎在一起，露出燦爛笑容"
              width="1800"
              height="1200"
              loading="lazy"
              decoding="async"
            />
            <figcaption><span>04</span> CLOSE TO YOU</figcaption>
          </figure>
          <figure className="story-photo story-photo-promise">
            <img
              src="/images/wedding/KING1659.jpg"
              alt="兩人伸出手展示婚戒"
              width="1200"
              height="1800"
              loading="lazy"
              decoding="async"
            />
            <figcaption><span>05</span> OUR PROMISE</figcaption>
          </figure>
        </div>

        <div className="story-footer">
          <p><span aria-hidden="true">✳</span> 謝謝你，陪我們一起迎接這一天。</p>
          <a className="story-link" href="#conversation">回覆出席 <span aria-hidden="true">↗</span></a>
        </div>
      </section>

      <section className="conversation-section" id="conversation">
        <div className="section-intro">
          <div className="eyebrow"><span /> LET'S CHAT</div>
          <h2>和婚禮小管家<br /><span>聊聊吧。</span></h2>
          <p>不用填寫繁瑣的表格，告訴小管家你的出席安排，讓我們好好準備迎接你。</p>
          <div className="intro-note"><span>✳</span><p>可以聊聊出席人數、飲食需求，<br />或是想了解的婚宴資訊。</p></div>
        </div>

        <div className="chat-card">
          <div className="chat-header">
            <div className="avatar">✳</div>
            <div><strong>婚禮小管家</strong><small>WEDDING ASSISTANT</small></div>
            <span className="chat-header-heart" aria-hidden="true">♡</span>
          </div>
          <div ref={chatBodyRef} className="chat-body" aria-live="polite">
            <div className="date-label">A LITTLE CONVERSATION</div>
            <div className="message assistant-message">
              嗨，很高興見到你！<br />可以直接告訴我你的出席安排，我會陪你一步步完成回覆。
            </div>
            {messages.map((message, index) => (
              <div key={index} className={`message-group ${message.role}`}>
                <div className={`message ${message.role}-message`}>{message.text}</div>
                {message.card && <DraftCard card={message.card} state={draftStates[message.card.draft_id]} onConfirm={handleConfirm} />}
              </div>
            ))}
            {sending && <div className="typing"><CircularProgress size={14} /> 小管家正在回覆...</div>}
          </div>
          <form className="chat-form" onSubmit={handleSubmit}>
            {error && <Alert severity="error" className="chat-error">{error}</Alert>}
            <div className="input-row">
              <TextField
                fullWidth
                multiline
                maxRows={4}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="輸入訊息，告訴我們你的想法..."
                aria-label="輸入給婚禮小管家的訊息"
                disabled={sending}
                size="small"
              />
              <Button type="submit" variant="contained" disabled={sending || !input.trim()} disableElevation aria-label="送出訊息">↗</Button>
            </div>
            <p className="form-note">重新整理將開始新的問卷，尚未送出的內容不會保留 <span>♡</span></p>
          </form>
        </div>
      </section>
      <div className="closing"><span>THANK YOU FOR BEING PART OF OUR STORY</span><span>✳</span></div>
    </>
  );
}
