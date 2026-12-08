import React, { useState } from 'react';
import { Globe, Loader2, Lock, Mail, Phone, ShieldAlert, X } from 'lucide-react';
import { AuthProvider } from '../types';
import { BLOCKED_COUNTRY_CODES, GLOBAL_COUNTRIES } from '../data/seedData';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegister: (payload: {
    displayName: string;
    username: string;
    emailOrPhone: string;
    authProvider: AuthProvider;
    countryCode: string;
    birthYear: number;
  }) => { ok: boolean; error?: string; blockedRegion?: string };
  onLogin: (identifier: string) => { ok: boolean; error?: string };
  onGoogleSignIn: (opts?: {
    countryCode?: string;
    birthYear?: number;
  }) => Promise<{ ok: boolean; error?: string; blockedRegion?: string }>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onRegister,
  onLogin,
  onGoogleSignIn,
}) => {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [provider, setProvider] = useState<AuthProvider>('google');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [countryCode, setCountryCode] = useState('ES');
  const [birthYear, setBirthYear] = useState('2002');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blockedRegionName, setBlockedRegionName] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentYear = new Date().getFullYear();

  const handleGoogleAction = async (requireConsent: boolean) => {
    setError(null);
    if (BLOCKED_COUNTRY_CODES.has(countryCode)) {
      const c = GLOBAL_COUNTRIES.find((item) => item.code === countryCode);
      setBlockedRegionName(c?.name || countryCode);
      return;
    }

    const parsedYear = Number(birthYear) || 2000;
    if (requireConsent) {
      if (currentYear - parsedYear < 17) {
        setError('Debes tener 17 años o más para crear una cuenta en CarsLive.');
        return;
      }
      if (!acceptedTerms) {
        setError('Debes aceptar explícitamente los Términos de Servicio y Privacidad.');
        return;
      }
    }

    setGoogleBusy(true);
    const res = await onGoogleSignIn({
      countryCode,
      birthYear: parsedYear,
    });
    setGoogleBusy(false);

    if (res.blockedRegion) {
      setBlockedRegionName(res.blockedRegion);
      return;
    }
    if (!res.ok) {
      setError(res.error || 'No se pudo iniciar sesión con Google.');
      return;
    }
    onClose();
  };

  const handleRegisterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (BLOCKED_COUNTRY_CODES.has(countryCode)) {
      const c = GLOBAL_COUNTRIES.find((item) => item.code === countryCode);
      setBlockedRegionName(c?.name || countryCode);
      return;
    }

    const parsedYear = Number(birthYear);
    if (!parsedYear || currentYear - parsedYear < 17) {
      setError('Debes tener 17 años o más para crear una cuenta en CarsLive.');
      return;
    }

    if (!acceptedTerms) {
      setError('Debes aceptar explícitamente los Términos de Servicio y Privacidad.');
      return;
    }

    if (provider === 'google') {
      void handleGoogleAction(true);
      return;
    }

    if (!emailOrPhone.trim()) {
      setError('Ingresa tu correo electrónico o número de teléfono.');
      return;
    }

    const res = onRegister({
      displayName,
      username,
      emailOrPhone,
      authProvider: provider,
      countryCode,
      birthYear: parsedYear,
    });

    if (res.blockedRegion) {
      setBlockedRegionName(res.blockedRegion);
      return;
    }
    if (!res.ok) {
      setError(res.error || 'No se pudo completar el registro.');
      return;
    }
    onClose();
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = onLogin(loginIdentifier);
    if (!res.ok) {
      setError(res.error || 'Credenciales no encontradas.');
      return;
    }
    onClose();
  };

  // Regional Restriction Screen (Israel & Haiti blocked)
  if (blockedRegionName) {
    return (
      <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#121212] border border-[#FE2C55]/40 rounded-3xl p-7 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-[#FE2C55]/15 border border-[#FE2C55]/40 flex items-center justify-center text-[#FE2C55] mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-xl font-extrabold text-white">
              Servicio no disponible en {blockedRegionName}
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Por políticas de disponibilidad regional de CarsLive, el registro y acceso desde{' '}
              <span className="text-white font-semibold">{blockedRegionName}</span> se encuentran restringidos actualmente.
            </p>
          </div>
          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setBlockedRegionName(null);
                setCountryCode('ES');
              }}
              className="flex-1 py-3 rounded-xl bg-[#1E1E1E] text-xs font-semibold text-white"
            >
              Cambiar región
            </button>
            <button
              type="button"
              onClick={() => {
                setBlockedRegionName(null);
                onClose();
              }}
              className="flex-1 py-3 rounded-xl bg-[#FE2C55] text-xs font-bold text-white"
            >
              Entendido
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end md:items-center justify-center p-0 md:p-4">
      <div className="w-full max-w-md max-h-[92dvh] bg-[#121212] border-t md:border border-white/10 rounded-t-3xl md:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between shrink-0">
          <span className="font-display text-lg font-extrabold tracking-tight text-white">
            Cars<span className="text-[#FE2C55]">Live</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar acceso"
            className="w-9 h-9 rounded-full bg-[#1E1E1E] text-zinc-300 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Switch Register / Login */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#1E1E1E] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2.5 rounded-lg text-xs font-bold transition-colors ${
                mode === 'register' ? 'bg-[#FE2C55] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Crear cuenta (17+)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2.5 rounded-lg text-xs font-bold transition-colors ${
                mode === 'login' ? 'bg-[#25F4EE] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Iniciar sesión
            </button>
          </div>

          {mode === 'register' ? (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              {/* 4 Registration Providers */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-zinc-300">
                  Método de registro
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'google', label: 'Google', icon: Globe },
                      { id: 'email', label: 'Correo', icon: Mail },
                      { id: 'phone', label: 'Teléfono', icon: Phone },
                      { id: 'facebook', label: 'Facebook', icon: Globe },
                    ] as const
                  ).map((p) => {
                    const Icon = p.icon;
                    const active = provider === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setProvider(p.id);
                          setError(null);
                        }}
                        className={`py-2 px-1 rounded-xl border text-[11px] font-semibold flex flex-col items-center gap-1 ${
                          active
                            ? 'bg-[#1E1E1E] border-[#25F4EE] text-white'
                            : 'bg-black/40 border-white/10 text-zinc-400'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {provider !== 'google' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-300 mb-1">
                        Nombre visible
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Ej: Sofía Vega"
                        className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-zinc-300 mb-1">
                        @usuario
                      </label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="sofiavega"
                        className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1">
                      {provider === 'phone'
                        ? 'Número de teléfono internacional'
                        : `Correo (${provider === 'facebook' ? 'Facebook' : '@gmail.com, @ru.bk, @outlook.com...'})`}
                    </label>
                    <input
                      type={provider === 'phone' ? 'tel' : 'email'}
                      required
                      value={emailOrPhone}
                      onChange={(e) => setEmailOrPhone(e.target.value)}
                      placeholder={provider === 'phone' ? '+34 612 345 678' : 'usuario@ru.bk'}
                      className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
                    />
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Año de nacimiento (17+)
                  </label>
                  <input
                    type="number"
                    min={1920}
                    max={currentYear}
                    required
                    value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)}
                    className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3 py-2.5 text-sm font-mono-num text-white focus:outline-none focus:border-[#25F4EE]"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1 text-xs font-semibold text-zinc-300 mb-1">
                    <span>País / Región</span>
                    <Lock className="w-3 h-3 text-zinc-400" />
                  </label>
                  <select
                    value={countryCode}
                    onChange={(e) => {
                      const code = e.target.value;
                      setCountryCode(code);
                      if (BLOCKED_COUNTRY_CODES.has(code)) {
                        const c = GLOBAL_COUNTRIES.find((i) => i.code === code);
                        setBlockedRegionName(c?.name || code);
                      }
                    }}
                    className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
                  >
                    {GLOBAL_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="text-[11px] text-zinc-400">
                La región elegida quedará bloqueada permanentemente en tu cuenta. Toda cuenta nueva inicia en Nivel 1 con 0 seguidores, 0 likes y 0 monedas.
              </p>

              {/* Mandatory Terms & 17+ Consent */}
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#1E1E1E] border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 accent-[#FE2C55]"
                />
                <span className="text-xs text-zinc-300 leading-snug">
                  Confirmo que tengo <strong>17 años o más</strong> y acepto explícitamente los Términos de Servicio, Políticas de Privacidad y normas de comunidad de CarsLive.
                </span>
              </label>

              {error && <p className="text-xs text-[#FE2C55] font-medium">{error}</p>}

              <button
                type="submit"
                disabled={googleBusy}
                className="w-full py-3.5 rounded-xl bg-[#FE2C55] disabled:opacity-60 text-white text-sm font-bold hover:opacity-95 flex items-center justify-center gap-2"
              >
                {googleBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Conectando con Google...</span>
                  </>
                ) : provider === 'google' ? (
                  <span>Continuar con Google y comenzar en Nivel 1</span>
                ) : (
                  <span>Registrarme y comenzar en Nivel 1</span>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                disabled={googleBusy}
                onClick={() => void handleGoogleAction(false)}
                className="w-full py-3.5 rounded-xl bg-white text-black text-sm font-bold hover:opacity-95 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {googleBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Conectando con Google...</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-4 h-4" />
                    <span>Iniciar sesión con Google</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-3 text-[11px] text-zinc-500">
                <div className="flex-1 h-px bg-white/10" />
                <span>o entra con tu usuario</span>
                <div className="flex-1 h-px bg-white/10" />
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Correo, teléfono o @usuario
                  </label>
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="Ej: @hana_vlogs o usuario@ru.bk"
                    className="w-full bg-[#1E1E1E] border border-white/10 rounded-xl px-3.5 py-3 text-sm text-white focus:outline-none focus:border-[#25F4EE]"
                  />
                </div>

                {error && <p className="text-xs text-[#FE2C55] font-medium">{error}</p>}

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-[#25F4EE] text-black text-sm font-bold hover:opacity-95"
                >
                  Entrar a mi cuenta
                </button>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <p className="text-[11px] text-zinc-400">
                    Acceso rápido de demostración a creadores precargados:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {['@hana_vlogs', '@volt_gaming', '@carsliveoficial'].map((handle) => (
                      <button
                        key={handle}
                        type="button"
                        onClick={() => {
                          onLogin(handle);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#1E1E1E] border border-white/10 text-xs text-zinc-200 hover:border-white/30"
                      >
                        {handle}
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
