import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, addDoc, updateDoc } from 'firebase/firestore';
import { Submission, Task, Profile } from '../types';
import { ClipboardCheck, CheckCircle2, XCircle, Search, Clock, ExternalLink, ShieldCheck, X } from 'lucide-react';
import { formatGemAmount } from '../utils/formatters';

interface SubmissionsViewProps {
  submissions: Submission[];
  tasks: Task[];
  profiles: Profile[];
  onRefresh: () => void;
  adminId: string;
  adminEmail: string;
}

export default function SubmissionsView({
  submissions,
  tasks,
  profiles,
  onRefresh,
  adminId,
  adminEmail
}: SubmissionsViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSub, setSelectedSub] = useState<Submission | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  // Filter submissions
  const filteredSubmissions = submissions.filter((sub) => {
    const email = sub.user_email || '';
    const name = sub.user_name || '';
    const taskTitle = sub.task_title || '';
    const term = searchTerm.toLowerCase();
    return (
      email.toLowerCase().includes(term) ||
      name.toLowerCase().includes(term) ||
      taskTitle.toLowerCase().includes(term)
    );
  });

  const handleApprove = async (sub: Submission) => {
    try {
      const subRef = doc(db, 'submissions', sub.id);
      await updateDoc(subRef, {
        status: 'approved',
        reviewed_by: adminId,
        reviewed_at: new Date().toISOString()
      });

      // 1. Append entry to append-only ledger_entries
      const reward = sub.task_reward_cents || 500;
      await addDoc(collection(db, 'ledger_entries'), {
        user_id: sub.user_id,
        amount_cents: reward,
        type: 'task_reward',
        reference_id: sub.id,
        created_by: adminId,
        note: `Approved manual verification for task: ${sub.task_title || 'Unknown Task'}`,
        created_at: new Date().toISOString(),
        user_email: sub.user_email,
        task_title: sub.task_title
      });

      // 2. Add to Audit logs
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'submission.approve',
        target_table: 'submissions',
        target_id: sub.id,
        before_state: { status: sub.status },
        after_state: { status: 'approved', reward_cents: reward },
        created_at: new Date().toISOString()
      });

      setSelectedSub(null);
      onRefresh();
    } catch (err) {
      console.error('Error approving submission:', err);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSub || !rejectionReason.trim()) return;

    try {
      const subRef = doc(db, 'submissions', selectedSub.id);
      await updateDoc(subRef, {
        status: 'rejected',
        rejection_reason: rejectionReason,
        reviewed_by: adminId,
        reviewed_at: new Date().toISOString()
      });

      // Add to Audit logs
      await addDoc(collection(db, 'audit_log'), {
        actor_id: adminId,
        actor_email: adminEmail,
        action: 'submission.reject',
        target_table: 'submissions',
        target_id: selectedSub.id,
        before_state: { status: selectedSub.status },
        after_state: { status: 'rejected', rejection_reason: rejectionReason },
        created_at: new Date().toISOString()
      });

      setSelectedSub(null);
      setRejectionReason('');
      setIsRejecting(false);
      onRefresh();
    } catch (err) {
      console.error('Error rejecting submission:', err);
    }
  };

  return (
    <div className="space-y-8 p-1 font-sans" id="submissions-view-root">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="submissions-header">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2">
            <ClipboardCheck className="text-emerald-800 h-6 w-6" />
            <span>Submission Review Queue</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Review and approve user task completions and video watch records.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-80" id="search-box-container">
          <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search email, name, or task..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
            id="search-input"
          />
        </div>
      </div>

      {/* Main Grid: left submissions, right details/operation queue */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="submissions-grid">
        {/* Submissions List Card */}
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm lg:col-span-2 space-y-4" id="queue-list-card">
          <div className="flex justify-between items-center border-b border-gray-50 pb-3" id="queue-header">
            <h3 className="font-bold text-gray-800 text-sm">Active Review Pipeline</h3>
            <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 text-xs font-mono font-bold">
              {filteredSubmissions.length} shown
            </span>
          </div>

          {filteredSubmissions.length === 0 ? (
            <div className="p-12 text-center text-gray-400 text-xs" id="empty-queue-msg">
              No active submissions found in current queue filter.
            </div>
          ) : (
            <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1" id="queue-items">
              {filteredSubmissions.map((sub) => {
                const isPending = sub.status === 'pending';
                return (
                  <div
                    key={sub.id}
                    onClick={() => {
                      setSelectedSub(sub);
                      setIsRejecting(false);
                      setRejectionReason('');
                    }}
                    className={`p-4 rounded-2xl border transition text-left cursor-pointer ${
                      selectedSub?.id === sub.id
                        ? 'border-emerald-600 bg-emerald-50/20'
                        : 'border-gray-100 bg-white hover:bg-gray-50/50'
                    }`}
                    id={`sub-item-${sub.id}`}
                  >
                    <div className="flex justify-between items-start" id="item-top">
                      <div className="space-y-1">
                        <span className="text-[10px] text-gray-400 font-mono">ID: {sub.id}</span>
                        <h4 className="font-bold text-gray-900 text-xs sm:text-sm">{sub.task_title || 'Unknown Task'}</h4>
                        <p className="text-xs text-gray-600">{sub.user_name || 'Anonymous'} ({sub.user_email || 'No email'})</p>
                      </div>
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase ${
                        sub.status === 'approved' ? 'bg-emerald-50 text-emerald-800' :
                        sub.status === 'rejected' ? 'bg-rose-50 text-rose-800' :
                        'bg-amber-50 text-amber-800'
                      }`}>
                        {sub.status}
                      </span>
                    </div>

                    <div className="flex flex-wrap justify-between items-center text-[10px] text-gray-400 mt-3 border-t border-gray-50 pt-2" id="item-bottom">
                      <span className="flex items-center space-x-1">
                        <Clock className="h-3 w-3 text-gray-400" />
                        <span>Submitted: {new Date(sub.created_at).toLocaleString()}</span>
                      </span>
                      <span className="font-mono uppercase font-semibold">
                        PATH: {sub.verification_path} • {formatGemAmount(sub.task_reward_cents || 500)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Submission detail surface */}
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between" id="verification-detail-panel">
          {selectedSub ? (
            <div className="space-y-6 flex flex-col h-full justify-between" id="active-detail">
              <div className="space-y-5" id="detail-top">
                <div className="flex items-center justify-between border-b border-gray-50 pb-3" id="detail-header">
                  <h3 className="font-bold text-gray-800 text-sm">Detailed Proof Surface</h3>
                  <button onClick={() => setSelectedSub(null)} className="text-gray-400 hover:text-gray-600" id="close-detail">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Sub Metadata */}
                <div className="space-y-2 text-xs" id="metadata-fields">
                  <div className="flex justify-between" id="meta-user">
                    <span className="text-gray-400 uppercase font-bold text-[9px] tracking-wider">Submitter</span>
                    <span className="text-gray-800 font-bold">{selectedSub.user_name}</span>
                  </div>
                  <div className="flex justify-between" id="meta-email">
                    <span className="text-gray-400 uppercase font-bold text-[9px] tracking-wider">Email</span>
                    <span className="text-gray-800 font-mono">{selectedSub.user_email}</span>
                  </div>
                  <div className="flex justify-between" id="meta-path">
                    <span className="text-gray-400 uppercase font-bold text-[9px] tracking-wider">Path</span>
                    <span className="text-gray-800 font-mono uppercase">{selectedSub.verification_path}</span>
                  </div>
                  <div className="flex justify-between" id="meta-token">
                    <span className="text-gray-400 uppercase font-bold text-[9px] tracking-wider">Match Token</span>
                    <span className="text-gray-800 font-mono truncate max-w-[150px]">{selectedSub.match_token || 'N/A'}</span>
                  </div>
                </div>

                {/* Proof Notes / Image upload */}
                {selectedSub.submission_notes ? (
                  <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 text-xs space-y-3" id="proof-container">
                    <span className="font-bold text-gray-800 block">User Attached Notes</span>
                    <p className="text-gray-600 italic leading-relaxed">"{selectedSub.submission_notes.text_content}"</p>
                    {selectedSub.submission_notes.link && (
                      <a
                        href={selectedSub.submission_notes.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center space-x-1 text-emerald-700 hover:underline font-bold"
                        id="proof-link"
                      >
                        <span>View Attachment External</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="bg-gray-50 rounded-2xl p-4 text-center text-xs text-gray-400" id="no-proof-notes">
                    No custom attachments submitted. Standard watch confirmation metadata verified.
                  </div>
                )}

                {/* If already reviewed */}
                {selectedSub.status !== 'pending' && (
                  <div className={`p-4 rounded-2xl text-xs border ${
                    selectedSub.status === 'approved' ? 'bg-emerald-50 border-emerald-100 text-emerald-950' : 'bg-rose-50 border-rose-100 text-rose-950'
                  }`} id="reviewed-status-block">
                    <span className="font-bold block uppercase">Review Executed</span>
                    <p className="mt-1">Reviewed by administrative actor. Ledger balances have been adjusted safely.</p>
                    {selectedSub.rejection_reason && (
                      <p className="mt-2 font-mono text-[11px] bg-white/50 p-2 rounded border border-rose-200">
                        Reason: {selectedSub.rejection_reason}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Action operations buttons */}
              {selectedSub.status === 'pending' && (
                <div className="space-y-3 pt-4 border-t border-gray-100" id="submission-actions">
                  {!isRejecting ? (
                    <div className="grid grid-cols-2 gap-2" id="action-buttons-grid">
                      <button
                        onClick={() => setIsRejecting(true)}
                        className="py-2.5 rounded-xl border border-rose-200 text-rose-700 font-semibold text-xs hover:bg-rose-50 transition"
                        id="reject-btn"
                      >
                        Reject...
                      </button>
                      <button
                        onClick={() => handleApprove(selectedSub)}
                        className="py-2.5 rounded-xl bg-emerald-800 text-white font-semibold text-xs hover:bg-emerald-900 transition flex items-center justify-center space-x-1"
                        id="approve-btn"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Approve proof</span>
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleRejectSubmit} className="space-y-3" id="reject-reason-form">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-gray-500 uppercase">Reason for Rejection</label>
                        <input
                          type="text"
                          required
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          placeholder="e.g. Incomplete or blurry screenshot proof."
                          className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs focus:ring-2 focus:ring-rose-500 outline-none"
                          id="rejection-reason-input"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2" id="reject-form-actions">
                        <button
                          type="button"
                          onClick={() => setIsRejecting(false)}
                          className="py-2 rounded-xl border border-gray-200 text-gray-600 text-xs hover:bg-gray-50 transition"
                          id="cancel-reject-btn"
                        >
                          Back
                        </button>
                        <button
                          type="submit"
                          className="py-2 rounded-xl bg-rose-700 text-white font-semibold text-xs hover:bg-rose-800 transition"
                          id="submit-rejection-btn"
                        >
                          Confirm Reject
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-gray-400 text-xs" id="no-selection">
              <span>🌾</span>
              <p className="mt-2 leading-relaxed">Select a submission from the list to display associated screenshots, watch timers, and metadata verifications.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
