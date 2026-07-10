import { useState } from 'react';
import { Pencil, Trash2, Check, X } from 'lucide-react';
import { motion } from 'framer-motion';

export default function PurchaseItem({ purchase, roommates, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(purchase.amount.toString());
  const [note, setNote] = useState(purchase.note);
  const [splitType, setSplitType] = useState(purchase.split_type);
  const [splitWith, setSplitWith] = useState(() => {
    try { return JSON.parse(purchase.split_with || '[]'); } catch { return []; }
  });
  const [paidBy, setPaidBy] = useState(purchase.paid_by);
  const [purchaseDate, setPurchaseDate] = useState(purchase.purchase_date);

  const others = roommates.filter(r => r.id !== paidBy);

  const toggleSplitWith = (id) => {
    setSplitWith(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleSave = () => {
    if (!amount || parseFloat(amount) <= 0) return;
    onUpdate(purchase.id, {
      amount: parseFloat(amount),
      paid_by: paidBy,
      note,
      split_type: splitType,
      split_with: splitType === 'selective' || splitType === 'delivery' ? splitWith : [],
      purchase_date: purchaseDate,
    });
    setEditing(false);
  };

  const handleCancel = () => {
    setAmount(purchase.amount.toString());
    setNote(purchase.note);
    setSplitType(purchase.split_type);
    try { setSplitWith(JSON.parse(purchase.split_with || '[]')); } catch { setSplitWith([]); }
    setPaidBy(purchase.paid_by);
    setPurchaseDate(purchase.purchase_date);
    setEditing(false);
  };

  const handleDelete = () => {
    if (window.confirm('Delete this purchase?')) {
      onDelete(purchase.id);
    }
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  // Parse split_with for display
  let splitWithNames = [];
  if (purchase.split_type === 'selective' || purchase.split_type === 'delivery') {
    try {
      const ids = JSON.parse(purchase.split_with || '[]');
      splitWithNames = ids.map(id => {
        const r = roommates.find(rr => rr.id === id);
        return r ? r.name : null;
      }).filter(Boolean);
    } catch {}
  }

  if (editing) {
    return (
      <motion.div
        initial={{ opacity: 0, height: 0 }}
        animate={{ opacity: 1, height: 'auto' }}
        className="bg-[var(--bg-card)] border border-[var(--accent)] rounded-xl p-3 space-y-2"
      >
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-[var(--text-secondary)]">&euro;</span>
            <input type="text" inputMode="decimal" value={amount}
              onChange={e => {
                const val = e.target.value;
                if (/^[\d,.]*$/.test(val)) setAmount(val.replace(',', '.'));
              }}
              className="w-full h-9 pl-5 pr-2 rounded-lg bg-[var(--bg-secondary)] text-sm outline-none" />
          </div>
          <select value={splitType} onChange={e => { setSplitType(e.target.value); if (e.target.value !== 'selective' && e.target.value !== 'delivery') setSplitWith([]); }}
            className="h-9 px-2 rounded-lg bg-[var(--bg-secondary)] text-xs outline-none">
            <option value="shared">All</option>
            <option value="selective">Split</option>
            <option value="delivery">Delivery</option>
          </select>
          <select value={paidBy} onChange={e => setPaidBy(Number(e.target.value))}
            className="h-9 px-2 rounded-lg bg-[var(--bg-secondary)] text-xs outline-none">
            {roommates.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>

        {splitType === 'selective' && (
          <div className="flex flex-wrap gap-1.5">
            {others.map(r => (
              <button key={r.id} type="button" onClick={() => toggleSplitWith(r.id)}
                className={`text-xs px-2.5 py-1 rounded-full transition-all ${
                  splitWith.includes(r.id)
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border)]'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
        )}

        {splitType === 'delivery' && (
          <div className="flex flex-wrap gap-1.5">
            {others.map(r => (
              <button key={r.id} type="button" onClick={() => toggleSplitWith(r.id)}
                className={`text-xs px-2.5 py-1 rounded-full transition-all ${
                  splitWith.includes(r.id)
                    ? 'bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30'
                    : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border)]'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <input type="text" value={note} onChange={e => setNote(e.target.value)}
            placeholder="Note" className="flex-1 h-8 px-2 rounded-lg bg-[var(--bg-secondary)] text-xs outline-none" />
          <input type="date" value={purchaseDate} onChange={e => setPurchaseDate(e.target.value)}
            className="h-8 px-2 rounded-lg bg-[var(--bg-secondary)] text-xs outline-none w-32" />
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={handleSave}
            className="h-8 px-3 rounded-lg bg-[var(--positive)] text-white text-xs font-medium flex items-center gap-1">
            <Check size={14} /> Save
          </button>
          <button onClick={handleCancel}
            className="h-8 px-3 rounded-lg bg-[var(--bg-secondary)] text-[var(--text-secondary)] text-xs flex items-center gap-1">
            <X size={14} /> Cancel
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      layout
      className={`group flex items-center gap-2 px-3 py-3 rounded-xl border transition-all duration-200
        ${purchase.split_type === 'personal'
          ? 'bg-[var(--bg-card)]/50 border-[var(--border)] border-dashed'
          : 'bg-[var(--bg-card)] border-[var(--border)]'
        }`}
    >
      {/* Date */}
      <div className="text-[10px] text-[var(--text-secondary)] w-9 flex-shrink-0 leading-tight">
        {formatDate(purchase.purchase_date)}
      </div>

      {/* Payer + note */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-medium">{purchase.paid_by_name}</span>
          {purchase.split_type === 'personal' ? (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--badge-personal)]/10 text-[var(--badge-personal)] border border-[var(--badge-personal)]/20">
              personal
            </span>
          ) : purchase.split_type === 'delivery' ? (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20">
              for {splitWithNames.length > 0 ? splitWithNames.join(' & ') : 'someone'}
            </span>
          ) : purchase.split_type === 'selective' ? (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20">
              {splitWithNames.length > 0 ? splitWithNames.join(' & ') : 'split'}
            </span>
          ) : (
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--badge-shared)]/10 text-[var(--badge-shared)] border border-[var(--badge-shared)]/20">
              shared
            </span>
          )}
        </div>
        {purchase.note && (
          <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">{purchase.note}</div>
        )}
      </div>

      {/* Amount */}
      <div className="text-right flex-shrink-0">
        <div className="font-display text-base">&euro;{purchase.amount.toFixed(2)}</div>
      </div>

      {/* Actions */}
      <div className="flex gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
        <button onClick={() => setEditing(true)}
          className="p-1.5 rounded-lg hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] active:scale-90">
          <Pencil size={14} />
        </button>
        <button onClick={handleDelete}
          className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-[var(--negative)] active:scale-90">
          <Trash2 size={14} />
        </button>
      </div>
    </motion.div>
  );
}
