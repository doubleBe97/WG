import { useState } from 'react';
import { Pizza, Lock, LogIn, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Login({ roommates, onLogin }) {
  const [selected, setSelected] = useState(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selected || !password) return;
    setLoading(true);
    setError('');
    try {
      await onLogin(selected.id, password);
    } catch (err) {
      setError(err.message || 'Invalid password');
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  const handleSelect = (r) => {
    setSelected(r);
    setPassword('');
    setError('');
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
        <h1 className="font-display text-2xl mb-1">WG Groceries</h1>
        <p className="text-[var(--text-secondary)] text-sm">Sign in to continue</p>
      </motion.div>

      <div className="flex flex-col gap-2 w-full max-w-xs">
        {roommates.map((r, i) => (
          <motion.button
            key={r.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.08, duration: 0.3 }}
            onClick={() => handleSelect(r)}
            className={`w-full py-4 px-5 rounded-xl text-left font-medium text-base shadow-sm
                       transition-all duration-200
                       ${selected?.id === r.id
                         ? 'bg-[var(--accent)]/10 border-2 border-[var(--accent)]'
                         : 'bg-[var(--bg-card)] border border-[var(--border)] hover:border-[var(--accent)] hover:shadow-md'
                       }`}
          >
            <div className="flex items-center gap-3">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-display
                              ${selected?.id === r.id
                                ? 'bg-[var(--accent)] text-white'
                                : 'bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                              }`}>
                {r.name[0]}
              </div>
              <span>{r.name}</span>
              {selected?.id === r.id && (
                <LogIn size={16} className="ml-auto text-[var(--accent)]" />
              )}
            </div>
          </motion.button>
        ))}
      </div>

      <AnimatePresence>
        {selected && (
          <motion.form
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            onSubmit={handleSubmit}
            className="w-full max-w-xs overflow-hidden"
          >
            <div className="relative">
              <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
              <input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError(''); }}
                className="w-full h-12 pl-10 pr-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border)]
                           text-sm outline-none transition-colors
                           focus:border-[var(--accent)]
                           ${error ? 'border-red-500' : ''}"
                autoFocus
              />
            </div>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-1.5 mt-2 text-xs text-red-500"
              >
                <AlertCircle size={12} />
                {error}
              </motion.p>
            )}
            <button
              type="submit"
              disabled={loading || !password}
              className="mt-3 w-full h-12 rounded-xl bg-[var(--accent)] text-white font-medium
                         hover:bg-[var(--accent-hover)] disabled:opacity-40 disabled:cursor-not-allowed
                         transition-all active:scale-[0.98] flex items-center justify-center gap-2"
            >
              {loading ? (
                <div className="w-5 h-5 rounded-full border-2 border-white border-t-transparent animate-spin" />
              ) : (
                <>
                  <LogIn size={16} />
                  Sign In
                </>
              )}
            </button>
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
