import { useState } from 'react';

export default function Settings({ current, onSave, onBack }) {
  const [claudeKey, setClaudeKey] = useState(current.claudeKey || '');

  function handleSave(e) {
    e.preventDefault();
    onSave({ claudeKey: claudeKey.trim() });
  }

  return (
    <div className="settings-page">
      <div className="settings-inner">
        <div className="settings-header">
          {onBack && <button className="btn-ghost" onClick={onBack}>← Back</button>}
          <h1>Settings</h1>
        </div>

        <form onSubmit={handleSave} className="settings-form">
          <section className="settings-section">
            <h2>Claude API</h2>
            <p className="hint">Powers the AI chat. Get a key at <strong>console.anthropic.com</strong></p>
            <label>
              API Key
              <input
                type="password"
                value={claudeKey}
                onChange={e => setClaudeKey(e.target.value)}
                placeholder="sk-ant-api03-…"
                autoComplete="off"
              />
            </label>
          </section>

          <button type="submit" className="btn-primary">Save</button>
        </form>
      </div>
    </div>
  );
}
