import React, { useState } from 'react';
import { TrustlineRemovalExplanation } from '@/components/wallet/TrustlineRemovalExplanation';


// Common verified Stellar anchor assets for quick addition
const POPULAR_ASSETS = [
  {
    code: 'USDC',
    issuer: 'GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN',
    name: 'USD Coin (Centre)',
  },
  {
    code: 'EURC',
    issuer: 'GDHU6WRG4IEQXM5NZ4BMPKOXHW76MZM4Y2IEMFDZOHOS3UWNLNQUR2U2',
    name: 'Euro Coin (Circle)',
  },
  {
    code: 'AQUA',
    issuer: 'GBNZILSTVQZ4R7IKQDGHYGY2QXL5QOFQDUGSNsQUETOTROODBIQUMGHA',
    name: 'Aquarius',
  },
];
export interface TrustlineItem {
  assetCode: string;
  issuer?: string;
  balance: string;
      }

export interface TrustlinesPanelProps {
  trustlines?: TrustlineItem[];
  onRemoveTrustline?: (assetCode: string) => void;
    }

export function TrustlinesPanel({
  trustlines = [
    { assetCode: 'USDC', issuer: 'GB7Y...USDC', balance: '0.0000000' },
    { assetCode: 'AQUA', issuer: 'GB8X...AQUA', balance: '120.0000000' },
  ],
  onRemoveTrustline,
}: TrustlinesPanelProps) {
  const [selectedForRemoval, setSelectedForRemoval] = useState<TrustlineItem | null>(null);

  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900/40 p-5 text-gray-100 shadow-sm">
      <h3 className="text-lg font-semibold text-gray-100">Active Trustlines</h3>
      <p className="mt-1 text-sm text-gray-400">
        Manage your Stellar asset trustlines and review reserve implications before removal.
            </p>

      <div className="mt-4 space-y-3">
        {trustlines.map((t) => (
                <div
            key={t.assetCode}
            className="flex items-center justify-between rounded-lg border border-gray-800 bg-gray-900/80 p-3"
                >
                    <div>
              <span className="font-medium text-gray-200">{t.assetCode}</span>
              <p className="text-xs text-gray-400">Balance: {t.balance}</p>
        </div>
              <button
                type="button"
              onClick={() => setSelectedForRemoval(t)}
              className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-1 text-xs font-medium text-red-400 hover:bg-red-500/20 transition-colors"
              >
              Remove
              </button>
        </div>
        ))}
      </div>

      {selectedForRemoval && (
        <div className="mt-4">
          <TrustlineRemovalExplanation
            assetCode={selectedForRemoval.assetCode}
            issuer={selectedForRemoval.issuer}
            currentBalance={selectedForRemoval.balance}
            reserveRebate="0.5000000"
            onCancel={() => setSelectedForRemoval(null)}
            onConfirm={() => {
              onRemoveTrustline?.(selectedForRemoval.assetCode);
              setSelectedForRemoval(null);
            }}
          />
        </div>
          )}
          </div>
  );
}
