import { motion } from 'framer-motion';
import PurchaseItem from './PurchaseItem';
import { Receipt } from 'lucide-react';

export default function PurchaseList({ purchases, roommates, onUpdate, onDelete, loading }) {
  if (loading) {
    return (
      <div className="space-y-2">
        {[1,2,3].map(i => (
          <div key={i} className="h-14 rounded-xl bg-[var(--bg-card)] border border-[var(--border)] animate-pulse" />
        ))}
      </div>
    );
  }

  if (purchases.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center py-12"
      >
        <Receipt size={32} className="mx-auto mb-3 text-[var(--text-secondary)] opacity-40" />
        <p className="text-sm text-[var(--text-secondary)]">No purchases yet</p>
        <p className="text-xs text-[var(--text-secondary)] mt-1 opacity-60">Add one above!</p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-medium text-[var(--text-secondary)]">History</h2>
        <span className="text-xs text-[var(--text-secondary)]">{purchases.length} items</span>
      </div>

      {purchases.map((p, i) => (
        <motion.div
          key={p.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(i * 0.03, 0.5) }}
        >
          <PurchaseItem
            purchase={p}
            roommates={roommates}
            onUpdate={onUpdate}
            onDelete={onDelete}
          />
        </motion.div>
      ))}
    </div>
  );
}
