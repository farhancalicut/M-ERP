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

  // 2. Permission denied / unauthorized
  if (
    lower.includes("permission-denied") ||
    lower.includes("missing or insufficient permissions") ||
    lower.includes("unauthorized")
  ) {
    return {
      title: "Session Expired or Access Denied",
      description: "Your session may have timed out or your account doesn't have permission to save this record.",
      actionHint: "Please log out from the bottom-left menu and log in again."
    };
  }

  // 3. Student limit reached
  if (lower.includes("student limit reached") || lower.includes("subscription plan")) {
    return {
      title: "Student Limit Reached",
      description: message,
      actionHint: "Please contact Super Admin to upgrade your madrassa's subscription plan."
    };
  }

  // 4. Duplicate phone or email
  if (lower.includes("already registered") || lower.includes("already exists")) {
    return {
      title: "Already Registered",
      description: message,
      actionHint: "Please check the phone number or email address and try again."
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
