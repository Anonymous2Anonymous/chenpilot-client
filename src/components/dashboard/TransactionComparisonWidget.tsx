import React, { useState } from 'react';
import { StellarTransaction } from '@/types';
import { compareTransactionPeriods } from '@/utils/transactionComparison';
import { ArrowRightLeft, Calendar, DollarSign } from 'lucide-react';

interface TransactionComparisonWidgetProps {
  transactions: StellarTransaction[];
}

export default function TransactionComparisonWidget({ transactions }: TransactionComparisonWidgetProps) {
  const [periodAStart, setPeriodAStart] = useState('2024-01-01');
  const [periodAEnd, setPeriodAEnd] = useState('2024-01-31');
  const [periodALabel, setPeriodALabel] = useState('Period A');

  const [periodBStart, setPeriodBStart] = useState('2024-02-01');
  const [periodBEnd, setPeriodBEnd] = useState('2024-02-28');
  const [periodBLabel, setPeriodBLabel] = useState('Period B');

  const [currency, setCurrency] = useState('XLM');

  const comparison = compareTransactionPeriods(
    transactions,
    { startDate: periodAStart, endDate: periodAEnd, label: periodALabel },
    { startDate: periodBStart, endDate: periodBEnd, label: periodBLabel },
    currency
  );

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-slate-100 shadow-xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-2">
          <ArrowRightLeft className="w-6 h-6 text-indigo-400" />
          <h3 className="text-lg font-semibold">Compare Transaction Totals</h3>
        </div>
        <div className="flex items-center space-x-2">
          <label htmlFor="comparison-currency-select" className="text-sm text-slate-400">Currency:</label>
          <select
            id="comparison-currency-select"
            aria-label="Select currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="XLM">XLM</option>
            <option value="USDC">USDC</option>
            <option value="all">All Assets</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Period A Config */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <input
              type="text"
              value={periodALabel}
              onChange={(e) => setPeriodALabel(e.target.value)}
              className="bg-transparent font-medium text-indigo-300 border-b border-transparent hover:border-slate-600 focus:border-indigo-500 focus:outline-none"
              placeholder="Period A Label"
            />
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Start Date</label>
              <input
                type="date"
                value={periodAStart}
                onChange={(e) => setPeriodAStart(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">End Date</label>
              <input
                type="date"
                value={periodAEnd}
                onChange={(e) => setPeriodAEnd(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
              />
            </div>
          </div>
        </div>

        {/* Period B Config */}
        <div className="bg-slate-800/50 border border-slate-700/50 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <input
              type="text"
              value={periodBLabel}
              onChange={(e) => setPeriodBLabel(e.target.value)}
              className="bg-transparent font-medium text-indigo-300 border-b border-transparent hover:border-slate-600 focus:border-indigo-500 focus:outline-none"
              placeholder="Period B Label"
            />
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Start Date</label>
              <input
                type="date"
                value={periodBStart}
                onChange={(e) => setPeriodBStart(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">End Date</label>
              <input
                type="date"
                value={periodBEnd}
                onChange={(e) => setPeriodBEnd(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Side-by-Side Comparison Results */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-950/60 border border-slate-800 rounded-lg p-5">
        {/* Period A Result */}
        <div className="border-b md:border-b-0 md:border-r border-slate-800 pb-4 md:pb-0 md:pr-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{comparison.periodA.label}</span>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-100">
              {comparison.periodA.totalAmount.toLocaleString()} <span className="text-sm font-normal text-indigo-300">{comparison.periodA.currency}</span>
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {comparison.periodA.transactionCount} transactions
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Range: {periodAStart || 'Any'} to {periodAEnd || 'Any'}
            </div>
          </div>
        </div>

        {/* Period B Result */}
        <div className="pt-2 md:pt-0">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{comparison.periodB.label}</span>
          <div className="mt-2">
            <div className="text-2xl font-bold text-slate-100">
              {comparison.periodB.totalAmount.toLocaleString()} <span className="text-sm font-normal text-indigo-300">{comparison.periodB.currency}</span>
            </div>
            <div className="text-xs text-slate-400 mt-1">
              {comparison.periodB.transactionCount} transactions
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Range: {periodBStart || 'Any'} to {periodBEnd || 'Any'}
            </div>
          </div>
        </div>
      </div>

      {/* Summary Delta */}
      <div className="mt-4 flex items-center justify-between bg-indigo-950/30 border border-indigo-900/40 rounded-lg px-4 py-3">
        <span className="text-sm text-indigo-200 font-medium">Difference (Period B vs Period A)</span>
        <div className="text-right">
          <span className={`text-sm font-bold ${comparison.absoluteDifference >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {comparison.absoluteDifference >= 0 ? '+' : ''}{comparison.absoluteDifference.toLocaleString()} {comparison.periodB.currency}
          </span>
          <span className="text-xs text-slate-400 ml-2">
            ({comparison.percentageChange >= 0 ? '+' : ''}{comparison.percentageChange.toFixed(1)}%)
          </span>
        </div>
      </div>
    </div>
  );
}
