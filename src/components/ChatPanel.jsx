import { useState, useRef, useEffect } from 'react';
import { sendChatMessage } from '../services/claude.js';
import { appendChatLog } from '../services/storage.js';
import { useSpeech } from '../hooks/useSpeech.js';

// Simple markdown renderer — bold, italic, bullet lists with reply buttons
function MsgContent({ text, onReply }) {
  const elements = [];
  let bulletCounter = 0;

  const blocks = text.split(/\n{2,}/);

  blocks.forEach((block, bi) => {
    const lines = block.split('\n');
    const isList = lines.every(l => l.match(/^[-*]\s/) || l.trim() === '');

    if (isList) {
      const items = lines.filter(l => l.match(/^[-*]\s/));
      elements.push(
        <ul key={bi} className="chat-list">
          {items.map((item, ii) => {
            bulletCounter += 1;
            const num = bulletCounter;
            const content = renderInline(item.replace(/^[-*]\s/, ''));
            return (
              <li key={ii} className="chat-list-item">
                <span className="chat-list-num">{num}</span>
                <span className="chat-list-text">{content}</span>
                {onReply && (
                  <button
                    className="chat-reply-btn"
                    onClick={() => onReply(num, item.replace(/^[-*]\s/, '').replace(/\*\*/g, '').replace(/\*/g, '').trim())}
                    title="Reply to this point"
                  >
                    ↩
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      );
    } else {
      elements.push(
        <p key={bi} className="chat-para">{renderInline(block)}</p>
      );
    }
  });

  return <>{elements}</>;
}

function renderInline(text) {
  // Split on **bold** and *italic*
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

const COMPACT_THRESHOLD = 20; // auto-compact when history exceeds this many messages
const KEEP_RECENT = 6;        // always keep this many recent messages after compaction

export default function ChatPanel({ song, apiKey, folder, chatHistory, onChatUpdate }) {
  const [messages, setMessages] = useState(() =>
    (chatHistory || []).map(m => ({ role: m.role, content: m.content }))
  );
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [compacting, setCompacting] = useState(false);
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);
  const { isListening, interimText, error: voiceError, clearError: clearVoiceError, supported, start, stop } = useSpeech();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Explicitly sync messages to song state — called whenever messages are updated
  function syncMessages(msgs) {
    setMessages(msgs);
    onChatUpdate?.(msgs.map(m => ({ role: m.role, content: m.content, ts: Date.now() })));
  }

  async function compactHistory(currentMessages) {
    if (currentMessages.length <= KEEP_RECENT) return;
    setCompacting(true);
    const toSummarise = currentMessages.slice(0, -KEEP_RECENT);
    const recent = currentMessages.slice(-KEEP_RECENT);
    try {
      const summaryPrompt = [
        ...toSummarise,
        { role: 'user', content: `Summarise our conversation so far in 3–5 concise bullet points — key feedback given, ideas discussed, decisions made about the song. Be brief.` },
      ];
      const summary = await sendChatMessage(apiKey, summaryPrompt, song);
      const compacted = [
        { role: 'user',      content: '📝 [Earlier conversation compacted]' },
        { role: 'assistant', content: `**Session summary:**\n${summary}` },
        ...recent,
      ];
      syncMessages(compacted);
    } catch {
      // If compaction fails, just keep going — don't lose messages
    } finally {
      setCompacting(false);
    }
  }

  // Auto-compact when history gets long
  useEffect(() => {
    if (messages.length >= COMPACT_THRESHOLD && !compacting && !sending && apiKey) {
      compactHistory(messages);
    }
  }, [messages.length]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(text) {
    const userText = text.trim();
    if (!userText || sending) return;

    setInput('');
    setError(null);

    const withUser = [...messages, { role: 'user', content: userText }];
    syncMessages(withUser);
    setSending(true);

    try {
      if (folder) appendChatLog(folder, song.id, 'user', userText).catch(() => {});
      const reply = await sendChatMessage(apiKey, withUser, song);
      const withReply = [...withUser, { role: 'assistant', content: reply }];
      syncMessages(withReply);
      if (folder) appendChatLog(folder, song.id, 'assistant', reply).catch(() => {});
    } catch (e) {
      const msg = e.message?.toLowerCase().includes('api key') || e.message?.toLowerCase().includes('x-api-key')
        ? 'Invalid API key — re-enter it in Settings (⚙)'
        : e.message;
      setError(msg);
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  }

  function handleReply(num, snippet) {
    const prefix = `Re [${num}] "${snippet.slice(0, 40)}${snippet.length > 40 ? '…' : ''}": `;
    setInput(prefix);
    textareaRef.current?.focus();
  }

  function toggleVoice() {
    if (isListening) {
      stop();
    } else {
      start(transcript => {
        setInput(prev => (prev ? prev + ' ' + transcript : transcript));
      }, { continuous: true });
    }
  }

  if (!apiKey) {
    return (
      <div className="chat-panel chat-disabled">
        <p>Add your Claude API key in Settings to enable AI chat.</p>
      </div>
    );
  }

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <span>Chat</span>
        <div className="chat-header-actions">
          {compacting && <span className="chat-compacting">compacting…</span>}
          {messages.length >= 10 && !compacting && (
            <button className="btn-micro" onClick={() => compactHistory(messages)} title="Summarise older messages to save tokens">
              compact
            </button>
          )}
          {messages.length > 0 && (
            <button className="btn-micro" onClick={() => syncMessages([])}>clear</button>
          )}
        </div>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <p className="chat-hint">
            Ask anything about the song — suggest a line, rewrite a chord, check the structure…
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg chat-msg--${m.role}`}>
            <div className="chat-msg-content">
              {m.role === 'assistant'
                ? <MsgContent text={m.content} onReply={handleReply} />
                : m.content}
            </div>
          </div>
        ))}
        {sending && (
          <div className="chat-msg chat-msg--assistant">
            <div className="chat-msg-content chat-thinking">…</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && <div className="error-banner">{error}</div>}
      {voiceError && (
        <div className="error-banner error-banner--dismissible">
          🎤 {voiceError}
          <button className="btn-micro" onClick={clearVoiceError}>×</button>
        </div>
      )}

      {isListening && interimText && (
        <div className="voice-interim">{interimText}</div>
      )}

      <div className="chat-input-row">
        {supported && (
          <button
            className={`btn-voice ${isListening ? 'btn-voice--active' : ''}`}
            onClick={toggleVoice}
            title={isListening ? 'Stop listening' : 'Speak'}
          >
            {isListening ? '⏹' : '🎤'}
          </button>
        )}
        <textarea
          ref={textareaRef}
          className="chat-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about the song… (Enter to send)"
          rows={2}
          disabled={sending}
        />
        <button
          className="btn-send"
          onClick={() => send(input)}
          disabled={sending || !input.trim()}
        >
          Send
        </button>
      </div>
    </div>
  );
}
