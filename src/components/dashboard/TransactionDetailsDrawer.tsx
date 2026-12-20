"use client";

import { useEffect, useRef, type RefObject } from "react";
import { ExternalLink, X } from "lucide-react";
import toast from "react-hot-toast";
import type { StellarTransaction, StellarOperation } from "@/types";
import { getStellarNetwork } from "@/config/stellarNetwork";
import { formatTransactionFee } from "@/utils/format";
import { Button } from "@/components/ui/Button";
import { LtrText } from "@/components/ui/LtrText";

export function formatOperationType(type: string): { label: string; isSupported: boolean } {
  const normalized = type.replace(/_/g, " ").trim();
  const supportedTypes = new Set([
    "create account",
    "payment",
    "path payment strict receive",
    "path payment strict send",
    "manage buy offer",
    "manage sell offer",
    "create passive sell offer",
    "set options",
    "change trust",
    "allow trust",
    "account merge",
    "inflation",
    "manage data",
    "bump sequence",
    "manage buy offer",
    "path payment",
    "create claimable balance",
    "claim claimable balance",
    "begin sponsoring future reserves",
    "end sponsoring future reserves",
    "revoke sponsorship",
    "clawback",
    "clawback claimable balance",
    "set trustline flags",
    "liquidity pool deposit",
    "liquidity pool withdraw"
  ]);

  const isSupported = supportedTypes.has(normalized.toLowerCase());
  const label = type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    label: isSupported ? label : `${label} (Unknown Type)`,
    isSupported,
  };
}

export function renderOperationDetails(operation: StellarOperation) {
  const type = operation.type?.toLowerCase() || "";

  return (
    <div className="mt-2 space-y-1.5 text-xs text-gray-300">
      {operation.source_account && (
        <p className="break-all">
          <span className="text-gray-400">Source:</span>{" "}
          <LtrText className="font-mono">{operation.source_account}</LtrText>
        </p>
      )}

      {(type === "payment" || type === "path_payment_strict_receive" || type === "path_payment_strict_send") && (
        <>
          {operation.from && (
            <p className="break-all">
              <span className="text-gray-400">From:</span>{" "}
              <LtrText className="font-mono">{operation.from}</LtrText>
            </p>
          )}
          {operation.to && (
            <p className="break-all">
              <span className="text-gray-400">To:</span>{" "}
              <LtrText className="font-mono">{operation.to}</LtrText>
            </p>
          )}
          {operation.amount && (
            <p>
              <span className="text-gray-400">Amount:</span>{" "}
              <LtrText>
                {operation.amount}
                {operation.asset ? ` ${operation.asset}` : " XLM"}
              </LtrText>
            </p>
          )}
        </>
      )}

      {type === "create_account" && (
        <>
          {operation.funder && (
            <p className="break-all">
              <span className="text-gray-400">Funder:</span>{" "}
              <LtrText className="font-mono">{operation.funder}</LtrText>
            </p>
          )}
          {operation.account && (
            <p className="break-all">
              <span className="text-gray-400">Account:</span>{" "}
              <LtrText className="font-mono">{operation.account}</LtrText>
            </p>
          )}
          {operation.starting_balance && (
            <p>
              <span className="text-gray-400">Starting Balance:</span>{" "}
              <LtrText>{operation.starting_balance} XLM</LtrText>
            </p>
          )}
        </>
      )}

      {type === "change_trust" && (
        <>
          {operation.line && <p><span className="text-gray-400">Asset/Line:</span> <LtrText>{String(operation.line)}</LtrText></p>}
          {operation.asset && <p><span className="text-gray-400">Asset:</span> <LtrText>{operation.asset}</LtrText></p>}
          {operation.limit && <p><span className="text-gray-400">Limit:</span> <LtrText>{operation.limit}</LtrText></p>}
          {operation.trustor && (
            <p className="break-all">
              <span className="text-gray-400">Trustor:</span> <LtrText className="font-mono">{String(operation.trustor)}</LtrText>
            </p>
          )}
        </>
      )}

      {(type === "manage_buy_offer" || type === "manage_sell_offer" || type === "create_passive_sell_offer") && (
        <>
          {operation.selling_asset && (
            <p><span className="text-gray-400">Selling:</span> <LtrText>{operation.selling_asset}</LtrText></p>
          )}
          {operation.buying_asset && (
            <p><span className="text-gray-400">Buying:</span> <LtrText>{operation.buying_asset}</LtrText></p>
          )}
          {operation.amount && (
            <p><span className="text-gray-400">Amount:</span> <LtrText>{operation.amount}</LtrText></p>
          )}
          {operation.price && (
            <p><span className="text-gray-400">Price:</span> <LtrText>{operation.price}</LtrText></p>
          )}
          {operation.offer_id !== undefined && (
            <p><span className="text-gray-400">Offer ID:</span> <LtrText>{String(operation.offer_id)}</LtrText></p>
          )}
        </>
      )}

      {type === "account_merge" && (
        <>
          {operation.into && (
            <p className="break-all">
              <span className="text-gray-400">Merge Into:</span> <LtrText className="font-mono">{operation.into}</LtrText>
            </p>
          )}
        </>
      )}

      {type === "set_options" && (
        <>
          {operation.home_domain && (
            <p><span className="text-gray-400">Home Domain:</span> <LtrText>{operation.home_domain}</LtrText></p>
          )}
          {operation.inflation_destination && (
            <p className="break-all"><span className="text-gray-400">Inflation Dest:</span> <LtrText className="font-mono">{String(operation.inflation_destination)}</LtrText></p>
          )}
          {operation.master_weight !== undefined && (
            <p><span className="text-gray-400">Master Weight:</span> <LtrText>{String(operation.master_weight)}</LtrText></p>
          )}
          {operation.low_threshold !== undefined && (
            <p><span className="text-gray-400">Low Threshold:</span> <LtrText>{String(operation.low_threshold)}</LtrText></p>
          )}
          {operation.med_threshold !== undefined && (
            <p><span className="text-gray-400">Med Threshold:</span> <LtrText>{String(operation.med_threshold)}</LtrText></p>
          )}
          {operation.high_threshold !== undefined && (
            <p><span className="text-gray-400">High Threshold:</span> <LtrText>{String(operation.high_threshold)}</LtrText></p>
          )}
        </>
      )}

      {type === "manage_data" && (
        <>
          {operation.name && (
            <p><span className="text-gray-400">Data Name:</span> <LtrText>{operation.name}</LtrText></p>
          )}
          {operation.value !== undefined && (
            <p><span className="text-gray-400">Data Value:</span> <LtrText>{String(operation.value)}</LtrText></p>
          )}
        </>
      )}

      {type === "bump_sequence" && (
        <>
          {operation.bump_to && (
            <p><span className="text-gray-400">Bump To:</span> <LtrText>{operation.bump_to}</LtrText></p>
          )}
        </>
      )}

      {type === "claim_claimable_balance" && (
        <>
          {operation.balance_id && (
            <p className="break-all"><span className="text-gray-400">Balance ID:</span> <LtrText className="font-mono">{operation.balance_id}</LtrText></p>
          )}
        </>
      )}

      {/* Generic fallback for properties if not explicitly formatted above */}
      {operation.amount && !["payment", "path_payment_strict_receive", "path_payment_strict_send", "manage_buy_offer", "manage_sell_offer", "create_passive_sell_offer"].includes(type) && (
        <p>
          <span className="text-gray-400">Amount:</span>{" "}
          <LtrText>
            {operation.amount}
            {operation.asset ? ` ${operation.asset}` : ""}
          </LtrText>
        </p>
      )}

      {!operation.from && !operation.to && operation.source_account === undefined && Object.keys(operation).length <= 3 && (
        <p className="text-gray-400 text-xs">No additional parameters.</p>
      )}
    </div>
  );
}

export function getTransactionExplorerUrl(
  hash: string,
  network = getStellarNetwork(),
): string {
  const explorerNetwork = network === "testnet" ? "testnet" : "public";
  return `https://stellar.expert/explorer/${explorerNetwork}/tx/${encodeURIComponent(hash)}`;
}

interface TransactionDetailsDrawerProps {
  transaction: StellarTransaction;
  onClose: () => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}

export default function TransactionDetailsDrawer({
  transaction,
  onClose,
  returnFocusRef,
}: TransactionDetailsDrawerProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  const close = () => {
    onClose();
    requestAnimationFrame(() => returnFocusRef?.current?.focus());
  };

  const copyHash = async () => {
    try {
      await navigator.clipboard.writeText(transaction.hash);
      toast.success("Transaction hash copied");
    } catch {
      toast.error("Could not copy transaction hash");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        aria-labelledby="transaction-details-title"
        aria-modal="true"
        className="h-full w-full max-w-lg overflow-y-auto border-s border-gray-700 bg-gray-950 p-6 text-white shadow-2xl"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="transaction-details-title" className="text-lg font-semibold">
              Transaction details
            </h2>
            <p className="mt-1 break-all font-mono text-xs text-gray-400">
              <LtrText>{transaction.hash}</LtrText>
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="Close transaction details"
            onClick={close}
            className="rounded-md p-2 text-gray-300 hover:bg-gray-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-gray-400">Status</dt>
            <dd className={transaction.successful ? "text-green-400" : "text-red-400"}>
              {transaction.successful ? "Success" : "Failed"}
            </dd>
          </div>
          <div>
            <dt className="text-gray-400">Ledger</dt>
            <dd>
              <LtrText>#{transaction.ledger}</LtrText>
            </dd>
          </div>
          <div>
            <dt className="text-gray-400">Fee charged</dt>
            <dd>
              <LtrText>{formatTransactionFee(transaction.fee_charged, { asset: "XLM" })}</LtrText>
            </dd>
          </div>
          <div>
            <dt className="text-gray-400">Memo</dt>
            <dd className="break-words">{transaction.memo || "No memo"}</dd>
          </div>
        </dl>

        <h3 className="mt-8 text-sm font-semibold">Operations</h3>
        {transaction.operations.length ? (
          <ol className="mt-3 space-y-3">
            {transaction.operations.map((operation, index) => {
              const opMeta = formatOperationType(operation.type);
              return (
                <li key={operation.id || index} className="rounded-lg border border-gray-800 p-3">
                  <div className="flex items-center justify-between">
                <p className="font-medium">
                      {index + 1}. {opMeta.label}
                  </p>
                    {!opMeta.isSupported && (
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                        Unknown Type
                      </span>
                )}
                  </div>
                  {renderOperationDetails(operation)}
              </li>
              );
            })}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-gray-400">No operation details are available.</p>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <Button type="button" variant="secondary" onClick={copyHash}>
            Copy hash
          </Button>
          <a
            href={getTransactionExplorerUrl(transaction.hash)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-md border border-gray-700 px-4 py-2 text-sm text-blue-300 hover:bg-gray-900"
          >
            Open in Stellar explorer
            <ExternalLink aria-hidden="true" className="h-4 w-4" />
          </a>
        </div>
      </section>
    </div>
  );
}
