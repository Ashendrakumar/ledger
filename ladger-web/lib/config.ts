// Everything you are likely to change lives here.
export const APP_NAME = "Ladger";
export const DEVELOPER = "Ashendrakumar";

export const SHA256 = "";
export const MIN_ANDROID = "8.0";

export const VERSION = process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0";

// Falls back to the local file in /public if the variable is not set
export const APK_URL = process.env.NEXT_PUBLIC_APK_URL || "https://github.com/Ashendrakumar/ledger/releases/download/v1.0.0/Ladger.apk";
export const APK_FILENAME = "Ladger.apk";

// Optional: the suggestion box can use env variables too
// 1) FORM_ENDPOINT: a Formspree / Web3Forms style URL. Messages arrive in your email, and the visitor stays on the page.
// 2) SUGGESTION_EMAIL: opens the visitor's email app with the message filled in (no sign-up needed).
export const FORM_ENDPOINT = process.env.NEXT_PUBLIC_FORM_ENDPOINT || "";
export const SUGGESTION_EMAIL = process.env.NEXT_PUBLIC_SUGGESTION_EMAIL || "";