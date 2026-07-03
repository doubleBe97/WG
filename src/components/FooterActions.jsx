import { useState } from 'react';
import { Scale, History } from 'lucide-react';
import SettleDialog from './SettleDialog';

export default function FooterActions({ balances, onSettle, settlements, onShowSettlements }) {
  const [showSettle, setShowSettle] = useState(false);

  return (
    <>
      <div className="flex gap-3 pt-2 pb-6">
        <button
          onClick={() => setShowSettle(true)}
          className="flex-1 h-11 rounded-xl border border-[var(--border)] bg-[var(--bg-card)]
                     text-sm font-medium flex items-center justify-center gap-2
                     hover:border-[var(--accent)] transition-colors active:scale-[0.98]"
        >
          <Scale size={16} />
          Settle up
        </button>
        {settlements?.length > 0 && (
          <button
            onClick={onShowSettlements}
            className="h-11 px-4 rounded-xl border border-[var(--border)] bg-[var(--bg-card)]
                       text-sm text-[var(--text-secondary)] flex items-center gap-2
                       hover:border-[var(--accent)] transition-colors"
          >
            <History size={16} />
            History
          </button>
        )}
      </div>

      <SettleDialog
        open={showSettle}
        onClose={() => setShowSettle(false)}
        onConfirm={() => { onSettle(); setShowSettle(false); }}
        balances={balances}
      />
    </>
  );
}
