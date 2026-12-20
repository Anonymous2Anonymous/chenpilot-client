export function hasAcknowledgedRecoveryCodes(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem("mfa_recovery_acknowledged") === "true";
  } catch {
    return false;
  }
}

export function acknowledgeRecoveryCodes(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem("mfa_recovery_acknowledged", "true");
  } catch {
    // The codes remain transient even when this acknowledgement cannot be persisted.
  }
}

export function clearRecoveryCodeAcknowledgement(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem("mfa_recovery_acknowledged");
  } catch {
    // Storage may be unavailable; no recovery secret is stored here.
  }
}
