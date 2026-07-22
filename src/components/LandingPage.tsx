import React from 'react';
import sunsetField from '../assets/images/reward_farm_sunset_field_1784612639252.jpg';

interface LandingPageProps {
  authState: 'checking_session' | 'signed_out' | 'signing_in' | 'checking_admin_access' | 'authorized' | 'unauthorized' | 'error';
  authError: string | null;
  onLogin: () => void;
  onLogout: () => void;
  onRetry: () => void;
}

export default function LandingPage({ authState, authError, onLogin, onLogout, onRetry }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-white flex flex-col md:flex-row font-sans" id="landing-page-root">
      {/* Left side: Beautiful green agricultural field at sunset */}
      <div className="md:w-5/12 h-64 md:h-screen relative overflow-hidden" id="landing-image-container">
        <img
          src={sunsetField}
          alt="Reward Farm agricultural sunset field"
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
          id="sunset-field-image"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-white/10" />
      </div>

      {/* Right side: Clean layout */}
      <div className="flex-1 flex flex-col justify-between p-8 md:p-16 lg:p-24 bg-gray-50/20" id="landing-content-container">
        {/* Top spacer / header */}
        <div className="flex justify-between items-center" id="landing-header">
          <div className="flex items-center space-x-2 text-emerald-800 font-semibold tracking-tight" id="logo-branding">
            <span className="text-xl">🌾</span>
            <span className="font-bold text-gray-900 text-sm tracking-wider uppercase">Reward Farm Admin</span>
          </div>
        </div>

        {/* Main call to action */}
        <div className="my-auto max-w-lg space-y-8 py-12" id="landing-main-cta">
          <div className="space-y-4" id="main-headings">
            <div className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-800 text-[10px] font-bold tracking-wider uppercase font-mono" id="version-pill">
              Admin Platform
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-gray-900 tracking-tight leading-tight" id="main-title">
              Reward Farm Admin
            </h1>
            <p className="text-sm md:text-base text-gray-600 leading-relaxed font-normal" id="main-subtitle">
              Configure campaign schedules, verify task responses, manage point redemptions, and monitor user analytics.
            </p>
          </div>

          {/* Interactive Login Area */}
          <div className="border border-gray-150 rounded-2xl p-8 bg-white shadow-md space-y-6 max-w-md" id="login-panel">
            <div id="login-intro" className="space-y-2">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">Reward Farm Admin</h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Sign in with your authorized Google account to continue.
              </p>
            </div>

            {/* Render based on authState */}
            {authState === 'checking_session' && (
              <div className="flex flex-col items-center justify-center py-4 space-y-3" id="checking-session-panel">
                <svg className="animate-spin h-5 w-5 text-emerald-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span className="text-xs text-gray-500 font-medium animate-pulse">Checking session...</span>
              </div>
            )}

            {authState === 'checking_admin_access' && (
              <div className="flex flex-col items-center justify-center py-4 space-y-3" id="checking-admin-panel">
                <svg className="animate-spin h-5 w-5 text-emerald-700" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span className="text-xs text-gray-500 font-medium animate-pulse">Checking administrator access...</span>
              </div>
            )}

            {(authState === 'signed_out' || authState === 'signing_in') && (
              <button
                onClick={onLogin}
                disabled={authState === 'signing_in'}
                className="w-full flex items-center justify-center space-x-3 py-3 px-4 border border-gray-250 hover:border-gray-400 bg-white hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-bold transition-all shadow-sm disabled:opacity-50 active:scale-[0.98] outline-none cursor-pointer"
                id="google-signin-btn"
              >
                {/* Google G Icon */}
                <svg className="h-4 w-4" viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
                  <g transform="matrix(1, 0, 0, 1, 0, 0)">
                    <path d="M21.35,11.1H12v2.7h5.38C17,15.28,15.1,16.5,12,16.5c-3.1,0-5.63-2.12-6.56-5C5.16,10.57,5,10.05,5,9.5c0-0.55,0.16-1.07,0.44-1.5C6.37,5.12,8.9,3,12,3c2,0,3.8,0.7,5.2,1.9l2-2C17.3,1.1,14.8,0,12,0C7.35,0,3.37,2.77,1.56,6.8C1.1,7.84,0.85,8.96,0.85,10.15c0,1.19,0.25,2.31,0.71,3.35c1.81,4.03,5.79,6.8,10.44,6.8c6,0,10.3-4.14,10.3-10.15C22.3,10.15,22.25,10.45,21.35,11.1z" fill="#EA4335" />
                    <path d="M1.56,6.8L1.56,6.8c0.04,0.1,0.09,0.19,0.13,0.29l3.52-2.9C4.31,3.22,3.01,4.87,1.56,6.8z" fill="#FBBC05" />
                    <path d="M12,20.3c-3.1,0-5.63-2.12-6.56-5l-3.52,2.9C3.37,17.23,7.35,20.3,12,20.3z" fill="#34A853" />
                    <path d="M22.3,10.15c0-0.65-0.05-1.3-0.15-1.95H12v3.9h5.8c-0.25,1.35-1,2.5-2.15,3.25l3.4,2.65C21.05,16.05,22.3,13.35,22.3,10.15z" fill="#4285F4" />
                  </g>
                </svg>
                <span>{authState === 'signing_in' ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            )}

            {authState === 'unauthorized' && (
              <div className="space-y-4" id="unauthorized-panel">
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs leading-relaxed font-medium">
                  This Google account is not authorized to access Reward Farm Admin.
                </div>
                <button
                  onClick={onLogout}
                  className="w-full flex items-center justify-center py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-[0.98] outline-none cursor-pointer"
                  id="signout-switch-btn"
                >
                  Use another Google account
                </button>
                <button
                  onClick={onLogout}
                  className="w-full text-center text-xs text-gray-500 hover:text-gray-700 font-medium underline cursor-pointer"
                  id="signout-only-btn"
                >
                  Sign out
                </button>
              </div>
            )}

            {authState === 'error' && (
              <div className="space-y-4" id="error-panel">
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs leading-relaxed font-mono whitespace-pre-wrap">
                  {authError || 'An unknown error occurred during authentication.'}
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={onRetry}
                    className="flex-1 py-2.5 px-4 border border-gray-200 hover:bg-gray-50 text-gray-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    id="retry-btn"
                  >
                    Try again
                  </button>
                  <button
                    onClick={onLogout}
                    className="flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                    id="error-signout-btn"
                  >
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer info */}
        <div className="flex flex-col sm:flex-row justify-between items-center pt-8 border-t border-gray-150 text-xs text-gray-400 space-y-2 sm:space-y-0" id="landing-footer">
          <span id="copyright">© 2026 REWARD FARM. All rights reserved.</span>
        </div>
      </div>
    </div>
  );
}
