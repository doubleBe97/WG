import { Pizza } from 'lucide-react';
import { motion } from 'framer-motion';

export default function NamePicker({ roommates, onSelect, onRename }) {
  const handleRename = (id, currentName) => {
    const newName = prompt('Edit name:', currentName);
    if (newName && newName.trim() && newName.trim() !== currentName) {
      onRename(id, newName.trim());
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 gap-8">
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="text-center"
      >
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 rounded-full bg-[var(--accent)]/10 flex items-center justify-center">
            <Pizza size={32} className="text-[var(--accent)]" />
          </div>
        </div>
        <h1 className="font-display text-2xl mb-2">WG Groceries</h1>
        <p className="text-[var(--text-secondary)] text-sm">Who's shopping?</p>
      </motion.div>

      <div className="flex flex-col gap-3 w-full max-w-xs">
        {roommates.map((r, i) => (
          <motion.button
            key={r.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.08, duration: 0.3 }}
            onClick={() => onSelect(r)}
            className="group relative w-full py-4 px-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border)]
                       text-left font-medium text-base shadow-sm
                       hover:border-[var(--accent)] hover:shadow-md
                       active:scale-[0.98] transition-all duration-200"
          >
            {r.name}
            <span
              onClick={(e) => { e.stopPropagation(); handleRename(r.id, r.name); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--text-secondary)]
                         opacity-0 group-hover:opacity-100 transition-opacity"
            >
              edit
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
