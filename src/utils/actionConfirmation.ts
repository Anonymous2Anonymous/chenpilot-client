/**
 * Confirmation gates for consequential agent actions (#680).
 *
 * Before the client sends the agent a request that would change account or application state
 * (moving funds, trading, changing DeFi positions, deploying contracts, editing contacts,
 * trustlines or account settings), the user has to review and confirm it. Read-only questions
 * ("what is my balance?") are not gated. Detection is deliberately broad: asking for one
 * extra confirmation is cheaper than running an unreviewed action.
 */

export type ConsequentialActionCategory =
  | "payment"
  | "trade"
  | "defi"
  | "contract"
  | "contacts"
  | "trustline"
  | "account";

export interface ConsequentialAction {
  category: ConsequentialActionCategory;
  /** Short description of what could change, shown in the confirmation dialog. */
  label: string;
}

const RULES: Array<{ category: ConsequentialActionCategory; label: string; pattern: RegExp }> = [
  {
    category: "payment",
    label: "Send or transfer funds from your wallet",
    pattern: /\b(send|transfer|pay|withdraw)\b/i,
  },
  {
    category: "trade",
    label: "Swap, buy or sell assets",
    pattern: /\b(swap|trade|buy|sell)\b/i,
  },
  {
    category: "defi",
    label: "Change a DeFi position (deposit, lend, borrow, stake, claim…)",
    pattern:
      /\b(lend|borrow|repay|deposit|stake|unstake|liquidate|claim|harvest)\b|\b(add|remove)\s+(liquidity|collateral)\b/i,
  },
  {
    category: "contract",
    label: "Deploy or invoke a smart contract",
    pattern: /\b(deploy|invoke)\b/i,
  },
  {
    category: "contacts",
    label: "Add, edit or remove a saved contact",
    pattern: /\b(add|create|save|delete|remove|edit|update|rename)\b[^.?!]{0,40}\bcontacts?\b/i,
  },
  {
    category: "trustline",
    label: "Add or remove a trustline",
    pattern: /\b(add|create|establish|remove|delete|change)\b[^.?!]{0,40}\btrust\s?lines?\b/i,
  },
  {
    category: "account",
    label: "Change account or app settings",
    pattern:
      /\b(change|update|reset|delete|disable|enable)\b[^.?!]{0,40}\b(password|email|account|settings?|2fa|two[- ]factor)\b/i,
  },
];

/**
 * Every kind of state change the request could cause, in a fixed order. Empty for read-only
 * requests. The `[Using X tool]` prefix added by the tools menu is ignored.
 */
export const detectConsequentialActions = (query: string): ConsequentialAction[] => {
  const text = (query ?? "").replace(/^\[Using [^\]]*\]\s*/, "");
  if (!text.trim()) return [];
  return RULES.filter((rule) => rule.pattern.test(text)).map(({ category, label }) => ({ category, label }));
};

export const requiresActionConfirmation = (query: string): boolean =>
  detectConsequentialActions(query).length > 0;
