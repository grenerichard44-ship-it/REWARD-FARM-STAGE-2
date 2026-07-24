import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc } from 'firebase/firestore';
import { PayoutRequest } from '../types';
import { ReceiptText, Coins, CheckSquare, Trash, XSquare, Info, ShieldCheck } from 'lucide-react';
import { formatGemAmount } from '../utils/formatters';

interface PayoutRequestsViewProps {
  payoutRequests: PayoutRequest[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

export default function PayoutRequestsView({
  payoutRequests,
  onRefresh,
  adminId,
  adminEmail
}: PayoutRequestsViewProps) {
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [note, setNote] = useState('');

  // Sort: Oldest requested first (so they can be processed in order)
  const sortedPayouts = [...payoutRequests].sort((a, b) => {
    // requested status first
    if (a.status === 'requested' && b.status !== 'requested') return -1;
    if (a.status !== 'requested' && b.status === 'requested') return 1;
    // oldest created_at first
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });

  const handleProcess = async (payout: PayoutRequest, action: 'paid' | 'dismissed') => {
    try {
      const ref = doc(db, 'payout_requests', payout.id);
      await updateDoc(ref, {
        status: action,
        note: note.trim() || null,
        processed_by: adminId,
        processed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      // Audit Log
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: `payout.${action}`,
        target_table: 'payout_requests',
        target_id: payout.id,
        before_state: { status: payout.status },
        after_state: { status: action, note: note.trim() || null },
        created_at: new Date().toISOString()
      });

      setProcessingId(null);
      setNote('');
      onRefresh();
    } catch (err) {
      console.error('Error processing payout:', err);
    }
  };

  return (
    <div className="space-y-8 p-1 font-sans" id="payout-requests-container">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="payouts-header">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2">
            <ReceiptText className="text-emerald-800 h-6 w-6" />
            <span>Payout Requests Queue</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Fulfill outstanding points redemption payouts.
          </p>
        </div>
        <div className="bg-emerald-50 border border-emerald-100 px-4 py-2 rounded-xl text-xs font-semibold text-emerald-950 flex items-center space-x-1.5" id="stable-coin-indicator">
          <Coins className="h-4 w-4 text-emerald-700" />
          <span>Reward Unit: 1 GEM COIN</span>
        </div>
      </div>

      {/* Payout list cards */}
      <div className="space-y-4" id="payouts-table-card">
        <div className="flex items-center justify-between" id="table-header">
          <h3 className="font-bold text-gray-800 text-sm">Payout Requests (Oldest First)</h3>
          <span className="text-xs text-gray-400 font-mono">{payoutRequests.length} payouts logged</span>
        </div>

        {sortedPayouts.length === 0 ? (
          <div className="bg-white border border-gray-150 rounded-2xl p-12 text-center text-gray-400 text-xs shadow-sm" id="empty-payouts-msg">
            No payouts have been requested by participants.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="payouts-cards-grid">
            {sortedPayouts.map((pay) => {
              const isPending = pay.status === 'requested';
              return (
                <div key={pay.id} className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm space-y-4 hover:shadow-md transition" id={`card-${pay.id}`}>
                  {/* Top info row */}
                  <div className="flex justify-between items-start" id="card-top-row">
                    <div>
                      <div className="font-bold text-gray-950 text-sm">{pay.user_email || 'Unregistered User'}</div>
                      <div className="text-[10px] text-gray-400 font-mono">ID: {pay.user_id}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-emerald-800 font-mono">
                        {formatGemAmount(pay.amount_cents)}
                      </div>
                      <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                        {new Date(pay.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  {/* Wallet address row */}
                  <div className="space-y-1.5" id="card-address-block">
                    <span className="text-[10px] text-gray-400 font-mono tracking-wider uppercase block">
                      Payout Destination ({pay.wallet_network || 'USDT TRC20'})
                    </span>
                    <div className="text-xs font-mono text-gray-600 bg-gray-50 p-2.5 rounded-xl border border-gray-100 break-all select-all">
                      {pay.wallet_address || 'No destination provided'}
                    </div>
                  </div>

                  {/* Status & Actions row */}
                  <div className="flex items-center justify-between pt-2 border-t border-gray-50" id="card-footer-row">
                    <div>
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase ${
                        pay.status === 'paid' ? 'bg-emerald-50 text-emerald-800' :
                        pay.status === 'dismissed' ? 'bg-rose-50 text-rose-800' :
                        'bg-amber-50 text-amber-800 animate-pulse'
                      }`}>
                        {pay.status}
                      </span>
                      {pay.note && (
                        <p className="text-[11px] text-gray-500 italic mt-1" title={pay.note}>
                          "{pay.note}"
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      {isPending ? (
                        processingId === pay.id ? (
                          <div className="space-y-2 text-left" id="processing-payout-box">
                            <input
                              type="text"
                              placeholder="Optional note..."
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                              className="w-full min-w-[160px] px-2 py-1.5 border border-gray-200 rounded-lg text-xs outline-none focus:ring-1 focus:ring-emerald-500 font-sans"
                              id="payout-note"
                            />
                            <div className="flex space-x-1.5 justify-end" id="payout-actions">
                              <button
                                onClick={() => setProcessingId(null)}
                                className="px-2 py-1 text-[10px] font-semibold text-gray-500 hover:bg-gray-100 rounded transition"
                                id="payout-cancel"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={() => handleProcess(pay, 'dismissed')}
                                className="px-2 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 rounded transition"
                                id="payout-dismiss"
                              >
                                Dismiss
                              </button>
                              <button
                                onClick={() => handleProcess(pay, 'paid')}
                                className="px-2.5 py-1 text-[10px] font-semibold bg-emerald-800 text-white hover:bg-emerald-900 rounded shadow-sm transition"
                                id="payout-confirm"
                              >
                                Mark Paid
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setProcessingId(pay.id);
                              setNote('');
                            }}
                            className="px-3.5 py-1.5 rounded-xl border border-emerald-200 text-emerald-800 font-bold text-xs hover:bg-emerald-50 transition"
                            id="payout-start-btn"
                          >
                            Fulfill Request
                          </button>
                        )
                      ) : (
                        <div className="text-[10px] text-gray-400 font-mono" id="payout-processed-meta">
                          Processed: {pay.processed_at ? new Date(pay.processed_at).toLocaleDateString() : 'N/A'}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* FX Rates information */}
      <div className="bg-emerald-50/40 border border-emerald-100 rounded-2xl p-5 flex items-start space-x-3 text-xs" id="stable-coin-info-banner">
        <Info className="h-5 w-5 text-emerald-800 flex-shrink-0" />
        <div className="space-y-1">
          <span className="font-bold text-gray-800 block">Currency & Rewards Guide</span>
          <p className="text-gray-500 leading-relaxed">
            All user balances are calculated in GEMS. These points represent reward tokens earned by completing watching campaigns.
          </p>
        </div>
      </div>
    </div>
  );
}
