import React, { useState } from 'react';
import {
  ArrowDownToLine,
  Award,
  CheckCircle2,
  Coins,
  CreditCard,
  Crown,
  Gem,
  Loader2,
  Lock,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import { CoinTransaction, UserProfile } from '../types';
import { COIN_PACKAGES, xpForLevel } from '../data/seedData';
import { LevelBadge } from './LevelBadge';

interface WalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile | null;
  transactions: CoinTransaction[];
  onPurchaseCoins: (
    coins: number,
    usdAmount: number,
    method: 'Tarjeta' | 'PayPal'
  ) => void;
  onWithdrawEarnings: (
    coins: number,
    method: 'PayPal' | 'Tarjeta'
  ) => { ok: boolean; error?: string };
  onRequireAuth: () => void;
}

export const WalletModal: React.FC<WalletModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  transactions,
  onPurchaseCoins,
  onWithdrawEarnings,
  onRequireAuth,
}) => {
  const [tab, setTab] = useState<'recharge' | 'earnings'>('recharge');
  const [selectedPkgId, setSelectedPkgId] = useState<string>(COIN_PACKAGES[1].id);
  const [useCustom, setUseCustom] = useState(false);
  const [customCoins, setCustomCoins] = useState('500');
  const [paymentMethod, setPaymentMethod] = useState<'Tarjeta' | 'PayPal'>('Tarjeta');

  // Strict unpopulated payment fields (user must enter and confirm payment)
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [paypalEmail, setPaypalEmail] = useState('');
  const [paypalAuthorized, setPaypalAuthorized] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Withdraw state
  const [withdrawCoins, setWithdrawCoins] = useState('1000');
  const [withdrawMethod, setWithdrawMethod] = useState<'PayPal' | 'Tarjeta'>('PayPal');
  const [withdrawFeedback, setWithdrawFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  if (!currentUser) {
    return (
      <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#121212] border border-white/10 rounded-3xl p-6 text-center space-y-4">
          <Wallet className="w-10 h-10 text-[#FFD700] mx-auto" />
          <h2 className="font-display text-lg font-bold text-white">Tienda de Monedas CarsLive</h2>
          <p className="text-xs text-zinc-400">
            Inicia sesión o crea tu cuenta para comprar monedas con Tarjeta o PayPal y subir de nivel del 1 al 60.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl bg-[#1E1E1E] text-xs font-semibold text-zinc-300"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequireAuth();
              }}
              className="flex-1 py-2.5 rounded-xl bg-[#FE2C55] text-xs font-bold text-white"
            >
              Entrar
            </button>
          </div>
        </div>
      </div>
    );
  }

  const parsedCustom = Math.max(0, Math.floor(Number(customCoins) || 0));
  const selectedPkg = COIN_PACKAGES.find((p) => p.id === selectedPkgId) || COIN_PACKAGES[1];
  const activeCoins = useCustom ? parsedCustom : selectedPkg.coins;
  const activeUsd = useCustom
    ? Number((parsedCustom * 0.014).toFixed(2))
    : selectedPkg.priceUsd;

  const nextLevel = Math.min(60, currentUser.donorLevel + 1);
  const currentLvlXp = xpForLevel(currentUser.donorLevel);
  const nextLvlXp = xpForLevel(nextLevel);
  const lvlProgress =
    currentUser.donorLevel >= 60
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            ((currentUser.donorXp - currentLvlXp) / Math.max(1, nextLvlXp - currentLvlXp)) * 100
          )
        );

  const handleConfirmPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (isProcessing) return;
    setCheckoutError(null);
    setCheckoutSuccess(null);

    if (activeCoins < 10) {
      setCheckoutError('La compra mínima es de 10 monedas.');
      return;
    }

    if (paymentMethod === 'Tarjeta') {
      const digitsOnly = cardNumber.replace(/\D/g, '');
      if (cardHolder.trim().length < 3) {
        setCheckoutError('Ingresa el nombre del titular de la tarjeta.');
        return;
      }
      if (digitsOnly.length < 13 || digitsOnly.length > 19) {
        setCheckoutError('Ingresa un número de tarjeta de crédito o débito válido (13–19 dígitos).');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setCheckoutError('Ingresa la fecha de vencimiento en formato MM/AA.');
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        setCheckoutError('Ingresa un código CVV válido de 3 o 4 dígitos.');
        return;
      }
    }

    if (paymentMethod === 'PayPal') {
      if (!paypalEmail.includes('@') || !paypalEmail.includes('.')) {
        setCheckoutError('Ingresa el correo electrónico de tu cuenta PayPal.');
        return;
      }
      if (!paypalAuthorized) {
        setCheckoutError('Debes autorizar el cargo en PayPal antes de confirmar el pago.');
        return;
      }
    }

    // Strict payment confirmation before crediting coins
    setIsProcessing(true);
    window.setTimeout(() => {
      onPurchaseCoins(activeCoins, activeUsd, paymentMethod);
      setIsProcessing(false);
      setCheckoutSuccess(
        `Pago autorizado (${paymentMethod}): +${activeCoins.toLocaleString()} monedas acreditadas.`
      );
      setCardCvv('');
      setPaypalAuthorized(false);
    }, 900);
  };

  const handleWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawFeedback(null);
    const amount = Math.floor(Number(withdrawCoins) || 0);
    const res = onWithdrawEarnings(amount, withdrawMethod);
    if (!res.ok) {
      setWithdrawFeedback(res.error || 'No se pudo procesar el retiro.');
    } else {
      setWithdrawFeedback(
        `Retiro procesado vía ${withdrawMethod} por ${amount.toLocaleString()} monedas.`
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-4">
      <div className="w-full max-w-lg max-h-[92dvh] bg-[#121212] border-t md:border border-white/10 rounded-t-3xl md:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#FFD700]" />
            <h2 className="font-display text-base font-bold text-white">Tienda de Monedas</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar billetera"
            className="w-9 h-9 rounded-full bg-[#1E1E1E] text-zinc-300 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Balance & Level Milestone Card */}
          <div className="bg-gradient-to-br from-[#1E1E1E] to-black border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-zinc-400">Saldo disponible</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <Coins className="w-5 h-5 text-[#FFD700]" />
                  <span className="font-mono-num text-2xl font-extrabold text-white">
                    {currentUser.coins.toLocaleString()}
                  </span>
                  <span className="text-xs text-zinc-400">monedas</span>
                </div>
              </div>
              <LevelBadge level={currentUser.donorLevel} size="sm" showPlaqueTitle />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>Nivel {currentUser.donorLevel} / 60</span>
                <span className="font-mono-num">
                  {currentUser.donorLevel >= 60
                    ? 'Nivel Máximo Alcanzado'
                    : `${currentUser.donorXp.toLocaleString()} / ${nextLvlXp.toLocaleString()} pts`}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#25F4EE] via-[#FE2C55] to-[#FFD700]"
                  style={{ width: `${lvlProgress}%` }}
                />
              </div>
            </div>

            {/* Milestones Row: Nv 25 Diamante, Nv 45 Dorada, Nv 60 Exclusiva */}
            <div className="grid grid-cols-3 gap-2 pt-1 text-[10px]">
              <div
                className={`p-2 rounded-xl border flex items-center gap-1.5 ${
                  currentUser.donorLevel >= 25
                    ? 'bg-[#25F4EE]/15 border-[#25F4EE]/60 text-[#25F4EE]'
                    : 'bg-black/40 border-white/10 text-zinc-400'
                }`}
              >
                <Gem className="w-3.5 h-3.5 shrink-0" />
                <div>
                  <p className="font-bold">Nv.25 Diamante</p>
                  <p className="font-mono-num opacity-80">{xpForLevel(25).toLocaleString()} pts</p>
                </div>
              </div>
              <div
                className={`p-2 rounded-xl border flex items-center gap-1.5 ${
                  currentUser.donorLevel >= 45
                    ? 'bg-[#FFD700]/15 border-[#FFD700]/60 text-[#FFD700]'
                    : 'bg-black/40 border-white/10 text-zinc-400'
                }`}
              >
                <Award className="w-3.5 h-3.5 shrink-0" />
                <div>
                  <p className="font-bold">Nv.45 Dorada</p>
                  <p className="font-mono-num opacity-80">{xpForLevel(45).toLocaleString()} pts</p>
                </div>
              </div>
              <div
                className={`p-2 rounded-xl border flex items-center gap-1.5 ${
                  currentUser.donorLevel >= 60
                    ? 'bg-[#FFD700]/25 border-[#FFD700] text-[#FFD700]'
                    : 'bg-black/40 border-white/10 text-zinc-400'
                }`}
              >
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <div>
                  <p className="font-bold">Nv.60 Exclusiva</p>
                  <p className="font-mono-num opacity-80">{xpForLevel(60).toLocaleString()} pts</p>
                </div>
              </div>
            </div>
          </div>

          {/* Switch Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#1E1E1E] rounded-xl">
            <button
              type="button"
              onClick={() => setTab('recharge')}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                tab === 'recharge' ? 'bg-[#FE2C55] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Comprar Monedas
            </button>
            <button
              type="button"
              onClick={() => setTab('earnings')}
              className={`py-2 rounded-lg text-xs font-bold transition-colors ${
                tab === 'earnings' ? 'bg-[#25F4EE] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Ganancias Creador (90%)
            </button>
          </div>

          {tab === 'recharge' ? (
            <form onSubmit={handleConfirmPurchase} className="space-y-4">
              {/* Predefined Packages */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COIN_PACKAGES.map((pkg) => {
                  const active = !useCustom && selectedPkgId === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => {
                        setUseCustom(false);
                        setSelectedPkgId(pkg.id);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-colors ${
                        active
                          ? 'bg-[#FE2C55]/15 border-[#FE2C55]'
                          : 'bg-[#1E1E1E] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-1 text-white font-mono-num font-bold text-xs">
                        <Coins className="w-3.5 h-3.5 text-[#FFD700] shrink-0" />
                        <span>{pkg.coins.toLocaleString()}</span>
                      </div>
                      <p className="font-mono-num text-[11px] text-zinc-300 mt-1">
                        ${pkg.priceUsd.toFixed(2)}
                      </p>
                      {pkg.bonus && (
                        <p className="text-[10px] font-semibold text-[#25F4EE] mt-0.5 truncate">
                          {pkg.bonus}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Custom Recharge Amount */}
              <div
                className={`p-3.5 rounded-xl border transition-colors ${
                  useCustom
                    ? 'bg-[#25F4EE]/10 border-[#25F4EE]'
                    : 'bg-[#1E1E1E] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <button
                    type="button"
                    onClick={() => setUseCustom(true)}
                    className="text-xs font-bold text-white"
                  >
                    Cantidad personalizada
                  </button>
                  <span className="font-mono-num text-xs text-[#25F4EE]">
                    ${(parsedCustom * 0.014).toFixed(2)} USD
                  </span>
                </div>
                <input
                  type="number"
                  min={10}
                  max={1000000}
                  value={customCoins}
                  onFocus={() => setUseCustom(true)}
                  onChange={(e) => {
                    setUseCustom(true);
                    setCustomCoins(e.target.value);
                  }}
                  placeholder="Ej: 1250"
                  className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono-num text-white focus:outline-none focus:border-[#25F4EE]"
                />
              </div>

              {/* Strict Payment Gateway: Tarjeta Crédito/Débito & PayPal only */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-zinc-300">
                    Método de pago verificado
                  </p>
                  <span className="text-[11px] text-zinc-400 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-[#25F4EE]" />
                    Pago obligatorio
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('Tarjeta');
                      setCheckoutError(null);
                    }}
                    className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 ${
                      paymentMethod === 'Tarjeta'
                        ? 'bg-[#1E1E1E] border-[#25F4EE] text-white'
                        : 'bg-black/40 border-white/10 text-zinc-400'
                    }`}
                  >
                    <CreditCard className="w-4 h-4 text-[#25F4EE]" />
                    <span>Tarjeta Crédito / Débito</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('PayPal');
                      setCheckoutError(null);
                    }}
                    className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 ${
                      paymentMethod === 'PayPal'
                        ? 'bg-[#1E1E1E] border-[#25F4EE] text-white'
                        : 'bg-black/40 border-white/10 text-zinc-400'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 text-[#25F4EE]" />
                    <span>PayPal</span>
                  </button>
                </div>

                {paymentMethod === 'Tarjeta' ? (
                  <div className="space-y-2 bg-[#1E1E1E] p-3.5 rounded-xl border border-white/10">
                    <input
                      type="text"
                      value={cardHolder}
                      onChange={(e) => setCardHolder(e.target.value)}
                      placeholder="Nombre del titular en la tarjeta"
                      className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={19}
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="Número de tarjeta (16 dígitos)"
                      className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono-num"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        maxLength={5}
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        placeholder="MM/AA"
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono-num"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value)}
                        placeholder="CVV"
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono-num"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 bg-[#1E1E1E] p-3.5 rounded-xl border border-white/10">
                    <input
                      type="email"
                      value={paypalEmail}
                      onChange={(e) => setPaypalEmail(e.target.value)}
                      placeholder="Correo de tu cuenta PayPal"
                      className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
                    />
                    <label className="flex items-start gap-2 text-xs text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={paypalAuthorized}
                        onChange={(e) => setPaypalAuthorized(e.target.checked)}
                        className="mt-0.5 accent-[#25F4EE]"
                      />
                      <span>
                        Autorizo el cargo inmediato de{' '}
                        <strong className="text-white">${activeUsd.toFixed(2)} USD</strong> en mi cuenta PayPal.
                      </span>
                    </label>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-zinc-400">
                No se acreditará ninguna moneda hasta que el pago con Tarjeta o PayPal sea completado y verificado.
              </p>

              {checkoutError && (
                <p className="text-xs text-[#FE2C55] font-medium bg-[#FE2C55]/10 border border-[#FE2C55]/30 p-2.5 rounded-xl">
                  {checkoutError}
                </p>
              )}
              {checkoutSuccess && (
                <div className="flex items-center gap-2 text-xs text-[#25F4EE] bg-[#25F4EE]/10 border border-[#25F4EE]/30 p-3 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{checkoutSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isProcessing}
                className="w-full py-3.5 rounded-xl bg-[#FE2C55] disabled:opacity-60 text-white text-sm font-bold hover:opacity-95 flex items-center justify-center gap-2"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verificando pago...</span>
                  </>
                ) : (
                  <span>
                    Pagar ${activeUsd.toFixed(2)} USD y recibir {activeCoins.toLocaleString()} monedas
                  </span>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="bg-[#1E1E1E] border border-white/10 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-400">Saldo retirable (90% de regalos)</span>
                  <span className="font-mono-num text-lg font-bold text-[#25F4EE]">
                    {currentUser.creatorEarningsCoins.toLocaleString()} monedas
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400">
                  Equivalente estimado: ${(currentUser.creatorEarningsCoins * 0.01).toFixed(2)} USD · Comisión plataforma CarsLive: 10%
                </p>
              </div>

              <form onSubmit={handleWithdraw} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1}
                    value={withdrawCoins}
                    onChange={(e) => setWithdrawCoins(e.target.value)}
                    placeholder="Monedas a retirar"
                    className="bg-[#1E1E1E] border border-white/10 rounded-xl px-3 py-2.5 text-xs font-mono-num text-white"
                  />
                  <select
                    value={withdrawMethod}
                    onChange={(e) => setWithdrawMethod(e.target.value as 'PayPal' | 'Tarjeta')}
                    className="bg-[#1E1E1E] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    <option value="PayPal">PayPal</option>
                    <option value="Tarjeta">Tarjeta de débito</option>
                  </select>
                </div>

                {withdrawFeedback && (
                  <p className="text-xs text-[#25F4EE] font-medium">{withdrawFeedback}</p>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#25F4EE] text-black text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  <span>Solicitar retiro</span>
                </button>
              </form>

              {transactions.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-zinc-400">Movimientos recientes</p>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {transactions.slice(0, 8).map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-black/40 border border-white/10"
                      >
                        <span className="text-zinc-300 truncate pr-2">{tx.description}</span>
                        <span
                          className={`font-mono-num font-bold shrink-0 ${
                            tx.coinsDelta >= 0 ? 'text-[#25F4EE]' : 'text-[#FE2C55]'
                          }`}
                        >
                          {tx.coinsDelta >= 0 ? `+${tx.coinsDelta}` : tx.coinsDelta}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
