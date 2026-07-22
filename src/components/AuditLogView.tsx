import React, { useState } from 'react';
import { AuditLog } from '../types';
import { ShieldCheck, Search, Clock, Info } from 'lucide-react';

interface AuditLogViewProps {
  auditLogs: AuditLog[];
}

export default function AuditLogView({ auditLogs }: AuditLogViewProps) {
  const [searchTerm, setSearchTerm] = useState('');

  // Filter logs
  const filteredLogs = auditLogs.filter((log) => {
    const email = log.actor_email || '';
    const action = log.action || '';
    const table = log.target_table || '';
    const term = searchTerm.toLowerCase();
    return (
      email.toLowerCase().includes(term) ||
      action.toLowerCase().includes(term) ||
      table.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-8 p-1 font-sans" id="audit-log-view-root">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" id="audit-header">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center space-x-2">
            <ShieldCheck className="text-indigo-800 h-6 w-6" />
            <span>Audit Logs</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Track modifications made to campaigns, adjustments, and status updates.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-80" id="search-box">
          <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search actor, action, or table..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
            id="search-input"
          />
        </div>
      </div>

      {/* Main Logs Cards Container */}
      <div className="bg-white border border-gray-100 rounded-3xl overflow-hidden shadow-sm" id="audit-table-card">
        <div className="p-6 border-b border-gray-50 flex items-center justify-between" id="table-header">
          <h3 className="font-bold text-gray-800 text-sm">Action Logs</h3>
          <span className="text-xs text-gray-400 font-mono">{auditLogs.length} entries registered</span>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-12 text-center text-gray-400 text-xs" id="empty-logs-msg">
            No system actions recorded in the audit log.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-6 bg-gray-50/20" id="audit-cards-grid">
            {filteredLogs
              .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
              .map((log) => (
                <div 
                  key={log.id} 
                  className="p-5 bg-white border border-gray-100 rounded-2xl hover:shadow-sm transition space-y-4 text-xs" 
                  id={`card-${log.id}`}
                >
                  {/* Top segment */}
                  <div className="flex flex-wrap justify-between items-start gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-1.5 text-gray-400 font-mono text-[10px]">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{new Date(log.created_at).toLocaleString()}</span>
                      </div>
                      <div className="font-bold text-gray-900 text-sm sm:text-base">
                        {log.actor_email || 'System'}
                      </div>
                      <div className="text-[10px] text-gray-400 font-mono">
                        Actor ID: {log.actor_id || 'system'}
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-1 rounded text-[10px] font-bold font-mono uppercase bg-indigo-50 text-indigo-800 border border-indigo-100/40">
                        {log.action}
                      </span>
                      <span className="px-2 py-1 rounded text-[10px] font-bold font-mono uppercase bg-gray-100 text-gray-600">
                        {log.target_table}
                      </span>
                    </div>
                  </div>

                  {/* Diff Snapshots section (responsive) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-gray-50" id="diff-snapshots">
                    {log.before_state && (
                      <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl font-mono overflow-hidden" id="before-state">
                        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block mb-1.5 border-b border-gray-150 pb-1">BEFORE STATE</span>
                        <pre className="whitespace-pre-wrap break-all text-[10px] text-gray-600 leading-tight">
                          {JSON.stringify(log.before_state, null, 2)}
                        </pre>
                      </div>
                    )}
                    {log.after_state && (
                      <div className="p-3 bg-gray-50 border border-gray-100 rounded-xl font-mono overflow-hidden" id="after-state">
                        <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block mb-1.5 border-b border-gray-150 pb-1">AFTER STATE</span>
                        <pre className="whitespace-pre-wrap break-all text-[10px] text-gray-600 leading-tight">
                          {JSON.stringify(log.after_state, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Audit compliance notice */}
      <div className="bg-gray-50 border border-gray-100 rounded-2xl p-5 flex items-start space-x-3 text-xs" id="audit-notice">
        <Info className="h-5 w-5 text-gray-400 flex-shrink-0" />
        <div className="space-y-1">
          <span className="font-bold text-gray-800 block">Log Integrity</span>
          <p className="text-gray-500 leading-relaxed">
            The log records all updates and changes made across the administration platform. These logs are stored securely and cannot be altered.
          </p>
        </div>
      </div>
    </div>
  );
}
