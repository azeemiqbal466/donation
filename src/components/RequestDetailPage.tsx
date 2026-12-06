import { ArrowLeft, CheckCircle2, FileText, Receipt, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';
import type { DonationRequestItem, PaymentMethodItem, UsageRecordItem } from '../types/index.ts';
import { formatDate, formatPaymentMethod, formatPKR } from '../utils/format.ts';

interface RequestDetailPayload {
  request: DonationRequestItem;
  usageRecords: UsageRecordItem[];
  recentDonations: {
    _id: string;
    transactionId: string;
    amount: number;
    paymentMethod: string;
    donorName: string;
    createdAt: string;
  }[];
  paymentMethods: PaymentMethodItem[];
}

export function RequestDetailPage({ requestId }: { requestId: string }) {
  const { user, navigate } = useAuth();
  const [data, setData] = useState<RequestDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Donation submission state
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'jazzcash' | 'easypaisa'>('bank_transfer');
  const [paymentReference, setPaymentReference] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [donateFeedback, setDonateFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadDetail = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<RequestDetailPayload>(`/api/public/requests/${requestId}`);
      setData(res);
      if (res.paymentMethods.length > 0) {
        setPaymentMethod(res.paymentMethods[0].method);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [requestId]);

  const handleDonateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setDonateFeedback(null);
    try {
      const fd = new FormData();
      fd.append('requestId', requestId);
      fd.append('amount', amount);
      fd.append('paymentMethod', paymentMethod);
      fd.append('paymentReference', paymentReference);
      fd.append('isAnonymous', String(isAnonymous));
      if (proofFile) {
        fd.append('paymentProof', proofFile);
      }

      const res = await apiRequest<{ message: string; donation: { transactionId: string } }>(
        '/api/donor/donations',
        {
          method: 'POST',
          body: fd,
        }
      );

      setDonateFeedback({
        type: 'ok',
        text: `${res.message} Transaction ID: ${res.donation.transactionId}. Track it anytime in your Donor Dashboard.`,
      });
      setAmount('');
      setPaymentReference('');
      setProofFile(null);
      await loadDetail();
    } catch (err) {
      setDonateFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-64 bg-white border border-slate-200 rounded-lg animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <p className="text-red-700 font-medium">{error || 'Request not found.'}</p>
        <button
          type="button"
          onClick={() => navigate('/requests')}
          className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2942] rounded-md cursor-pointer"
        >
          Back to Verified Requests
        </button>
      </div>
    );
  }

  const { request, usageRecords, recentDonations, paymentMethods } = data;
  const remaining = Math.max(0, request.requiredAmount - request.collectedAmount);
  const pct = Math.min(100, Math.round((request.collectedAmount / request.requiredAmount) * 100));
  const selectedPm = paymentMethods.find((p) => p.method === paymentMethod);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <button
        type="button"
        onClick={() => navigate('/requests')}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#0F2942] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Verified Requests
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Main Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {request.coverImageDocId && (
              <img
                src={`/api/documents/${request.coverImageDocId}/file`}
                alt={request.title}
                referrerPolicy="no-referrer"
                className="w-full h-72 object-cover border-b border-slate-200"
              />
            )}
            <div className="p-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-emerald-700 inline-flex items-center gap-1">
                  <ShieldCheck className="w-4 h-4" /> Verified Appeal
                </span>
                <span>·</span>
                <span>{request.categoryId?.name}</span>
                <span>·</span>
                <span>{request.city}</span>
                <span>·</span>
                <span>Deadline: {formatDate(request.deadline)}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F2942]">{request.title}</h1>

              <div className="text-sm text-slate-600 bg-[#F8FAF9] border border-slate-200 rounded-md p-4 space-y-1">
                <p>
                  <strong>Submitted by:</strong>{' '}
                  {request.beneficiaryId?.organizationName || request.beneficiaryId?.name} (
                  {request.beneficiaryId?.role.toUpperCase()})
                </p>
                {request.beneficiaryId?.registrationNumber && (
                  <p>
                    <strong>NGO Reg #:</strong> {request.beneficiaryId.registrationNumber}
                  </p>
                )}
                <p>
                  <strong>Supporting Documents Status:</strong>{' '}
                  {(request.supportingDocIds?.length || 0) > 0
                    ? `${request.supportingDocIds!.length} document(s) reviewed by Administrator (non-sensitive summary)`
                    : 'Identity & Proof of Need verified by Administrator'}
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <h2 className="text-base font-bold text-[#0F2942]">Full Story & Need</h2>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{request.description}</p>
              </div>
            </div>
          </div>

          {/* Fund Usage Tracking Section */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#0F2942]">Fund Usage & Expense Transparency</h2>
                <p className="text-xs text-slate-500">
                  Real expense entries posted by the recipient with bill references and receipts
                </p>
              </div>
              <span className="text-sm font-bold text-emerald-700 font-mono-tabular">
                {formatPKR(request.spentAmount)} spent of {formatPKR(request.collectedAmount)}
              </span>
            </div>

            {usageRecords.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No expense records have been posted for this appeal yet. Donors receive notifications whenever a new
                expense update is logged.
              </p>
            ) : (
              <div className="space-y-3">
                {usageRecords.map((u) => (
                  <div key={u._id} className="border border-slate-200 rounded-md p-4 space-y-2 bg-[#F8FAF9]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-sm text-[#0F2942]">{u.purpose}</h3>
                      <span className="text-sm font-bold text-emerald-700 font-mono-tabular">
                        {formatPKR(u.amountSpent)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">{u.description}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
                      <span className="font-mono-tabular">
                        Bill Ref: {u.billReference} · {formatDate(u.createdAt)} · Status: {u.status.toUpperCase()}
                      </span>
                      {u.billDocId && (
                        <a
                          href={`/api/documents/${u.billDocId}/file`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#0F2942] font-semibold hover:underline"
                        >
                          <Receipt className="w-3.5 h-3.5" /> View Bill / Receipt
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Verified Donations */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#0F2942]">Verified Donations Ledger</h2>
            {recentDonations.length === 0 ? (
              <p className="text-sm text-slate-500">No verified donations recorded yet. Be the first to contribute.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th className="py-2 pr-4">Donor</th>
                      <th className="py-2 pr-4">Transaction ID</th>
                      <th className="py-2 pr-4">Method</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentDonations.map((d) => (
                      <tr key={d._id} className="border-b border-slate-100">
                        <td className="py-2.5 pr-4 font-medium text-slate-800">{d.donorName}</td>
                        <td className="py-2.5 pr-4 font-mono-tabular text-xs text-slate-600">{d.transactionId}</td>
                        <td className="py-2.5 pr-4 text-slate-600">{formatPaymentMethod(d.paymentMethod)}</td>
                        <td className="py-2.5 text-right font-semibold text-emerald-700 font-mono-tabular">
                          {formatPKR(d.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Donation Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5 lg:sticky lg:top-24">
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-bold text-[#0F2942] font-mono-tabular">
                  {formatPKR(request.collectedAmount)}
                </span>
                <span className="text-sm text-slate-500 font-mono-tabular">
                  of {formatPKR(request.requiredAmount)}
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-700 rounded-full" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex justify-between text-xs text-slate-600 font-mono-tabular">
                <span>{pct}% funded</span>
                <span>Remaining: {formatPKR(remaining)}</span>
              </div>
            </div>

            {request.status === 'completed' || remaining <= 0 ? (
              <div className="bg-emerald-50 border border-emerald-200 rounded-md p-4 text-sm text-emerald-900 space-y-1">
                <p className="font-semibold inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Funding Target Reached
                </p>
                <p className="text-xs">
                  This appeal has reached 100% of its required funds and is closed for additional donations.
                </p>
              </div>
            ) : !user ? (
              <div className="bg-[#F8FAF9] border border-slate-200 rounded-md p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#0F2942]">Sign in as a Donor to Contribute</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  To protect transaction integrity and issue verifiable PDF receipts, please sign in or create a free
                  Donor account.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                  >
                    Donor Login
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/signup')}
                    className="flex-1 py-2.5 px-4 text-sm font-semibold text-[#0F2942] border border-slate-300 hover:bg-white rounded-md cursor-pointer"
                  >
                    Sign Up
                  </button>
                </div>
              </div>
            ) : user.role !== 'donor' ? (
              <div className="bg-amber-50 border border-amber-200 rounded-md p-4 text-xs text-amber-900">
                You are currently signed in as <strong>{user.role.toUpperCase()}</strong>. Only Donor accounts may
                submit donations.
              </div>
            ) : (
              <form onSubmit={handleDonateSubmit} className="space-y-4 border-t border-slate-200 pt-4">
                <h3 className="text-base font-bold text-[#0F2942]">Make a Verified Donation</h3>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Donation Amount (PKR) — Max {formatPKR(remaining)}
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={remaining}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 2500"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  >
                    {paymentMethods.map((pm) => (
                      <option key={pm._id} value={pm.method}>
                        {pm.displayName}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedPm && (
                  <div className="bg-[#F8FAF9] border border-slate-200 rounded-md p-3.5 text-xs space-y-1">
                    <p className="font-semibold text-[#0F2942]">{selectedPm.displayName} Details</p>
                    <p>
                      <strong>Title:</strong> {selectedPm.accountTitle}
                    </p>
                    <p className="font-mono-tabular">
                      <strong>Account / Wallet #:</strong> {selectedPm.accountNumber}
                    </p>
                    {selectedPm.ibanOrBranch && (
                      <p className="font-mono-tabular">
                        <strong>IBAN / Info:</strong> {selectedPm.ibanOrBranch}
                      </p>
                    )}
                    <p className="text-slate-600 pt-1">{selectedPm.instructions}</p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bank / Wallet Transaction Reference (TID)
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Enter unique TID / Ref ID"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular focus:outline-none focus:ring-2 focus:ring-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Receipt / Screenshot (JPG, PNG, PDF — Optional)
                  </label>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-[#0F2942] hover:file:bg-slate-200"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                  />
                  Hide my name publicly & from the beneficiary (Anonymous Donation)
                </label>

                {donateFeedback && (
                  <div
                    className={`text-xs p-3 rounded border ${
                      donateFeedback.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    {donateFeedback.text}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  {submitting ? 'Submitting Donation...' : 'Submit Donation & Proof'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
