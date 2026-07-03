import { motion } from 'framer-motion';

function formatEur(amount) {
  return `€${Math.abs(amount).toFixed(2)}`;
}

export default function BalanceCards({ balances, sessionId, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-3 gap-2">
        {[1,2,3].map(i => (
          <div key={i} className="h-24 rounded-xl bg-[var(--bg-card)] border border-[var(--border)] animate-pulse" />
        ))}
      </div>
    );
  }

  if (!balances?.per_person?.length) return null;

  return (
    <div className="grid grid-cols-3 gap-2">
      {balances.per_person.map((person, i) => {
        const isMe = person.id === sessionId;
        const net = person.net_balance;
        const isSettled = net === 0;
        const isOwed = net > 0;

        return (
          <motion.div
            key={person.id}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08, duration: 0.3 }}
            className={`rounded-xl p-3 border transition-all duration-200 ${
              isMe
                ? 'bg-[var(--accent)]/5 border-[var(--accent)]/20'
                : 'bg-[var(--bg-card)] border-[var(--border)]'
            }`}
          >
            <div className="text-xs text-[var(--text-secondary)] truncate">
              {person.name}{isMe ? ' (you)' : ''}
            </div>
            <div className="mt-1">
              <span className={`font-display text-lg ${
                isSettled ? 'text-[var(--text-secondary)]' :
                isOwed ? 'text-[var(--positive)]' : 'text-[var(--negative)]'
              }`}>
                {isSettled ? '€0' : `${isOwed ? '+' : '-'}${formatEur(net)}`}
              </span>
            </div>
            <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">
              paid €{person.total_paid_shared.toFixed(2)}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
