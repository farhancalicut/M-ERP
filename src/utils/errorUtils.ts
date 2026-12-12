/**
 * Translates technical database and network errors into plain, helpful English
 * understandable by ordinary madrassa staff and non-technical users.
 */
export function getFriendlyErrorMessage(error: unknown): { title: string; description: string; actionHint?: string } {
  let message = "";
  if (error instanceof Error) {
    message = error.message;
  } else if (typeof error === "string") {
    message = error;
  } else {
    message = String(error || "");
  }

  const lower = message.toLowerCase();

  // 1. Client offline / connection lost / failed to get document
  if (
    lower.includes("offline") ||
    lower.includes("failed to get document because the client is offline") ||
    lower.includes("unavailable") ||
    lower.includes("network-request-failed") ||
    lower.includes("failed to fetch")
  ) {
    return {
      title: "Connection Lost",
      description: "Unable to connect to the server right now. Your internet may be disconnected or the session needs a quick refresh.",
      actionHint: "Please check your internet connection and refresh the page (press F5). If it persists, log out and log back in."
    };
  }

  // 2. Explicit subscription / lock / preflight checks before generic permission-denied
  if (
    lower.includes("subscription expired") ||
    lower.includes("locked or suspended") ||
    lower.includes("subscription is locked") ||
    lower.includes("read-only grace period")
  ) {
    return {
      title: "Subscription Inactive or Locked",
      description: message,
      actionHint: "Please contact Super Admin to extend or unlock your madrassa subscription.",
    };
  }

  if (
    lower.includes("already has a pending login") ||
    lower.includes("unactivated login in another institution") ||
    lower.includes("already registered") ||
    lower.includes("already exists")
  ) {
    return {
      title: "Already Registered",
      description: message,
      actionHint: "Look up the existing parent by mobile number to add siblings, or use a different email address.",
    };
  }

  if (
    lower.includes("does not have permission to admit") ||
    lower.includes("staff account is currently inactive") ||
    lower.includes("staff account profile was not found") ||
    lower.includes("institution session mismatch")
  ) {
    return {
      title: "Account Access Issue",
      description: message,
      actionHint: "Please log out and sign back in with an active Management or Principal account.",
    };
  }

  // 3a. Firebase session genuinely missing or token invalid on device
  if (
    lower.includes("login session has expired") ||
    lower.includes("unable to verify your login session")
  ) {
    return {
      title: "Login Session Expired",
      description: "Your login session on this phone/browser has timed out.",
      actionHint: "Please log out from the menu and sign in again, then submit this admission."
    };
  }

  // 3b. Firestore permission denied (preserve optional [stage] tag for instant troubleshooting)
  if (
    lower.includes("permission-denied") ||
    lower.includes("missing or insufficient permissions") ||
    lower.includes("unauthorized")
  ) {
    const stageMatch = message.match(/^\[([a-z0-9_]+)\]/i);
    const stageLabel = stageMatch?.[1] ? ` (Step: ${stageMatch[1]})` : "";
    return {
      title: "Access Denied — Please Refresh App",
      description: "Your app could not get permission to save this record. On mobile phones, this often happens if an older app version is cached.",
      actionHint: `Tap Refresh Page or completely close and reopen the app, then log out and log back in if it continues.${stageLabel}`
    };
  }

  // 4. Student limit reached
  if (lower.includes("student limit reached") || lower.includes("subscription plan")) {
    return {
      title: "Student Limit Reached",
      description: message,
      actionHint: "Please contact Super Admin to upgrade your madrassa's subscription plan."
    };
  }

  // 5. Quota exceeded
  if (lower.includes("resource-exhausted") || lower.includes("quota exceeded")) {
    return {
      title: "Server Busy",
      description: "The system is currently handling high activity. Please wait a minute and try again.",
      actionHint: "Wait 1 minute, then try again."
    };
  }

  // 6. Generic fallback in simple English
  return {
    title: "Could Not Save Details",
    description: message && !message.includes("[object") && message.length < 150 
      ? message 
      : "Something went wrong while saving. Please check your entered details and try again.",
    actionHint: "If the issue continues, please refresh the page or try again in a few moments."
  };
}
