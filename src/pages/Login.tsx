import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Mail,
  KeyRound,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DEMO_MODE, DEMO_OTP } from '../firebase/config';
import { DEMO_USERS } from '../firebase/seed';
import { RoleBadge } from '../components/common/RoleBadge';
import { PrototypeDisclaimer } from '../components/common/PrototypeDisclaimer';
import { useViewportProfile } from '../hooks/useViewportProfile';

export const Login: React.FC = () => {
  const { loginWithEmail, verifyOtp, error, pendingEmail, resetAuthState, isLoading } = useAuth();
  const navigate = useNavigate();
  const viewport = useViewportProfile();
  const isCompactHeight = viewport.heightTier === 'short' || viewport.isLandscapePhone;

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'EMAIL' | 'OTP'>(pendingEmail ? 'OTP' : 'EMAIL');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const res = await loginWithEmail(email);
    if (res.success) {
      setStep('OTP');
      // Autofill demo OTP for quick testing convenience if DEMO_MODE is true
      if (DEMO_MODE) {
        setOtp(DEMO_OTP);
      }
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const res = await verifyOtp(otp);
    if (res.success && res.user) {
      // Redirect to authorized role dashboard
      switch (res.user.role) {
        case 'SUPER_ADMIN':
          navigate('/super-admin');
          break;
        case 'ADMIN':
          navigate('/admin');
          break;
        case 'FACULTY':
          navigate('/faculty');
          break;
        case 'STUDENT':
          navigate('/student');
          break;
        default:
          navigate('/student');
      }
    } else if (res.error) {
      setLocalError(res.error);
    }
  };

  const handleQuickDemoSelect = (demoEmail: string) => {
    setEmail(demoEmail);
    setLocalError(null);
  };

  return (
    <div className="app-shell bg-slate-50 flex flex-col justify-between pb-safe">
      <PrototypeDisclaimer />

      <div className="flex-1 flex items-center justify-center px-[var(--page-px)] py-[var(--page-py)]">
        <div className={`max-w-md w-full animate-fade-in ${isCompactHeight ? 'space-y-3' : 'space-y-4 sm:space-y-6'}`}>
          {/* Header & Logo */}
          <div className="text-center">
            <div
              className={`inline-flex items-center justify-center rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-700 text-white shadow-lg shadow-blue-500/20 ${
                isCompactHeight
                  ? 'w-11 h-11 mb-2 ring-4 ring-blue-50'
                  : 'w-12 h-12 sm:w-16 sm:h-16 mb-2.5 sm:mb-4 ring-4 sm:ring-8 ring-blue-50'
              }`}
            >
              <GraduationCap className={isCompactHeight ? 'w-6 h-6' : 'w-6 h-6 sm:w-9 sm:h-9'} />
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              CampusMitra
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5 sm:mt-1">
              Role-Based Smart College Campus Web App
            </p>
          </div>

          {/* Main Card */}
          <div className="bg-white rounded-2xl sm:rounded-3xl shadow-xl shadow-slate-200/50 border border-slate-200/80 adaptive-card">
            {/* Step 1: Email Form */}
            {step === 'EMAIL' && (
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="email" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      College Email ID
                    </label>
                    <span className="text-[11px] text-slate-400">Pre-registered accounts only</span>
                  </div>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-5 h-5" />
                    </div>
                    <input
                      id="email"
                      type="email"
                      required
                      placeholder="e.g. student@campusmitra.edu"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="block w-full pl-10 pr-3.5 py-3 border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    />
                  </div>
                </div>

                {/* Error Banner */}
                {(localError || error) && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 animate-fade-in">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                    <div>
                      <p className="font-semibold">Login Error</p>
                      <p className="mt-0.5 leading-relaxed">{localError || error}</p>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading || !email}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl text-sm shadow-md shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Send Verification OTP</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Step 2: OTP Form */}
            {step === 'OTP' && (
              <form onSubmit={handleOtpSubmit} className="space-y-4">
                <div className="text-center pb-2">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-50 text-blue-600 mb-2">
                    <KeyRound className="w-6 h-6" />
                  </div>
                  <h2 className="text-base font-bold text-slate-900">Enter Verification OTP</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sent to <span className="font-semibold text-slate-700">{pendingEmail || email}</span>
                  </p>
                  {DEMO_MODE && (
                    <div className="mt-2 inline-block px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-[11px] font-medium text-amber-800">
                      Demo Mode OTP: <strong className="font-bold">{DEMO_OTP}</strong>
                    </div>
                  )}
                </div>

                <div>
                  <input
                    id="otp"
                    type="text"
                    maxLength={6}
                    required
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="block w-full text-center tracking-widest text-xl font-bold py-3 border border-slate-200 rounded-xl placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>

                {/* Error Banner */}
                {(localError || error) && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 animate-fade-in">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                    <div>
                      <p className="font-semibold">Verification Failed</p>
                      <p className="mt-0.5 leading-relaxed">{localError || error}</p>
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('EMAIL');
                      resetAuthState();
                      setLocalError(null);
                    }}
                    className="flex-1 py-3 px-4 border border-slate-200 text-slate-700 font-medium rounded-xl text-xs hover:bg-slate-50 transition-colors"
                  >
                    Change Email
                  </button>

                  <button
                    type="submit"
                    disabled={isLoading || otp.length < 6}
                    className="flex-2 flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold rounded-xl text-sm shadow-md shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    {isLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <span>Verify & Login</span>
                        <CheckCircle2 className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Quick Demo Accounts Selection */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  1-Click Demo Personas
                </span>
                <span className="text-[10px] text-blue-600 font-semibold bg-blue-50 px-2 py-0.5 rounded-full">
                  Instant Test
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEMO_USERS.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => handleQuickDemoSelect(user.email)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      email === user.email
                        ? 'border-blue-500 bg-blue-50/50 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <RoleBadge
                        role={user.role}
                        size="sm"
                        isSuperAdmin={user.isSuperAdmin}
                        isHOD={user.isHOD}
                      />
                    </div>
                    <p className="text-xs font-semibold text-slate-800 truncate">{user.fullName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Features */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] sm:text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              Role-checked Routing
            </span>
            <span className="hidden min-[360px]:inline">&bull;</span>
            <span className="flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-blue-500" />
              Web &amp; Android Ready
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
