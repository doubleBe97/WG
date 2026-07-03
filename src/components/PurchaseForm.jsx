import { useState, useRef } from 'react';
import { Plus } from 'lucide-react';
import { motion } from 'framer-motion';

export default function PurchaseForm({ roommates, sessionId, onSubmit }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [splitType, setSplitType] = useState('shared');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const amountRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) return;
    setLoading(true);
    try {
      await onSubmit({
        amount: parseFloat(amount),
        paid_by: sessionId,
        note,
        split_type: splitType,
        purchase_date: purchaseDate,
      });
      setAmount('');
      setNote('');
      setSplitType('shared');
      amountRef.current?.focus();
    } catch (err) {
      // error handled by parent
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.form
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={handleSubmit}
      className="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-4 space-y-3 shadow-sm"
    >
      <div className="flex gap-3">
        {/* Amount input */}
        <div className="relative flex-1">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] font-medium">&euro;</span>
          <input
            ref={amountRef}
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full h-12 pl-8 pr-4 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]
                       text-lg font-medium outline-none focus:border-[var(--accent)] transition-colors
                       [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            autoFocus
            inputMode="decimal"
          />
        </div>

        {/* Split toggle */}
        <select
          value={splitType}
          onChange={(e) => setSplitType(e.target.value)}
          className="h-12 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]
                     text-sm font-medium outline-none focus:border-[var(--accent)] transition-colors"
          aria-label="Split type"
        >
          <option value="shared">3-way</option>
          <option value="personal">Mine</option>
        </select>

        {/* Submit */}
        <button
          type="submit"
          disabled={loading || !amount}
          className="h-12 px-4 rounded-lg bg-[var(--accent)] text-white font-medium
                     hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed
                     transition-all active:scale-95 flex items-center gap-1.5"
        >
          <Plus size={18} />
        </button>
      </div>

      {/* Note input */}
      <div className="flex gap-2">
        <input
          type="text"
          placeholder="What did you buy? (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="flex-1 h-10 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]
                     text-sm outline-none focus:border-[var(--accent)] transition-colors"
        />
        <input
          type="date"
          value={purchaseDate}
          onChange={(e) => setPurchaseDate(e.target.value)}
          className="h-10 px-2 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]
                     text-xs outline-none focus:border-[var(--accent)] transition-colors w-32"
        />
      </div>
    </motion.form>
  );
}
