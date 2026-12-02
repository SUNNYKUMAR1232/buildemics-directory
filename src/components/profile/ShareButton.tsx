"use client";

import { useEffect, useState } from "react";
import { Check, Share2 } from "lucide-react";

export interface ShareButtonProps {
  url?: string;
  title?: string;
  text?: string;
  className?: string;
}

/**
 * Interactive share button that uses the Web Share API when supported and falls
 * back to copying the canonical profile URL to the clipboard with feedback.
 */
export function ShareButton({
  url,
  title,
  text,
  className = "",
}: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }

    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function copyToClipboard(targetUrl: string): Promise<boolean> {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(targetUrl);
        return true;
      } catch {
        // Fall through to legacy copy fallback if clipboard permissions fail.
      }
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = targetUrl;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const succeeded = document.execCommand("copy");
      document.body.removeChild(textarea);
      return succeeded;
    } catch {
      return false;
    }
  }

  async function handleShare() {
    const targetUrl =
      url && url.startsWith("http")
        ? url
        : `${window.location.origin}${url ?? window.location.pathname}`;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: title ?? document.title,
          text: text ?? "",
          url: targetUrl,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }

    const didCopy = await copyToClipboard(targetUrl);
    if (didCopy) {
      setCopied(true);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-xl border border-[#DDD5FA] bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm transition-colors hover:border-spark/50 hover:bg-lavender hover:text-deep ${className}`}
    >
      {copied ? (
        <>
          <Check className="h-4 w-4 text-spark" />
          <span>Copied!</span>
        </>
      ) : (
        <>
          <Share2 className="h-4 w-4 text-spark" />
          <span>Share Profile</span>
        </>
      )}
    </button>
  );
}
