/**
 * Optional scheduled payment drafts support.
 * Allows users to schedule a reminder or draft for later, subject to explicit confirmation and backend capability.
 */
function schedulePaymentDraft(payment, scheduleTime) {
  // Exploratory implementation for scheduled payment drafts
  return { ...payment, scheduledFor: scheduleTime, status: 'draft' };
}

module.exports = { schedulePaymentDraft };
