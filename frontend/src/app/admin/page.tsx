'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';
import { authApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';

const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  '961412708536-r7d1390rqd66hrnkgq9dctb58ur5rnh0.apps.googleusercontent.com';

function GoogleSignInButton({
  disabled,
  onStart,
  onSuccess,
  onError,
}: {
  disabled: boolean;
  onStart: () => void;
  onSuccess: (accessToken: string) => void;
  onError: (message: string) => void;
}) {
  const login = useGoogleLogin({
    onSuccess: (tokenResponse) => {
      if (tokenResponse?.access_token) {
        onSuccess(tokenResponse.access_token);
      } else {
        onError('Token Google tidak ditemukan.');
      }
    },
    onError: (err) => {
      console.error('Google SSO error:', err);
      onError('Login dengan Google dibatalkan atau gagal.');
    },
    onNonOAuthError: (err) => {
      if (err?.type === 'popup_closed') {
        onError('Jendela login Google ditutup.');
      } else {
        onError('Popup Google diblokir browser. Izinkan popup untuk situs ini.');
      }
    },
    scope: 'openid email profile',
  });

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        onStart();
        login();
      }}
      className="w-full h-10 flex items-center justify-center gap-2.5 px-4 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-300 rounded-md text-sm font-medium text-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        />
      </svg>
      <span>Continue with Google</span>
    </button>
  );
}

function AdminLoginContent() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (token) {
      authApi
        .verify()
        .then(() => router.replace('/admin/dashboard'))
        .catch(() => localStorage.removeItem('admin_token'));
    }
  }, [router]);

  const handleGoogleAccessToken = async (accessToken: string) => {
    setGoogleLoading(true);
    try {
      const res = await authApi.googleLogin({ access_token: accessToken });
      localStorage.setItem('admin_token', res.data.token);
      localStorage.setItem('admin_user', JSON.stringify(res.data.user));
      toast.success(`Selamat datang, ${res.data.user.name}`);
      router.push('/admin/dashboard');
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Login Google SSO gagal';
      toast.error(msg, { duration: 5000 });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      toast.error('Masukkan username dan password');
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.login(username, password);
      localStorage.setItem('admin_token', res.data.token);
      localStorage.setItem('admin_user', JSON.stringify(res.data.user));
      toast.success(`Selamat datang, ${res.data.user.name || res.data.user.username}`);
      router.push('/admin/dashboard');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Username atau password salah');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center items-center px-4 py-10 font-sans text-slate-900">
      <div className="w-full max-w-[400px]">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-4">
            <img src="/logo.png" alt="PUSTEKOM" className="h-12 object-contain" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Masuk ke PUSTEKOM
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Dashboard Manajemen Presensi
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white border border-slate-200 rounded-lg p-7">
          {/* Google SSO */}
          <GoogleSignInButton
            disabled={loading || googleLoading}
            onStart={() => setGoogleLoading(true)}
            onSuccess={handleGoogleAccessToken}
            onError={(msg) => {
              setGoogleLoading(false);
              toast.error(msg);
            }}
          />

          {/* Divider */}
          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-3 text-slate-400">atau</span>
            </div>
          </div>

          {/* Local Credential Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                required
                autoComplete="username"
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none text-slate-900 placeholder:text-slate-400 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-slate-300 rounded-md focus:border-[#0051C3] focus:ring-1 focus:ring-[#0051C3] outline-none text-slate-900 placeholder:text-slate-400 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || googleLoading}
              className="w-full h-10 px-4 bg-[#0051C3] hover:bg-[#0041A3] text-white text-sm font-medium rounded-md transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Memproses...</span>
                </>
              ) : (
                <span>Masuk</span>
              )}
            </button>
          </form>
        </div>

        {/* Back Link */}
        <div className="mt-5 flex items-center justify-center">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 transition-colors font-medium"
          >
            <ArrowLeft size={13} />
            <span>Kembali ke Halaman Presensi</span>
          </a>
        </div>
      </div>
    </main>
  );
}

export default function AdminLoginPage() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AdminLoginContent />
    </GoogleOAuthProvider>
  );
}
