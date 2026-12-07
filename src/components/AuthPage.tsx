import React, { useState } from 'react';
import { Gamepad2, Shield, Trophy, Users } from 'lucide-react';
import { APPLICATION_NAME } from '../constants/brand';

interface AuthPageProps {
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (
    clubName: string,
    email: string,
    password: string
  ) => Promise<{ requiresEmailConfirmation: boolean }>;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onSignIn, onSignUp }) => {
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [clubName, setClubName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      if (mode === 'signUp') {
        if (!clubName.trim()) {
          setError('Kulüp / üniversite adı zorunludur.');
          return;
        }
        const result = await onSignUp(clubName.trim(), email.trim(), password);
        if (result.requiresEmailConfirmation) {
          setMessage('Kayıt alındı. Devam etmek için e-posta adresinizi doğrulayın.');
        }
      } else {
        await onSignIn(email.trim(), password);
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'İşlem tamamlanamadı.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090b11] px-4 py-10 text-zinc-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(159,18,57,0.2),transparent_55%)]" />
      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-2xl border border-zinc-800 bg-[#11141c]/95 shadow-[0_30px_120px_rgba(0,0,0,0.55)] lg:grid-cols-[1.05fr_0.95fr]">
        <section className="hidden flex-col justify-between border-r border-zinc-800 bg-[linear-gradient(145deg,rgba(127,29,29,0.28),rgba(17,20,28,0.4)_55%)] p-10 lg:flex">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-700/70 bg-rose-950/60 text-rose-200">
                <Gamepad2 className="h-5 w-5" />
              </div>
              <div className="font-bold tracking-wide">{APPLICATION_NAME}</div>
            </div>
            <h1 className="mt-16 max-w-md text-4xl font-black leading-tight">
              Kulübünün espor dünyasını tek panelden yönet.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-6 text-zinc-400">
              Takımlar, oyuncular, oyunlar ve turnuvalar yalnızca hesabına ait güvenli çalışma alanında saklanır.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs text-zinc-400">
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3">
              <Users className="mb-2 h-4 w-4 text-rose-300" /> Kadro yönetimi
            </div>
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3">
              <Trophy className="mb-2 h-4 w-4 text-amber-300" /> Turnuva merkezi
            </div>
            <div className="rounded-xl border border-zinc-800 bg-black/20 p-3">
              <Shield className="mb-2 h-4 w-4 text-emerald-300" /> İzole kulüp alanı
            </div>
          </div>
        </section>

        <section className="p-6 sm:p-9">
          <div className="mb-7 lg:hidden">
            <div className="flex items-center gap-2 text-sm font-bold tracking-wide">
              <Gamepad2 className="h-5 w-5 text-rose-300" /> {APPLICATION_NAME}
            </div>
          </div>
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-rose-300">
              Supabase Kulüp Alanı
            </p>
            <h2 className="mt-2 text-2xl font-bold">
              {mode === 'signIn' ? 'Tekrar hoş geldin' : 'Yeni kulüp oluştur'}
            </h2>
            <p className="mt-2 text-sm text-zinc-400">
              {mode === 'signIn'
                ? 'Kulüp paneline erişmek için hesabınla giriş yap.'
                : 'Kulüp verileri ayrı ve güvenli bir çalışma alanında tutulur.'}
            </p>
          </div>

          <div className="mb-5 grid grid-cols-2 rounded-lg border border-zinc-800 bg-[#0b0d12] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('signIn');
                setError('');
                setMessage('');
              }}
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                mode === 'signIn' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Giriş Yap
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signUp');
                setError('');
                setMessage('');
              }}
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                mode === 'signUp' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Yeni Kulüp Kaydı
            </button>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {mode === 'signUp' && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">Kulüp / Üniversite Adı</span>
                <input
                  type="text"
                  autoComplete="organization"
                  value={clubName}
                  onChange={(event) => setClubName(event.target.value)}
                  placeholder="Örn. Bozok Espor"
                  className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2.5 text-sm text-white outline-none focus:border-rose-700"
                  required
                />
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">E-posta</span>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="yonetici@universite.edu.tr"
                className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2.5 text-sm text-white outline-none focus:border-rose-700"
                required
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-zinc-300">Şifre</span>
              <input
                type="password"
                autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={6}
                className="w-full rounded-lg border border-zinc-700 bg-[#0b0d12] px-3 py-2.5 text-sm text-white outline-none focus:border-rose-700"
                required
              />
              {mode === 'signUp' && <span className="mt-1 block text-[11px] text-zinc-500">En az 6 karakter</span>}
            </label>

            {error && <div role="alert" className="rounded-lg border border-rose-800 bg-rose-950/40 px-3 py-2 text-sm text-rose-200">{error}</div>}
            {message && <div role="status" className="rounded-lg border border-emerald-800 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-200">{message}</div>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-rose-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-wait disabled:opacity-60"
            >
              {submitting ? 'Lütfen bekleyin...' : mode === 'signIn' ? 'Giriş Yap' : 'Kulübü Oluştur'}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
};
