import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc } from 'firebase/firestore';
import { Profile, LedgerEntry } from '../types';
import { Users, Search, ShieldAlert, Plus, Coins, Play, Trash, UserX, UserCheck, X } from 'lucide-react';

interface UsersViewProps {
  profiles: Profile[];
  ledgerEntries: LedgerEntry[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
  adminRole: 'super_admin' | 'admin';
}

export default function UsersView({
  profiles,
  ledgerEntries,
  onRefresh,
  adminId,
  adminEmail,
  adminRole
}: UsersViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);

  // Correction Form
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [correctionAmount, setCorrectionAmount] = useState('');
  const [correctionNote, setCorrectionNote] = useState('');

  // Filtering users
  const filteredProfiles = profiles.filter((prof) => {
    const name = prof.display_name || '';
    const email = prof.email || '';
    const term = searchTerm.toLowerCase();
    return name.toLowerCase().includes(term) || email.toLowerCase().includes(term);
  });

  const getTallyBalance = (userId: string): number => {
    const userLedger = ledgerEntries.filter((le) => le.user_id === userId);
    return userLedger.reduce((sum, current) => sum + current.amount_cents, 0);
  };

  const handleUpdateStatus = async (profile: Profile, newStatus: 'active' | 'suspended') => {
    try {
      const ref = doc(db, 'profiles', profile.id);
      await updateDoc(ref, {
        status: newStatus,
        updated_at: new Date().toISOString()
      });

      // Audit Log
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: `profile.${newStatus}`,
        target_table: 'profiles',
        target_id: profile.id,
        before_state: { status: profile.status },
        after_state: { status: newStatus },
        created_at: new Date().toISOString()
      });

      setSelectedProfile(null);
      onRefresh();
    } catch (err) {
      console.error('Error updating profile status:', err);
    }
  };

  const handleApplyCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile || !correctionAmount.trim() || !correctionNote.trim()) return;

    try {
      const amountInCents = Math.round(Number(correctionAmount) * 100);

      // Add to append-only ledger entries
      await addDoc(collection(db, 'ledger_entries'), {
        user_id: selectedProfile.id,
        amount_cents: amountInCents,
        type: 'admin_correction',
        reference_id: null,
        created_by: adminId,
        note: correctionNote.trim(),
        created_at: new Date().toISOString(),
        user_email: selectedProfile.email,
        task_title: 'Manual Adjustment'
      });

      // Audit Log
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'tally.correct',
        target_table: 'ledger_entries',
        target_id: 'correction',
        before_state: { old_balance: getTallyBalance(selectedProfile.id) },
        after_state: { corrected_amount_cents: amountInCents, note: correctionNote.trim() },
        created_at: new Date().toISOString()
      });

      setShowCorrectionModal(false);
      setCorrectionAmount('');
      setCorrectionNote('');
      onRefresh();
    } catch (err) {
      console.error('Error applying balance correction:', err);
    }
  };

  return (
    <div className="space-y-8 p-1 font-sans" id="users-view-root">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="users-header">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2">
            <Users className="text-emerald-700 h-6 w-6" />
            <span>Users & Tallies Management</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage user accounts, view balance histories, and apply adjustments.
          </p>
        </div>

        {/* Search bar */}
        <div className="relative w-full sm:w-80" id="search-container">
          <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search email or display name..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
            id="search-input"
          />
        </div>
      </div>

      {/* Main Grid: left user list, right user ledger + controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="users-grid">
        {/* User list */}
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm lg:col-span-2 space-y-4" id="users-list-card">
          <div className="flex justify-between items-center border-b border-gray-50 pb-3" id="list-header">
            <h3 className="font-bold text-gray-800 text-sm">Participant List</h3>
            <span className="text-xs text-gray-400 font-mono">{filteredProfiles.length} active registered</span>
          </div>

          <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1" id="users-items-container">
            {filteredProfiles.map((prof) => {
              const currentBalance = getTallyBalance(prof.id);
              return (
                <div
                  key={prof.id}
                  onClick={() => setSelectedProfile(prof)}
                  className={`p-4 rounded-2xl border transition text-left cursor-pointer flex justify-between items-center ${
                    selectedProfile?.id === prof.id
                      ? 'border-emerald-600 bg-emerald-50/20'
                      : 'border-gray-100 bg-white hover:bg-gray-50/50'
                  }`}
                  id={`user-item-${prof.id}`}
                >
                  <div className="space-y-1" id="user-info">
                    <h4 className="font-bold text-gray-950 text-xs sm:text-sm">{prof.display_name}</h4>
                    <p className="text-xs text-gray-500 font-mono">{prof.email}</p>
                    <div className="flex space-x-2 pt-1" id="user-badges">
                      <span className={`inline-block px-2 py-0.5 text-[9px] font-bold rounded-full uppercase ${
                        prof.status === 'active' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                      }`}>
                        {prof.status}
                      </span>
                      <span className="text-[10px] text-gray-400 font-mono uppercase">{prof.timezone}</span>
                    </div>
                  </div>

                  <div className="text-right" id="user-tally">
                    <span className="text-[10px] text-gray-400 font-mono tracking-wider uppercase block">Audited Points</span>
                    <span className="text-sm font-extrabold text-emerald-800 font-mono">
                      ${(currentBalance / 100).toFixed(2)} USD
                    </span>
                    <div className="text-[9px] text-gray-400">{(currentBalance / 100).toFixed(2)} GEM COIN</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected profile ledger log / corrections */}
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between" id="user-ledger-panel">
          {selectedProfile ? (
            <div className="space-y-6 flex flex-col h-full justify-between" id="user-ledger-detail">
              <div className="space-y-5" id="ledger-detail-top">
                <div className="flex items-center justify-between border-b border-gray-50 pb-3" id="ledger-header">
                  <h3 className="font-bold text-gray-800 text-sm">Participant Ledger</h3>
                  <button onClick={() => setSelectedProfile(null)} className="text-gray-400 hover:text-gray-600" id="close-ledger">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Profile actions */}
                <div className="space-y-3" id="user-status-controls">
                  <span className="text-gray-400 uppercase font-bold text-[9px] tracking-wider block">Security Controls</span>
                  <div className="flex space-x-2" id="user-controls-row">
                    {selectedProfile.status === 'active' ? (
                      <button
                        onClick={() => handleUpdateStatus(selectedProfile, 'suspended')}
                        className="flex-1 py-2 px-3 bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1"
                        id="suspend-btn"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        <span>Suspend Profile</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleUpdateStatus(selectedProfile, 'active')}
                        className="flex-1 py-2 px-3 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1"
                        id="reactivate-btn"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Reactivate User</span>
                      </button>
                    )}

                    <button
                      onClick={() => setShowCorrectionModal(true)}
                      className="py-2 px-3 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1"
                      id="correction-btn"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Adjust Balance</span>
                    </button>
                  </div>
                </div>

                {/* Audited transaction list */}
                <div className="space-y-3 border-t border-gray-100 pt-4" id="audited-transactions">
                  <span className="text-gray-400 uppercase font-bold text-[9px] tracking-wider block">Append-Only Transactions</span>
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1" id="transactions-log">
                    {ledgerEntries.filter((le) => le.user_id === selectedProfile.id).length === 0 ? (
                      <p className="text-xs text-gray-400 italic text-center py-4">No point transactions found for this user.</p>
                    ) : (
                      ledgerEntries
                        .filter((le) => le.user_id === selectedProfile.id)
                        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                        .map((entry) => (
                          <div key={entry.id} className="p-3 bg-gray-50 border border-gray-100 rounded-xl flex justify-between items-start text-xs" id={`entry-${entry.id}`}>
                            <div className="space-y-0.5" id="entry-left">
                              <span className="font-bold text-gray-800 text-[11px] block">{entry.note || 'Point Allocation'}</span>
                              <span className="text-[9px] text-gray-400 font-mono block">
                                {new Date(entry.created_at).toLocaleString()}
                              </span>
                            </div>
                            <span className={`font-mono font-bold text-[11px] ${
                              entry.amount_cents >= 0 ? 'text-emerald-800' : 'text-rose-700'
                            }`} id="entry-right">
                              {entry.amount_cents >= 0 ? '+' : ''}{(entry.amount_cents / 100).toFixed(2)} GEM
                            </span>
                          </div>
                        ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-gray-400 text-xs" id="no-profile-selection">
              <span>👤</span>
              <p className="mt-2 leading-relaxed">Select a profile from the list to display their transaction history, balance statistics, or manage security controls.</p>
            </div>
          )}
        </div>
      </div>

      {/* Manual balance adjustment modal */}
      {showCorrectionModal && selectedProfile && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50 overflow-y-auto" id="correction-modal">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-md overflow-hidden flex flex-col" id="modal-content">
            <div className="px-6 py-5 bg-indigo-950 text-white flex items-center justify-between" id="modal-header">
              <div>
                <h3 className="font-bold text-base">Adjust Audited Ledger</h3>
                <p className="text-xs text-indigo-300 mt-0.5">User: {selectedProfile.display_name}</p>
              </div>
              <button onClick={() => setShowCorrectionModal(false)} className="text-indigo-100 hover:text-white" id="close-modal">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleApplyCorrection} className="p-6 space-y-4" id="modal-form">
              <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-2xl flex items-start space-x-2 text-rose-950 text-xs" id="ledger-disclaimer">
                <ShieldAlert className="h-4 w-4 text-rose-700 flex-shrink-0 mt-0.5" />
                <div>
                  <strong>Notice:</strong> This adjustment will be logged with your administrator signature ({adminEmail}) and cannot be altered or deleted.
                </div>
              </div>

              {/* Amount */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Correction Amount (GEM COIN)</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={correctionAmount}
                  onChange={(e) => setCorrectionAmount(e.target.value)}
                  placeholder="Use negative values to deduct (e.g., -5.00)"
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono"
                  id="correction-amount-input"
                />
              </div>

              {/* Note */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-700 uppercase">Reason / Public Memo</label>
                <input
                  type="text"
                  required
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder="e.g. Loyalty welcome bonus or invalid watch review correction."
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  id="correction-memo-input"
                />
              </div>

              <div className="pt-4 border-t border-gray-100 flex items-center justify-end space-x-3" id="form-actions">
                <button
                  type="button"
                  onClick={() => setShowCorrectionModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 transition"
                  id="cancel-btn"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition shadow-sm"
                  id="save-btn"
                >
                  Commit Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
