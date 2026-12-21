// Chat apps open links in their own web views, where passkeys often don't work.
// We detect the common ones from the user agent and ask the person to reopen
// the link in their real browser.

export type InAppBrowser = "zalo" | "facebook" | "instagram" | "line" | "tiktok" | "webview";

const PATTERNS: [InAppBrowser, RegExp][] = [
  ["zalo", /zalo/i],
  ["facebook", /FBAN|FBAV|FB_IAB|FBIOS|Messenger/],
  ["instagram", /Instagram/],
  ["line", /\bLine\//],
  ["tiktok", /musical_ly|BytedanceWebview|TikTok/i],
  // Android System WebView marks itself with "; wv)".
  ["webview", /Android.*;\s*wv\)/],
];

export function detectInAppBrowser(userAgent: string): InAppBrowser | null {
  for (const [name, re] of PATTERNS) if (re.test(userAgent)) return name;
  return null;
}

export function isIOS(userAgent: string): boolean {
  return /iPhone|iPad|iPod/.test(userAgent);
}
