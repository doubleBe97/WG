import { useState, useEffect, useCallback } from 'react';
import { useTheme } from './hooks/useTheme';
import Header from './components/Header';
import NamePicker from './components/NamePicker';
import PurchaseForm from './components/PurchaseForm';
import BalanceCards from './components/BalanceCards';
import PurchaseList from './components/PurchaseList';
import FooterActions from './components/FooterActions';
import { motion, AnimatePresence } from 'framer-motion';

const API = '/api';

async function fetchJSON(url, options = {}) {
  const res = await fetch(`${API}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

function Toast({ message, onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 2500);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl
                 bg-[var(--bg-card)] border border-[var(--border)] shadow-lg text-sm"
    >
      {message}
    </motion.div>
  );
}

export default function App() {
  const { isDark, toggleTheme } = useTheme();
  const [session, setSession] = useState(null);
  const [roommates, setRoommates] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [balances, setBalances] = useState(null);
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [namePickerReady, setNamePickerReady] = useState(false);
  const [toast, setToast] = useState(null);
  const [showSettlements, setShowSettlements] = useState(false);

  const showToast = useCallback((msg) => setToast(msg), []);
  const hideToast = useCallback(() => setToast(null), []);

  const fetchAll = useCallback(async () => {
    try {
      const [rm, p, b, s] = await Promise.all([
        fetchJSON('/roommates'),
        fetchJSON('/purchases'),
        fetchJSON('/balances'),
        fetchJSON('/settlements'),
      ]);
      setRoommates(rm);
      setPurchases(p);
      setBalances(b);
      setSettlements(s);
    } catch (err) {
      showToast('Could not connect to server');
    } finally {
      setLoading(false);
      setNamePickerReady(true);
    }
  }, [showToast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Restore session from localStorage
  useEffect(() => {
    if (!namePickerReady || roommates.length === 0) return;
    const saved = localStorage.getItem('wg-session');
    if (saved) {
      const parsed = JSON.parse(saved);
      const match = roommates.find(r => r.id === parsed.id);
      if (match) setSession(match);
    }
  }, [namePickerReady, roommates]);

  const handleSelect = (roommate) => {
    setSession(roommate);
    localStorage.setItem('wg-session', JSON.stringify({ id: roommate.id, name: roommate.name }));
  };

  const handleLogout = () => {
    setSession(null);
    localStorage.removeItem('wg-session');
  };

  const handleRename = async (id, newName) => {
    try {
      const updated = roommates.map(r => r.id === id ? { ...r, name: newName } : r);
      await fetchJSON('/roommates', {
        method: 'PUT',
        body: JSON.stringify({ names: updated.map(r => r.name) }),
      });
      setRoommates(updated);
      if (session?.id === id) {
        setSession({ ...session, name: newName });
        localStorage.setItem('wg-session', JSON.stringify({ id, name: newName }));
      }
      showToast('Name updated');
    } catch (err) {
      showToast('Failed to update name');
    }
  };

  const handleAddPurchase = async (data) => {
    try {
      await fetchJSON('/purchases', { method: 'POST', body: JSON.stringify(data) });
      await fetchAll();
    } catch (err) {
      showToast('Failed to save');
    }
  };

  const handleUpdatePurchase = async (id, data) => {
    try {
      await fetchJSON(`/purchases/${id}`, { method: 'PUT', body: JSON.stringify(data) });
      await fetchAll();
    } catch (err) {
      showToast('Failed to update');
    }
  };

  const handleDeletePurchase = async (id) => {
    try {
      await fetchJSON(`/purchases/${id}`, { method: 'DELETE' });
      await fetchAll();
    } catch (err) {
      showToast('Failed to delete');
    }
  };

  const handleSettle = async () => {
    try {
      await fetchJSON('/settle', { method: 'POST' });
      await fetchAll();
      showToast('Settled up!');
    } catch (err) {
      showToast('Failed to settle');
    }
  };

  if (!session) {
    if (loading || !namePickerReady) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
        </div>
      );
    }
    return (
      <NamePicker
        roommates={roommates}
        onSelect={handleSelect}
        onRename={handleRename}
      />
    );
  }

  return (
    <div className="min-h-screen pb-8">
      {toast && <Toast message={toast} onClose={hideToast} />}

      <Header
        isDark={isDark}
        onToggleTheme={toggleTheme}
        sessionName={session.name}
        onLogout={handleLogout}
      />

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <PurchaseForm
            roommates={roommates}
            sessionId={session.id}
            onSubmit={handleAddPurchase}
          />
        </motion.div>

        <BalanceCards
          balances={balances}
          sessionId={session.id}
          loading={loading}
        />

        <PurchaseList
          purchases={purchases}
          roommates={roommates}
          onUpdate={handleUpdatePurchase}
          onDelete={handleDeletePurchase}
          loading={loading}
        />

        <FooterActions
          balances={balances}
          onSettle={handleSettle}
          settlements={settlements}
          onShowSettlements={() => setShowSettlements(true)}
        />
      </main>

      {/* Settlements History Modal */}
      <AnimatePresence>
        {showSettlements && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettlements(false)}
              className="fixed inset-0 bg-black/40 z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-x-4 top-20 z-50 max-w-sm mx-auto bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl p-6 shadow-xl max-h-[70vh] overflow-y-auto"
            >
              <h3 className="font-display text-lg mb-4">Settlement History</h3>
              {settlements.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">No past settlements.</p>
              ) : (
                <div className="space-y-3">
                  {settlements.map(s => {
                    const summary = JSON.parse(s.summary);
                    return (
                      <div key={s.id} className="p-3 rounded-xl bg-[var(--bg-secondary)] text-sm">
                        <div className="text-xs text-[var(--text-secondary)] mb-1">
                          {new Date(s.settled_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </div>
                        <div className="font-medium">€{s.total_shared.toFixed(2)} total</div>
                        <div className="text-xs text-[var(--text-secondary)] mt-1">
                          {Array.isArray(summary) ? summary.map(p => `${p.name}: €${p.total_paid_shared.toFixed(2)}`).join(' · ') : ''}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <button onClick={() => setShowSettlements(false)}
                className="mt-4 w-full h-11 rounded-xl bg-[var(--bg-secondary)] text-sm font-medium hover:bg-[var(--border)] transition-colors">
                Close
              </button>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
