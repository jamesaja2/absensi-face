'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { GoogleOAuthProvider, useGoogleLogin } from '@react-oauth/google';
import { authApi } from '@/lib/api';
import toast from 'react-hot-toast';
import { ArrowLeft } from 'lucide-react';

const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  '961412708536-r7d1390rqd66hrnkgq9dctb58ur5rnh0.apps.googleusercontent.com';

function GoogleSignInButton({
  disabled,
  loading,
  onStart,
  onSuccess,
  onError,
}: {
  disabled: boolean;
  loading: boolean;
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
      disabled={disabled || loading}
      onClick={() => {
        onStart();
        login();
      }}
      className="w-full h-11 flex items-center justify-center gap-2.5 px-4 bg-white hover:bg-slate-50 active:bg-slate-100 border border-slate-300 rounded-md text-sm font-medium text-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {loading ? (
        <>
          <div className="w-4 h-4 border-2 border-slate-300 border-t-[#0051C3] rounded-full animate-spin" />
          <span>Memverifikasi akun Google...</span>
        </>
      ) : (
        <>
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
        </>
      )}
    </button>
  );
}

function AdminLoginContent() {
  const router = useRouter();
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    if (token) {
      authApi
        .verify()
        .then(() => router.replace('/admin/dashboard'))
        .catch(() => {
          localStorage.removeItem('admin_token');
          localStorage.removeItem('admin_user');
        });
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

  return (
    <main className="min-h-screen bg-[#F7F8FA] flex flex-col justify-center items-center px-4 py-10 font-sans text-slate-900">
      <div className="w-full max-w-[400px]">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-4">
            <img src="/logo.png" alt="PUSTEKOM" className="h-12 object-contain" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Sistem Presensi Kapel
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            by PUSTEKOM
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white border border-slate-200 rounded-lg p-7 space-y-5">
          <div className="text-center">
            <h2 className="text-sm font-semibold text-slate-900">Masuk ke Dashboard</h2>
            <p className="text-xs text-slate-500 mt-1">
              Gunakan akun Google yang telah terdaftar oleh admin.
            </p>
          </div>

          <GoogleSignInButton
            disabled={googleLoading}
            loading={googleLoading}
            onStart={() => setGoogleLoading(true)}
            onSuccess={handleGoogleAccessToken}
            onError={(msg) => {
              setGoogleLoading(false);
              toast.error(msg);
            }}
          />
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
