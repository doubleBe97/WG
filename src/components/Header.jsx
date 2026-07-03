import ThemeToggle from './ThemeToggle';
import { ShoppingBasket } from 'lucide-react';

export default function Header({ isDark, onToggleTheme, sessionName, onLogout }) {
  return (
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
                onClick={onLogout}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
              >
                change
              </button>
            </div>
          )}
          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
        </div>
      </div>
    </header>
  );
}
