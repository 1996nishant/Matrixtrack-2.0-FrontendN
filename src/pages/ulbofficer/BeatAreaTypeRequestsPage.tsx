import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock3, MapPin, RefreshCw, Search, ShieldCheck, XCircle } from 'lucide-react';
import type { City } from '../../types';
import { api } from '../../services/api';
import { Modal } from '../../components/common/Modal';

interface BeatAreaTypeRequest {
  id: string;
  beatName: string;
  beatCode?: string | null;
  zoneName?: string;
  wardName?: string;
  areaName?: string;
  areaType?: string | null;
  pendingAreaType?: string | null;
  areaTypeStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | string | null;
  areaTypeRequestedAt?: string | null;
  areaTypeReviewedAt?: string | null;
  areaTypeRejectionReason?: string | null;
  requestedBy?: { id: string; name: string; phone?: string | null } | null;
  reviewedBy?: { id: string; name: string; phone?: string | null } | null;
}

function formatAreaType(value?: string | null): string {
  if (!value) return '—';
  return value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }) + ' IST';
}

export function BeatAreaTypeRequestsPage({ city }: { city: City }) {
  const [requests, setRequests] = useState<BeatAreaTypeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('PENDING');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<BeatAreaTypeRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api<{ requests: BeatAreaTypeRequest[] }>('/city/areas/area-type-requests?status=ALL');
      setRequests(Array.isArray(res?.requests) ? res.requests : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load beat area type requests.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, city.id]);

  const counts = useMemo(() => {
    return {
      PENDING: requests.filter((r) => r.areaTypeStatus === 'PENDING').length,
      APPROVED: requests.filter((r) => r.areaTypeStatus === 'APPROVED').length,
      REJECTED: requests.filter((r) => r.areaTypeStatus === 'REJECTED').length,
      ALL: requests.length,
    };
  }, [requests]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== 'ALL' && r.areaTypeStatus !== statusFilter) return false;
      if (!q) return true;
      return [r.beatName, r.beatCode, r.zoneName, r.wardName, r.areaName, r.requestedBy?.name]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [requests, statusFilter, query]);

  const handleReview = async (beatId: string, action: 'APPROVE' | 'REJECT', reason?: string) => {
    if (busyId) return;
    setBusyId(beatId);
    setError('');
    setNotice('');
    try {
      await api(`/city/areas/${encodeURIComponent(beatId)}/area-type-review`, {
        method: 'POST',
        body: JSON.stringify(
          action === 'REJECT'
            ? { action, rejectionReason: reason?.trim() || 'Rejected by ULB Officer' }
            : { action },
        ),
      });
      setRejectTarget(null);
      setRejectReason('');
      setNotice(
        action === 'APPROVE'
          ? 'Beat area type approved and updated.'
          : 'Beat area type request rejected.',
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to process review.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="workspace-page-heading flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="workspace-eyebrow">SWEEPING WORKFLOW</span>
          <h1>Beat Area Type Requests</h1>
          <p>Review supervisor area type updates for {city.name} with full approval timeline.</p>
        </div>
        <button type="button" className="workspace-secondary-button" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </p>
      )}

      <div className="workspace-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Request status filter">
          {(
            [
              ['PENDING', 'Pending'],
              ['APPROVED', 'Approved'],
              ['REJECTED', 'Rejected'],
              ['ALL', 'All'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={statusFilter === key}
              className={statusFilter === key ? 'workspace-primary-button' : 'workspace-secondary-button'}
              onClick={() => setStatusFilter(key)}
            >
              {label} ({counts[key]})
            </button>
          ))}
        </div>

        <label className="flex items-center gap-2">
          <Search size={16} className="text-slate-400" />
          <input
            aria-label="Search beat area type requests"
            className="workspace-input"
            placeholder="Search beat, ward, supervisor..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>

      {loading ? (
        <div className="workspace-panel p-8 text-center text-sm text-slate-500" role="status">
          Loading beat area type requests…
        </div>
      ) : filtered.length === 0 ? (
        <div className="workspace-panel workspace-empty">
          <h3>No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase() + ' '}requests</h3>
          <p>Supervisor area type update requests for sweeping beats will appear here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const isPending = req.areaTypeStatus === 'PENDING';
            const isApproved = req.areaTypeStatus === 'APPROVED';
            const isRejected = req.areaTypeStatus === 'REJECTED';
            const busy = busyId === req.id;
            const requestedType = formatAreaType(isApproved ? req.areaType : req.pendingAreaType);

            return (
              <article key={req.id} className="workspace-panel p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-lg font-bold text-slate-900">{req.beatName || 'Sweeping Beat'}</h2>
                      {req.beatCode && !req.beatCode.startsWith('KML-') && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                          {req.beatCode}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          isApproved
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : isRejected
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {isApproved ? <CheckCircle2 size={13} /> : isRejected ? <XCircle size={13} /> : <Clock3 size={13} />}
                        {isApproved ? 'Approved' : isRejected ? 'Rejected' : 'Pending ULB Approval'}
                      </span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                      <MapPin size={14} />
                      {[req.zoneName, req.wardName, req.areaName].filter(Boolean).join(' · ')}
                    </p>
                  </div>

                  {isPending && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectTarget(req);
                          setRejectReason('');
                        }}
                        className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleReview(req.id, 'APPROVE')}
                        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        {busy ? 'Saving…' : 'Approve'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Timeline */}
                <ol className="relative ml-3 border-l-2 border-slate-200 space-y-4 pl-6">
                  <li className="relative">
                    <span className="absolute -left-[31px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-indigo-600 ring-4 ring-white" />
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                      1. Requested by Supervisor
                    </p>
                    <p className="mt-0.5 text-sm text-slate-800">
                      <strong>{req.requestedBy?.name || 'Supervisor'}</strong>
                      {req.requestedBy?.phone ? ` (${req.requestedBy.phone})` : ''} requested area type{' '}
                      <span className="inline-block rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                        {requestedType}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">{formatDateTime(req.areaTypeRequestedAt)}</p>
                  </li>

                  <li className="relative">
                    <span
                      className={`absolute -left-[31px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-white ${
                        isApproved ? 'bg-emerald-600' : isRejected ? 'bg-red-600' : 'bg-amber-400'
                      }`}
                    />
                    <p
                      className={`text-xs font-semibold uppercase tracking-wide ${
                        isApproved ? 'text-emerald-700' : isRejected ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      2. ULB Officer Review
                    </p>
                    {isPending ? (
                      <p className="mt-0.5 text-sm text-amber-800">Awaiting ULB Officer decision.</p>
                    ) : (
                      <>
                        <p className="mt-0.5 text-sm text-slate-800">
                          {isApproved ? 'Approved' : 'Rejected'} by{' '}
                          <strong>{req.reviewedBy?.name || 'ULB Officer'}</strong>
                          {isRejected && req.areaTypeRejectionReason ? ` — "${req.areaTypeRejectionReason}"` : ''}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">{formatDateTime(req.areaTypeReviewedAt)}</p>
                      </>
                    )}
                  </li>

                  <li className="relative">
                    <span
                      className={`absolute -left-[31px] top-0.5 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-white ${
                        isApproved ? 'bg-emerald-600' : 'bg-slate-300'
                      }`}
                    />
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      3. Beat Area Type Status
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-700">
                      <ShieldCheck size={15} className={isApproved ? 'text-emerald-600' : 'text-slate-400'} />
                      {isApproved
                        ? `Active on beat & visible in web tables as ${formatAreaType(req.areaType)}. Removed from supervisor update list.`
                        : isRejected
                          ? 'Returned to supervisor for re-submission.'
                          : 'Will update beat and become visible in web tables once approved.'}
                    </p>
                  </li>
                </ol>
              </article>
            );
          })}
        </div>
      )}

      {rejectTarget && (
        <Modal
          isOpen
          onClose={() => !busyId && setRejectTarget(null)}
          title={`Reject ${rejectTarget.beatName}`}
          maxWidth="md"
        >
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Provide an optional reason for rejecting this area type request. The supervisor will be able to submit a new selection.
            </p>
            <label className="block text-sm font-medium text-slate-700">
              Rejection reason
              <textarea
                className="workspace-input mt-1 w-full"
                rows={3}
                placeholder="e.g. Beat is primarily commercial"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="workspace-secondary-button"
                disabled={Boolean(busyId)}
                onClick={() => setRejectTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busyId)}
                onClick={() => void handleReview(rejectTarget.id, 'REJECT', rejectReason)}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busyId ? 'Rejecting…' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
