import { useState } from 'react';
import { api } from '../api';
import { ErrorBox, Icon } from './ui';

// Inline exchange-request form. Props: receiver { _id, name },
// defaultOffered, defaultRequested (skill names), onDone()
export default function SendRequest({ receiver, defaultOffered = '', defaultRequested = '', onDone }) {
  const [form, setForm] = useState({ offeredSkill: defaultOffered, requestedSkill: defaultRequested, message: '' });
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      await api('/requests', { method: 'POST', body: { receiverId: receiver._id, offeredSkill: form.offeredSkill.trim(), requestedSkill: form.requestedSkill.trim(), message: form.message.trim() } });
      setSent(true);
      if (onDone) onDone();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  if (sent) {
    return (
      <div className="alert alert-ok sent-note">
        <Icon name="check" size={15} /> Request sent to {receiver.name}. They will be notified.
      </div>
    );
  }

  return (
    <form className="inline-form" onSubmit={submit}>
      <ErrorBox error={error} />
      <div className="swap-fields">
        <div>
          <label>You teach</label>
          <input required maxLength={60} value={form.offeredSkill} onChange={set('offeredSkill')} placeholder="e.g. Python" />
        </div>
        <div className="swap-arrow"><Icon name="swap" size={18} /></div>
        <div>
          <label>{receiver.name?.split(' ')[0]} teaches you</label>
          <input required maxLength={60} value={form.requestedSkill} onChange={set('requestedSkill')} placeholder="e.g. UI/UX Design" />
        </div>
      </div>
      <label>Message <span className="label-opt">optional</span></label>
      <textarea rows={2} maxLength={500} value={form.message} onChange={set('message')} placeholder="Hi! I would love to exchange skills…" />
      <div className="form-actions">
        <button className="btn btn-sm" disabled={busy}>{busy ? 'Sending…' : 'Send exchange request'}</button>
      </div>
    </form>
  );
}
