import { useState, useRef, useEffect } from 'react';
import { Plus, X } from 'lucide-react';
import { motion } from 'framer-motion';

const API = '/api';

async function fetchJSON(url, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = (() => { try { return localStorage.getItem('wg-token'); } catch { return null; } })();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}${url}`, { headers, ...options });
  if (!res.ok) throw new Error('Request failed');
  return res.json();
}

function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export default function PurchaseForm({ roommates, sessionId, onSubmit }) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [splitType, setSplitType] = useState('shared');
  const [splitWith, setSplitWith] = useState([]);
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const amountRef = useRef(null);
  const noteRef = useRef(null);
  const suggestRef = useRef(null);

  const debouncedNote = useDebounce(note, 300);

  // Fetch suggestions
  useEffect(() => {
    if (!debouncedNote || debouncedNote.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const q = encodeURIComponent(debouncedNote.trim());
        const data = await fetchJSON(`/purchases/suggestions?q=${q}`);
        if (!cancelled) {
          const filtered = data.filter(s => s.toLowerCase() !== note.trim().toLowerCase());
          setSuggestions(filtered);
          setShowSuggestions(filtered.length > 0);
        }
      } catch { if (!cancelled) { setSuggestions([]); setShowSuggestions(false); } }
    })();
    return () => { cancelled = true; };
  }, [debouncedNote, note]);

  // Other roommates (exclude self)
  const others = roommates.filter(r => r.id !== sessionId);

  const toggleSplitWith = (id) => {
    setSplitWith(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const selectSuggestion = (s) => {
    setNote(s);
    setShowSuggestions(false);
    setSuggestions([]);
  };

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
        split_with: splitType === 'selective' || splitType === 'delivery' ? splitWith : [],
        purchase_date: purchaseDate,
      });
      setAmount('');
      setNote('');
      setSplitType('shared');
      setSplitWith([]);
      setSuggestions([]);
      setShowSuggestions(false);
      amountRef.current?.focus();
    } catch (err) {
      // error handled by parent
    } finally {
      setLoading(false);
    }
  };

  const splitOptions = [
    { value: 'shared', label: 'All' },
    { value: 'selective', label: 'Split' },
    { value: 'delivery', label: 'Delivery' },
  ];

  return (
    <motion.form
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      onSubmit={handleSubmit}
      className="bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-4 space-y-3 shadow-sm"
    >
      {/* Amount row + submit */}
      <div className="flex gap-3">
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

        {/* Split type toggle */}
        <div className="flex gap-1 h-12 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)] p-1">
          {splitOptions.map(opt => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { setSplitType(opt.value); if (opt.value !== 'selective' && opt.value !== 'delivery') setSplitWith([]); }}
              className={`px-3 rounded-md text-xs font-medium transition-all ${
                splitType === opt.value
                  ? 'bg-[var(--accent)] text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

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

      {/* Selective split — roommate picker */}
      {splitType === 'selective' && (
        <RoommatePicker
          roommates={others}
          selected={splitWith}
          onToggle={toggleSplitWith}
          label="Split with:"
          multi
        />
      )}

      {/* Delivery — pick one person who pays 100% */}
      {splitType === 'delivery' && (
        <RoommatePicker
          roommates={others}
          selected={splitWith}
          onSelect={(id) => setSplitWith(splitWith[0] === id ? [] : [id])}
          label="For:"
        />
      )}

      {/* Note + date row */}
      <div className="flex gap-2 relative">
        <div className="flex-1 relative" ref={suggestRef}>
          <input
            ref={noteRef}
            type="text"
            placeholder="What did you buy? (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onFocus={() => { if (suggestions.length > 0) setShowSuggestions(true); }}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            className="w-full h-10 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border)]
                       text-sm outline-none focus:border-[var(--accent)] transition-colors"
          />
          {/* Autocomplete dropdown */}
          {showSuggestions && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute top-full left-0 right-0 mt-1 z-20 bg-[var(--bg-card)] border border-[var(--border)]
                         rounded-xl shadow-lg overflow-hidden"
            >
              {suggestions.map((s, i) => (
                <button
                  key={s + i}
                  type="button"
                  onMouseDown={() => selectSuggestion(s)}
                  className="w-full px-3 py-2 text-sm text-left hover:bg-[var(--bg-secondary)] transition-colors"
                >
                  {s}
                </button>
              ))}
            </motion.div>
          )}
        </div>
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

function RoommatePicker({ roommates, selected, onToggle, onSelect, label, multi }) {
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 'auto' }}
      className="flex flex-wrap gap-2"
    >
      <span className="text-xs text-[var(--text-secondary)] self-center mr-1">{label}</span>
      {roommates.map(r => {
        const isSelected = selected.includes(r.id);
        const handleClick = multi ? () => onToggle(r.id) : () => onSelect(r.id);
        return (
          <button
            key={r.id}
            type="button"
            onClick={handleClick}
            className={`flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium transition-all ${
              isSelected
                ? 'bg-[var(--accent)]/15 text-[var(--accent)] border border-[var(--accent)]/30'
                : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border border-[var(--border)] hover:border-[var(--accent)]/50'
            }`}
          >
            {isSelected && <X size={12} />}
            {r.name}
          </button>
        );
      })}
    </motion.div>
  );
}
