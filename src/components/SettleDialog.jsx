import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';

export default function SettleDialog({ open, onClose, onConfirm, balances }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 z-40"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-x-4 bottom-8 z-50 max-w-sm mx-auto bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 shadow-xl"
          >
            <div className="flex justify-center mb-4">
              <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                <AlertTriangle size={24} className="text-amber-500" />
              </div>
            </div>
            <h3 className="text-center font-display text-lg mb-2">Settle up?</h3>
            <p className="text-center text-sm text-[var(--text-secondary)] mb-4">
              This will clear all shared purchases. Make sure you've paid each other back first!
            </p>
            <div className="flex gap-3">
              <button onClick={onClose}
                className="flex-1 h-11 rounded-xl bg-[var(--bg-secondary)] text-sm font-medium
                           hover:bg-[var(--border)] transition-colors">
                Cancel
              </button>
              <button onClick={onConfirm}
                className="flex-1 h-11 rounded-xl bg-[var(--accent)] text-white text-sm font-medium
                           hover:bg-[var(--accent-hover)] transition-colors active:scale-95">
                Settle up
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
