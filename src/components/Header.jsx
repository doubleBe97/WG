import { useState } from 'react';
import ThemeToggle from './ThemeToggle';
import { ShoppingBasket, Lock, Check, X, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Header({ isDark, onToggleTheme, sessionName, onLogout, onChangePassword }) {
  const [showPwForm, setShowPwForm] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!currentPw || newPw.length < 3) {
      setError('New password must be at least 3 characters');
      return;
    }
    setLoading(true);
    try {
      await onChangePassword(currentPw, newPw);
      setShowPwForm(false);
      setCurrentPw('');
      setNewPw('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-[var(--bg-primary)]/95 backdrop-blur-sm border-b border-[var(--border)]">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBasket size={20} className="text-[var(--accent)]" />
            <h1 className="font-display text-lg">WG Groceries</h1>
          </div>
          <div className="flex items-center gap-3">
            {sessionName && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-[var(--text-secondary)]">{sessionName}</span>
                <button
                  onClick={() => setShowPwForm(prev => !prev)}
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                  title="Change password"
                >
                  <Lock size={12} className="inline" />
                </button>
                <button
                  onClick={onLogout}
                  className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                >
                  logout
                </button>
              </div>
            )}
            <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      {/* Password change form */}
      <AnimatePresence>
        {showPwForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-b border-[var(--border)] bg-[var(--bg-secondary)]/50"
          >
            <form onSubmit={handleSubmit} className="max-w-lg mx-auto px-4 py-3 space-y-2">
              <input
                type="password"
                placeholder="Current password"
                value={currentPw}
                onChange={(e) => { setCurrentPw(e.target.value); setError(''); }}
                className="w-full h-10 px-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border)]
                           text-sm outline-none focus:border-[var(--accent)] transition-colors"
              />
              <input
                type="password"
                placeholder="New password (min 3 chars)"
                value={newPw}
                onChange={(e) => { setNewPw(e.target.value); setError(''); }}
                className="w-full h-10 px-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border)]
                           text-sm outline-none focus:border-[var(--accent)] transition-colors"
              />
              {error && (
                <p className="flex items-center gap-1 text-xs text-red-500">
                  <AlertCircle size={12} /> {error}
                </p>
              )}
              <div className="flex gap-2 justify-end">
                <button type="submit" disabled={loading || !currentPw || !newPw}
                  className="h-8 px-3 rounded-lg bg-[var(--accent)] text-white text-xs font-medium
                             hover:bg-[var(--accent-hover)] disabled:opacity-40 flex items-center gap-1 transition-all"
                >
                  {loading ? <div className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    : <><Check size={14} /> Change</>}
                </button>
                <button type="button" onClick={() => { setShowPwForm(false); setError(''); setCurrentPw(''); setNewPw(''); }}
                  className="h-8 px-3 rounded-lg bg-[var(--bg-card)] text-[var(--text-secondary)] text-xs border border-[var(--border)] flex items-center gap-1"
                >
                  <X size={14} /> Cancel
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
