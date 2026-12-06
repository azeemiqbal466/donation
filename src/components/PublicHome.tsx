import { ArrowRight, CheckCircle2, FileCheck2, Search, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';
import type { DonationRequestItem, PublicOverviewData } from '../types/index.ts';
import { formatDate, formatPKR } from '../utils/format.ts';

export function PublicHome({ initialRequestsMode = false }: { initialRequestsMode?: boolean }) {
  const { navigate, user } = useAuth();
  const [overview, setOverview] = useState<PublicOverviewData | null>(null);
  const [requests, setRequests] = useState<DonationRequestItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [city, setCity] = useState('');
  const [urgency, setUrgency] = useState('');

  // Contact form
  const [contactForm, setContactForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [contactStatus, setContactStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [contactSubmitting, setContactSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const ov = await apiRequest<PublicOverviewData>('/api/public/overview');
      setOverview(ov);
      const reqRes = await apiRequest<{ requests: DonationRequestItem[] }>('/api/public/requests');
      setRequests(reqRes.requests);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const applyFilters = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (categoryId) params.set('categoryId', categoryId);
    if (city.trim()) params.set('city', city.trim());
    if (urgency) params.set('urgency', urgency);
    const res = await apiRequest<{ requests: DonationRequestItem[] }>(
      `/api/public/requests?${params.toString()}`
    );
    setRequests(res.requests);
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactSubmitting(true);
    setContactStatus(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/public/contact', {
        method: 'POST',
        body: JSON.stringify(contactForm),
      });
      setContactStatus({ type: 'ok', text: res.message });
      setContactForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      setContactStatus({ type: 'err', text: (err as Error).message });
    } finally {
      setContactSubmitting(false);
    }
  };

  const stats = overview?.stats || {
    totalDonationsPKR: 0,
    totalDonationTransactions: 0,
    verifiedRequestsCount: 0,
    completedRequestsCount: 0,
    donorsCount: 0,
    verifiedRecipientsCount: 0,
  };

  return (
    <div className="bg-[#F8FAF9]">
      {/* Hero Section (hidden if dedicated /requests view) */}
      {!initialRequestsMode && (
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-semibold tracking-wider uppercase text-emerald-700">
                Verified Charity · Open Expense Ledger
              </p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#0F2942] leading-[1.12]">
                Donate With Trust. See Where It Goes.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Connect directly with identity-verified beneficiaries and registered NGOs across Pakistan. Every
                rupee donated is recorded with a unique transaction ID and backed by uploaded expense bills.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/requests')}
                  className="px-6 py-3 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  Donate Now
                  <ArrowRight className="w-4 h-4" />
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => navigate('/signup')}
                    className="px-5 py-3 text-sm font-semibold text-[#0F2942] border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Register as Beneficiary / NGO
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full min-h-[340px] rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src="/src/assets/images/hero_community_aid_1796555341770.jpg"
                  alt="Volunteers organizing verified food and school supply rations"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F2942]/75 via-[#0F2942]/15 to-transparent flex items-end p-6">
                  <p className="text-sm text-white font-medium max-w-md">
                    Every active appeal passes CNIC, proof-of-need, and administrator document verification before
                    appearing to donors.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Real Database Statistics Strip */}
          <div className="border-t border-slate-200 bg-[#F8FAF9]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs font-medium text-slate-500">Total Verified Donations</p>
                <p className="text-2xl font-bold text-[#0F2942] font-mono-tabular mt-1">
                  {formatPKR(stats.totalDonationsPKR)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Verified Active Requests</p>
                <p className="text-2xl font-bold text-emerald-700 font-mono-tabular mt-1">
                  {stats.verifiedRequestsCount}
                  <span className="text-xs font-normal text-slate-500 ml-2">
                    ({stats.completedRequestsCount} completed)
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Registered Donors</p>
                <p className="text-2xl font-bold text-[#0F2942] font-mono-tabular mt-1">
                  {stats.donorsCount}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Verified Beneficiaries & NGOs</p>
                <p className="text-2xl font-bold text-[#0F2942] font-mono-tabular mt-1">
                  {stats.verifiedRecipientsCount}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Browse & Featured Verified Donation Requests */}
      <section id="featured-requests" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Admin-Verified Appeals
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942] mt-1">
              {initialRequestsMode ? 'Browse Verified Donation Requests' : 'Featured Verified Requests'}
            </h2>
          </div>
          {!initialRequestsMode && (
            <button
              type="button"
              onClick={() => navigate('/requests')}
              className="text-sm font-semibold text-[#0F2942] hover:text-emerald-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              View all verified requests <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Search & Filter Toolbar */}
        <form
          onSubmit={applyFilters}
          className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, need, or city..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
          >
            <option value="">All Categories</option>
            {(overview?.categories || []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Filter by city (e.g. Lahore)"
            className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
          />
          <div className="flex gap-2">
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value)}
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700"
            >
              <option value="">Any Urgency</option>
              <option value="normal">Normal</option>
              <option value="urgent">Urgent</option>
              <option value="critical">Critical</option>
            </select>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] rounded-md transition-colors cursor-pointer"
            >
              Filter
            </button>
          </div>
        </form>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-white border border-slate-200 rounded-lg p-5 h-72 animate-pulse" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
            <ShieldCheck className="w-8 h-8 text-emerald-700 mx-auto" />
            <h3 className="text-lg font-semibold text-[#0F2942]">No Verified Requests Currently Listed</h3>
            <p className="text-sm text-slate-600 max-w-lg mx-auto">
              All public appeals appear here strictly after administrator identity and document verification. Register as
              a Beneficiary or NGO to submit a verified request, or adjust your search filters.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryId('');
                  setCity('');
                  setUrgency('');
                  loadData();
                }}
                className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
              >
                Reset Filters
              </button>
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 cursor-pointer"
              >
                Submit a Verification Request
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {requests.map((req) => {
              const pct = Math.min(100, Math.round((req.collectedAmount / req.requiredAmount) * 100));
              const remaining = Math.max(0, req.requiredAmount - req.collectedAmount);
              return (
                <article
                  key={req._id}
                  className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col justify-between hover:border-emerald-700/50 transition-colors"
                >
                  <div>
                    <div className="h-44 bg-slate-100 border-b border-slate-200 overflow-hidden">
                      {req.coverImageDocId ? (
                        <img
                          src={`/api/documents/${req.coverImageDocId}/file`}
                          alt={req.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-emerald-50 text-slate-500 p-4 text-center">
                          <FileCheck2 className="w-8 h-8 text-emerald-700 mb-2" />
                          <span className="text-xs font-medium text-slate-600">
                            {req.categoryId?.name || 'Verified Appeal'}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>
                          {req.categoryId?.name || 'General'} · {req.city}
                        </span>
                        <span className="font-semibold text-emerald-700">
                          {req.status === 'completed' ? 'Goal Completed' : 'Verified'}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-[#0F2942] leading-snug line-clamp-2">{req.title}</h3>
                      <p className="text-sm text-slate-600 line-clamp-2">{req.description}</p>

                      <div className="text-xs text-slate-500">
                        Recipient:{' '}
                        <span className="font-medium text-slate-700">
                          {req.beneficiaryId?.organizationName || req.beneficiaryId?.name}
                        </span>
                        {req.urgency !== 'normal' && (
                          <span> · Urgency: {req.urgency.toUpperCase()}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="p-5 pt-0 space-y-3">
                    <div className="space-y-1.5">
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-700 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono-tabular">
                        <span className="font-semibold text-[#0F2942]">{formatPKR(req.collectedAmount)} raised</span>
                        <span className="text-slate-500">of {formatPKR(req.requiredAmount)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>Remaining: {formatPKR(remaining)}</span>
                        <span>Due {formatDate(req.deadline)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => navigate(`/requests/${req._id}`)}
                      className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] rounded-md transition-colors cursor-pointer"
                    >
                      {req.status === 'completed' ? 'View Transparency Ledger' : 'View Details & Donate'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {!initialRequestsMode && (
        <>
          {/* How It Works */}
          <section id="how-it-works" className="bg-white border-y border-slate-200 py-14">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">How It Works</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942] mt-1">
                  Four accountable steps from registration to verified impact
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                  {
                    step: '01. Register',
                    desc: 'Donors, beneficiaries, and NGOs create role-based accounts with email code verification.',
                  },
                  {
                    step: '02. Verify',
                    desc: 'Administrators inspect CNIC, proof of need, and NGO certificates before approving any appeal.',
                  },
                  {
                    step: '03. Donate',
                    desc: 'Donors contribute in PKR via Bank Transfer, JazzCash, or Easypaisa and receive a unique transaction ID.',
                  },
                  {
                    step: '04. Track',
                    desc: 'Beneficiaries post bill-backed fund usage updates so donors see exactly how money was spent.',
                  },
                ].map((item) => (
                  <div key={item.step} className="border border-slate-200 rounded-lg p-6 bg-[#F8FAF9] space-y-2">
                    <h3 className="text-lg font-bold text-[#0F2942]">{item.step}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Donation Categories */}
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Causes Supported</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942] mt-1">Donation Categories</h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                  <img
                    src="/src/assets/images/category_education_books_1796555342430.jpg"
                    alt="Education books and classroom supplies"
                    referrerPolicy="no-referrer"
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-4">
                    <h3 className="font-bold text-[#0F2942]">Education & Schooling</h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Tuition fees, textbooks, and classroom support with verified school fee receipts.
                    </p>
                  </div>
                </div>
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                  <img
                    src="/src/assets/images/category_medical_clinic_1796555342387.jpg"
                    alt="Community medical dispensary and healthcare supplies"
                    referrerPolicy="no-referrer"
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-4">
                    <h3 className="font-bold text-[#0F2942]">Medical & Healthcare</h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Hospital treatments, diagnostics, and essential medicines backed by pharmacy bills.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(overview?.categories || []).map((cat) => (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => {
                      setCategoryId(cat._id);
                      navigate('/requests');
                    }}
                    className="text-left bg-white border border-slate-200 hover:border-emerald-700 rounded-lg p-6 transition-colors flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <h3 className="text-base font-bold text-[#0F2942]">{cat.name}</h3>
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                        {cat.description || 'Verified community appeals in this category.'}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700 mt-4 inline-flex items-center gap-1">
                      Browse {cat.name} requests <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Transparency & Verification Section */}
          <section id="transparency" className="bg-white border-y border-slate-200 py-14">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6">
                <div className="rounded-lg overflow-hidden border border-slate-200">
                  <img
                    src="/src/assets/images/how_verification_desk_1796555341885.jpg"
                    alt="Document verification and financial audit review desk"
                    referrerPolicy="no-referrer"
                    className="w-full h-80 object-cover"
                  />
                </div>
              </div>
              <div className="lg:col-span-6 space-y-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">
                  Accountability Protocol
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942]">
                  How we verify every beneficiary and protect every transaction
                </h2>
                <ul className="space-y-3 text-sm text-slate-600">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Identity & Need Audit:</strong> Every beneficiary and NGO submits CNIC and proof-of-need
                      documents stored privately for administrator review before account activation.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Immutable Payment Ledger:</strong> Duplicate transaction references are blocked, and
                      confirmed donation records cannot be altered.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <span>
                      <strong>Bill-Backed Usage Tracking:</strong> Recipients cannot report spending above collected
                      funds, and duplicate invoice references are automatically rejected.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          </section>

          {/* NGO Partners Section */}
          <section id="ngo-partners" className="max-w-7xl mx-auto px-4 sm:px-6 py-14 space-y-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Verified Partners</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942] mt-1">Registered NGO Partners</h2>
            </div>

            {!overview?.ngoPartners || overview.ngoPartners.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-lg p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-[#0F2942]">Partner with Transparent Donation System</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Verified NGOs appear here after registering with their official registration certificate and
                    receiving administrator approval.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/signup')}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] rounded-md whitespace-nowrap cursor-pointer"
                >
                  Apply as Verified NGO
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {overview.ngoPartners.map((ngo) => (
                  <div key={ngo._id} className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
                    <p className="text-xs font-medium text-emerald-700">
                      Verified NGO · Reg #{ngo.registrationNumber}
                    </p>
                    <h3 className="text-lg font-bold text-[#0F2942]">{ngo.organizationName || ngo.name}</h3>
                    <p className="text-xs text-slate-500">{ngo.city}</p>
                    <p className="text-sm text-slate-600 pt-1">
                      {ngo.missionStatement || 'Verified non-profit partner delivering community aid.'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Contact Section */}
          <section id="contact" className="bg-white border-t border-slate-200 py-14">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-5 space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Support & Inquiries</p>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F2942]">Contact Our Verification Team</h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Have questions about donor receipts, NGO onboarding, or suspicious appeal reporting? Send us a message
                  and our administrative team will review it promptly.
                </p>
                <div className="pt-2 space-y-1.5 text-sm text-slate-700">
                  <p>
                    <strong>Location:</strong> Superior Group of Colleges, Sheikhupura, Pakistan
                  </p>
                  <p>
                    <strong>Project Reference:</strong> 23-GCUF-BSCS-08
                  </p>
                </div>
              </div>

              <div className="lg:col-span-7">
                <form
                  onSubmit={handleContactSubmit}
                  className="bg-[#F8FAF9] border border-slate-200 rounded-lg p-6 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                      <input
                        type="text"
                        required
                        value={contactForm.name}
                        onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={contactForm.email}
                        onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                    <input
                      type="text"
                      required
                      value={contactForm.subject}
                      onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Message</label>
                    <textarea
                      rows={4}
                      required
                      value={contactForm.message}
                      onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
                    />
                  </div>

                  {contactStatus && (
                    <p
                      className={`text-sm px-3 py-2 rounded border ${
                        contactStatus.type === 'ok'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border-red-200 text-red-800'
                      }`}
                    >
                      {contactStatus.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={contactSubmitting}
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
                  >
                    {contactSubmitting ? 'Sending...' : 'Send Message'}
                  </button>
                </form>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
