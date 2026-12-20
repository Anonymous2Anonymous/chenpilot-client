import React from 'react';
import { AlertTriangle, ShieldCheck, Coins } from 'lucide-react';

export interface TrustlineRemovalExplanationProps {
  assetCode: string;
  issuer?: string;
  currentBalance: string;
  reserveRebate: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

export function TrustlineRemovalExplanation({
  assetCode,
  issuer,
  currentBalance,
  reserveRebate,
  onConfirm,
  onCancel,
}: TrustlineRemovalExplanationProps) {
  const hasBalance = Number(currentBalance) > 0;

  return (
    <div
      className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-gray-100 shadow-lg"
      role="region"
      aria-label={`Trustline removal explanation for ${assetCode}`}
    >
      <div className="flex items-start gap-3">
        <div className="rounded-full bg-amber-500/20 p-2 text-amber-400">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1">
          <h4 className="font-semibold text-amber-300">
            Review Asset Removal: {assetCode}
          </h4>
          <p className="mt-1 text-sm text-gray-300">
            Removing this trustline will affect your wallet balance and Stellar reserve requirements.
          </p>

          <div className="mt-3 space-y-2 rounded-lg bg-gray-900/60 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-gray-400 flex items-center gap-1.5">
                <Coins className="h-4 w-4 text-gray-400" /> Current Balance:
              </span>
              <span className="font-medium text-gray-200">
                {currentBalance} {assetCode}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-gray-400 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> Reserve Rebate:
              </span>
              <span className="font-medium text-emerald-400">
                +{reserveRebate} XLM
              </span>
            </div>

            {issuer && (
              <div className="pt-1 border-t border-gray-800 text-[11px] text-gray-400 break-all">
                <span className="text-gray-500">Issuer:</span> {issuer}
              </div>
            )}
          </div>

          {hasBalance && (
            <p className="mt-3 text-xs text-amber-400 font-medium">
              ⚠️ Warning: You still hold a positive balance of {currentBalance} {assetCode}. You must send or exchange your balance before the trustline can be removed.
            </p>
          )}

          {(onConfirm || onCancel) && (
            <div className="mt-4 flex items-center justify-end gap-2">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-gray-300 hover:bg-gray-800 transition-colors"
                >
                  Cancel
                </button>
              )}
              {onConfirm && (
                <button
                  type="button"
                  onClick={onConfirm}
                  disabled={hasBalance}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    hasBalance
                      ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                      : 'bg-red-600 text-white hover:bg-red-500'
                  }`}
                >
                  Proceed with Removal
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
