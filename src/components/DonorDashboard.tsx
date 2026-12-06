import { Download, Eye, Printer, UserCog } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';
import type { DonationItem, DonationRequestItem, UsageRecordItem } from '../types/index.ts';
import { downloadDonationReceiptPdf, formatDate, formatPaymentMethod, formatPKR } from '../utils/format.ts';

export function DonorDashboard() {
  const { user, navigate } = useAuth();
  const [tab, setTab] = useState<'overview' | 'browse' | 'usage'>('overview');
  const [stats, setStats] = useState({
    totalDonatedPKR: 0,
    completedCount: 0,
    pendingCount: 0,
    supportedRequestsCount: 0,
  });
  const [donations, setDonations] = useState<DonationItem[]>([]);
  const [verifiedRequests, setVerifiedRequests] = useState<DonationRequestItem[]>([]);
  const [selectedUsage, setSelectedUsage] = useState<{
    request: DonationRequestItem;
    usageRecords: UsageRecordItem[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [dash, hist, pub] = await Promise.all([
        apiRequest<{ stats: typeof stats }>('/api/donor/dashboard'),
        apiRequest<{ donations: DonationItem[] }>('/api/donor/donations'),
        apiRequest<{ requests: DonationRequestItem[] }>('/api/public/requests'),
      ]);
      setStats(dash.stats);
      setDonations(hist.donations);
      setVerifiedRequests(pub.requests);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const inspectUsage = async (requestId: string) => {
    try {
      const res = await apiRequest<{ request: DonationRequestItem; usageRecords: UsageRecordItem[] }>(
        `/api/donor/usage/${requestId}`
      );
      setSelectedUsage(res);
      setTab('usage');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Donor Portal</p>
          <h1 className="text-2xl font-bold text-[#0F2942] mt-1">Welcome, {user?.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="px-4 py-2 text-xs font-semibold text-[#0F2942] border border-slate-300 hover:bg-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserCog className="w-4 h-4" /> Edit Profile & Password
          </button>
          <button
            type="button"
            onClick={() => navigate('/requests')}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
          >
            Make New Donation
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Verified Total Donated</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono-tabular mt-1">
            {formatPKR(stats.totalDonatedPKR)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Confirmed Donations</p>
          <p className="text-2xl font-bold text-[#0F2942] font-mono-tabular mt-1">{stats.completedCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Pending Verification</p>
          <p className="text-2xl font-bold text-amber-700 font-mono-tabular mt-1">{stats.pendingCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Appeals Supported</p>
          <p className="text-2xl font-bold text-[#0F2942] font-mono-tabular mt-1">
            {stats.supportedRequestsCount}
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('overview')}
          className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
            tab === 'overview' ? 'bg-white text-[#0F2942] shadow-sm' : 'text-slate-600'
          }`}
        >
          Donation History & Receipts
        </button>
        <button
          type="button"
          onClick={() => setTab('browse')}
          className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
            tab === 'browse' ? 'bg-white text-[#0F2942] shadow-sm' : 'text-slate-600'
          }`}
        >
          Verified Appeals ({verifiedRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('usage')}
          className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
            tab === 'usage' ? 'bg-white text-[#0F2942] shadow-sm' : 'text-slate-600'
          }`}
        >
          Fund Usage Tracker
        </button>
      </div>

      {loading ? (
        <div className="h-56 bg-white border border-slate-200 rounded-lg animate-pulse" />
      ) : tab === 'overview' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0F2942]">Donation History</h2>
            <button
              type="button"
              onClick={() => window.print()}
              className="text-xs font-semibold text-[#0F2942] hover:underline inline-flex items-center gap-1 cursor-pointer no-print"
            >
              <Printer className="w-3.5 h-3.5" /> Print Page
            </button>
          </div>
          {donations.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm text-slate-600">You have not made any donations yet.</p>
              <button
                type="button"
                onClick={() => navigate('/requests')}
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md cursor-pointer"
              >
                Browse Verified Requests
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-3 px-4">Transaction ID</th>
                    <th className="py-3 px-4">Request</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Method & Ref</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right no-print">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {donations.map((d) => (
                    <tr key={d._id} className="border-b border-slate-100 hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono-tabular text-xs font-semibold text-[#0F2942]">
                        {d.transactionId}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => d.requestId?._id && navigate(`/requests/${d.requestId._id}`)}
                          className="font-medium text-slate-800 hover:text-emerald-700 text-left cursor-pointer"
                        >
                          {d.requestId?.title || 'Request'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{formatDate(d.createdAt)}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {formatPaymentMethod(d.paymentMethod)} ·{' '}
                        <span className="font-mono-tabular">{d.paymentReference}</span>
                      </td>
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-[#0F2942]">
                        {formatPKR(d.amount)}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        {d.status === 'completed' ? (
                          <span className="text-emerald-700">Confirmed</span>
                        ) : d.status === 'pending_verification' ? (
                          <span className="text-amber-700">Pending Verification</span>
                        ) : (
                          <span className="text-red-700">Rejected</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 no-print whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => downloadDonationReceiptPdf(d, user?.name || 'Donor')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#0F2942] border border-slate-300 hover:bg-slate-100 rounded cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF Receipt
                        </button>
                        {d.requestId?._id && (
                          <button
                            type="button"
                            onClick={() => inspectUsage(d.requestId!._id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 border border-emerald-200 hover:bg-emerald-50 rounded cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" /> Track Usage
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tab === 'browse' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {verifiedRequests.map((req) => (
            <div key={req._id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="text-xs text-slate-500">
                {req.categoryId?.name} · {req.city}
              </div>
              <h3 className="font-bold text-[#0F2942]">{req.title}</h3>
              <p className="text-xs text-slate-600 line-clamp-2">{req.description}</p>
              <div className="text-xs font-mono-tabular text-slate-700">
                {formatPKR(req.collectedAmount)} / {formatPKR(req.requiredAmount)}
              </div>
              <button
                type="button"
                onClick={() => navigate(`/requests/${req._id}`)}
                className="w-full py-2 text-xs font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] rounded cursor-pointer"
              >
                Open & Donate
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          {!selectedUsage ? (
            <div className="space-y-3">
              <h2 className="text-base font-bold text-[#0F2942]">Select a Supported Request to Track Expenses</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {donations
                  .filter((d) => d.requestId?._id)
                  .map((d) => (
                    <button
                      key={d._id}
                      type="button"
                      onClick={() => inspectUsage(d.requestId!._id)}
                      className="text-left border border-slate-200 hover:border-emerald-700 rounded-md p-4 cursor-pointer"
                    >
                      <p className="font-semibold text-sm text-[#0F2942]">{d.requestId?.title}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        Your donation: {formatPKR(d.amount)} · Click to inspect bills
                      </p>
                    </button>
                  ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-[#0F2942]">{selectedUsage.request.title}</h2>
                  <p className="text-xs text-slate-500 font-mono-tabular">
                    Collected: {formatPKR(selectedUsage.request.collectedAmount)} · Reported Spent:{' '}
                    {formatPKR(selectedUsage.request.spentAmount)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUsage(null)}
                  className="text-xs font-semibold text-slate-600 hover:underline cursor-pointer"
                >
                  Choose another request
                </button>
              </div>
              {selectedUsage.usageRecords.length === 0 ? (
                <p className="text-sm text-slate-500">No expense updates posted yet by the beneficiary/NGO.</p>
              ) : (
                <div className="space-y-3">
                  {selectedUsage.usageRecords.map((u) => (
                    <div key={u._id} className="border border-slate-200 rounded p-4 bg-[#F8FAF9] space-y-1">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-sm text-[#0F2942]">{u.purpose}</span>
                        <span className="font-mono-tabular font-bold text-emerald-700">
                          {formatPKR(u.amountSpent)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600">{u.description}</p>
                      <div className="flex justify-between text-xs text-slate-500 pt-1">
                        <span className="font-mono-tabular">
                          Bill Ref: {u.billReference} · {formatDate(u.createdAt)} · {u.status.toUpperCase()}
                        </span>
                        {u.billDocId && (
                          <a
                            href={`/api/documents/${u.billDocId}/file`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#0F2942] font-semibold underline"
                          >
                            View Bill Document
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
