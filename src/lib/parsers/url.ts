const FETCH_TIMEOUT_MS = 6_000;
const MAX_HTML_BYTES = 512 * 1024;
const MAX_SNIPPET_CHARS = 1_500;
const MAX_SUMMARY_CHARS = 3_000;
const MAX_REDIRECTS = 3;
const USER_AGENT =
  "BuildemicsDirectoryBot/1.0 (+https://buildemics.org; student-portfolio-indexer)";

export interface UrlMetadataResult {
  url: string;
  title: string;
  description: string;
  summaryText: string;
}

/**
 * Checks whether four IPv4 octets fall in loopback, private, link-local,
 * CGNAT, multicast, or reserved address ranges.
 */
function isPrivateIpv4Octets(a: number, b: number, c: number, d: number): boolean {
  if ([a, b, c, d].some((octet) => octet < 0 || octet > 255)) {
    return true;
  }
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a >= 224) return true;
  return false;
}

/**
 * Checks whether a hostname resolves syntactically to a local, private, or
 * metadata IP/domain that must be blocked for SSRF safety.
 */
function isBlockedHost(rawHostname: string): boolean {
  const host = rawHostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.+$/, "");

  if (!host) return true;

  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "metadata.google.internal"
  ) {
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    return isPrivateIpv4Octets(
      Number(ipv4Match[1]),
      Number(ipv4Match[2]),
      Number(ipv4Match[3]),
      Number(ipv4Match[4])
    );
  }

  // IPv6 checks (including IPv4-mapped IPv6 addresses like ::ffff:7f00:1)
  if (host.includes(":")) {
    if (host === "::" || host === "::1") return true;
    if (/^(fc|fd)[0-9a-f]{2}:/i.test(host)) return true;
    if (/^fe[89ab][0-9a-f]:/i.test(host)) return true;

    const mappedDotted = /^::ffff:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/i.exec(
      host
    );
    if (mappedDotted) {
      return isPrivateIpv4Octets(
        Number(mappedDotted[1]),
        Number(mappedDotted[2]),
        Number(mappedDotted[3]),
        Number(mappedDotted[4])
      );
    }

    const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(host);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      return isPrivateIpv4Octets(
        (hi >> 8) & 0xff,
        hi & 0xff,
        (lo >> 8) & 0xff,
        lo & 0xff
      );
    }
  }

  return false;
}

/**
 * Validates that a URL uses http/https and targets a public, non-private host.
 * Throws a controlled error for invalid protocols or SSRF-blocked destinations.
 */
export function validatePublicHttpUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("URL cannot be empty.");
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid URL format. Please include https:// or http://.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are allowed.");
  }

  if (isBlockedHost(parsed.hostname)) {
    throw new Error("Private, local, or internal network URLs are not allowed.");
  }

  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => {
      const num = Number(code);
      return Number.isFinite(num) && num > 0 && num < 0x10ffff
        ? String.fromCodePoint(num)
        : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const num = parseInt(hex, 16);
      return Number.isFinite(num) && num > 0 && num < 0x10ffff
        ? String.fromCodePoint(num)
        : "";
    });
}

function normalizeInlineText(input: string): string {
  return decodeHtmlEntities(input).replace(/\s+/g, " ").trim();
}

function extractTitleTag(html: string): string {
  const match = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return match ? normalizeInlineText(match[1]) : "";
}

function extractAttr(tag: string, attrName: string): string {
  const regex = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + "`" + `]+))`,
    "i"
  );
  const match = regex.exec(tag);
  return match ? match[1] ?? match[2] ?? match[3] ?? "" : "";
}

function extractMetaContent(
  html: string,
  attrKey: "name" | "property",
  targetValue: string
): string {
  const metaTags = html.match(/<meta\b[^>]*>/gi);
  if (!metaTags) return "";

  const expected = targetValue.toLowerCase();
  for (const tag of metaTags) {
    const keyVal = extractAttr(tag, attrKey).toLowerCase().trim();
    if (keyVal === expected) {
      const content = extractAttr(tag, "content");
      if (content) return normalizeInlineText(content);
    }
  }
  return "";
}

function extractVisibleSnippet(html: string): string {
  const withoutHidden = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ");
  const stripped = withoutHidden.replace(/<[^>]+>/g, " ");
  const clean = normalizeInlineText(stripped);
  if (clean.length <= MAX_SNIPPET_CHARS) return clean;
  return clean.slice(0, MAX_SNIPPET_CHARS).trimEnd();
}

function buildFallbackMetadata(parsed: URL): UrlMetadataResult {
  const url = parsed.toString();
  const title = parsed.hostname;
  return {
    url,
    title,
    description: "",
    summaryText: `Link: ${title} (${url})`,
  };
}

/**
 * Fetches basic HTML metadata (<title>, meta description, og:title, og:description,
 * and a visible text snippet) from a validated public HTTP(S) URL.
 * Gracefully falls back to the URL hostname if the fetch fails or times out.
 */
export async function fetchUrlMetadata(
  rawUrl: string
): Promise<UrlMetadataResult> {
  const initialUrl = validatePublicHttpUrl(rawUrl);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let currentUrl = initialUrl;
    let response: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await fetch(currentUrl.toString(), {
        method: "GET",
        signal: controller.signal,
        redirect: "manual",
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === MAX_REDIRECTS) {
          return buildFallbackMetadata(currentUrl);
        }
        currentUrl = validatePublicHttpUrl(new URL(location, currentUrl).toString());
        continue;
      }

      response = res;
      break;
    }

    if (!response || !response.ok) {
      return buildFallbackMetadata(currentUrl);
    }

    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
    if (
      contentType &&
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml") &&
      !contentType.includes("text/plain")
    ) {
      return buildFallbackMetadata(currentUrl);
    }

    const rawText = await response.text();
    const html = rawText.slice(0, MAX_HTML_BYTES);

    const ogTitle = extractMetaContent(html, "property", "og:title");
    const htmlTitle = extractTitleTag(html);
    const title = ogTitle || htmlTitle || currentUrl.hostname;

    const ogDescription = extractMetaContent(html, "property", "og:description");
    const metaDescription = extractMetaContent(html, "name", "description");
    const description = ogDescription || metaDescription || "";

    const snippet = contentType.includes("text/plain")
      ? normalizeInlineText(html).slice(0, MAX_SNIPPET_CHARS)
      : extractVisibleSnippet(html);

    const parts = [
      title ? `Title: ${title}` : "",
      description ? `Description: ${description}` : "",
      snippet && snippet !== description ? `Excerpt: ${snippet}` : "",
    ].filter(Boolean);

    const summaryText = parts
      .join("\n")
      .slice(0, MAX_SUMMARY_CHARS)
      .trim();

    return {
      url: currentUrl.toString(),
      title,
      description,
      summaryText: summaryText || `Link: ${currentUrl.hostname} (${currentUrl.toString()})`,
    };
  } catch {
    return buildFallbackMetadata(initialUrl);
  } finally {
    clearTimeout(timeoutId);
  }
}
