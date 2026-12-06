import { X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';

export function Footer() {
  const { navigate } = useAuth();
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'about' | null>(null);

  const scrollToContact = () => {
    navigate('/');
    setTimeout(() => {
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
    }, 80);
  };

  return (
    <>
      <footer className="bg-[#0F2942] text-slate-200 border-t border-slate-800 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-2 space-y-3">
            <h3 className="text-lg font-bold text-white tracking-tight">Transparent Donation System</h3>
            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              Donate With Trust. See Where It Goes. Connecting compassionate donors with verified
              beneficiaries and registered NGOs through document verification and open expense tracking.
            </p>
            <p className="text-xs text-slate-400">
              BSCS Final Year Design Project (2023–2027) · Superior Group of Colleges Sheikhupura (GCUF) · Project ID: 23-GCUF-BSCS-08
            </p>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold text-white">Platform</h4>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/requests')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Verified Requests
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('about')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  About Us
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={scrollToContact}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Contact
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/signup')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Join as Donor / NGO
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h4 className="text-sm font-semibold text-white">Governance & Legal</h4>
            <ul className="space-y-2 text-sm text-slate-300">
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Privacy Policy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Terms & Conditions
                </button>
              </li>
              <li className="pt-2 border-t border-slate-700/70">
                <button
                  type="button"
                  onClick={() => navigate('/admin/login')}
                  className="text-xs text-amber-300 hover:text-amber-200 underline underline-offset-4 cursor-pointer"
                >
                  Admin Login
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800/80 py-4 px-4 sm:px-6">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
            <span>© {new Date().getFullYear()} Transparent Donation System. All rights reserved.</span>
            <span>All transactions audited in PKR with verified expense records.</span>
          </div>
        </div>
      </footer>

      {legalModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-200 max-w-xl w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-[#0F2942]">
                {legalModal === 'privacy'
                  ? 'Privacy Policy'
                  : legalModal === 'terms'
                  ? 'Terms & Conditions'
                  : 'About Transparent Donation System'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-sm text-slate-600 space-y-3 leading-relaxed max-h-[60vh] overflow-y-auto">
              {legalModal === 'privacy' && (
                <>
                  <p>
                    Sensitive verification documents (CNIC copies, medical proof, and NGO certificates) are stored
                    privately and can only be inspected by the document owner and authorized system administrators.
                  </p>
                  <p>
                    Donors may choose anonymity when contributing; when selected, donor identity is hidden from
                    beneficiaries and public feeds while preserving internal financial audit logs.
                  </p>
                </>
              )}
              {legalModal === 'terms' && (
                <>
                  <p>
                    Beneficiaries and NGOs must submit authentic documentation and may only log verified expenses up to
                    the total PKR collected for an approved request. Duplicate transaction references or duplicate bills
                    are strictly prohibited.
                  </p>
                  <p>
                    Confirmed donation ledger entries are immutable. Administrators retain authority to suspend
                    suspicious requests or accounts following audit review.
                  </p>
                </>
              )}
              {legalModal === 'about' && (
                <>
                  <p>
                    Transparent Donation System (Project ID: 23-GCUF-BSCS-08) is a role-based humanitarian donation
                    platform designed to eliminate opacity in charitable giving by connecting verified recipients with
                    donors and providing bill-backed fund usage accountability.
                  </p>
                  <p>
                    Developed as a BSCS Final Year Design Project (Session 2023–2027) at Superior Group of Colleges
                    Sheikhupura, affiliated with Government College University Faisalabad (GCUF).
                  </p>
                </>
              )}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#0F2942] rounded-md cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
