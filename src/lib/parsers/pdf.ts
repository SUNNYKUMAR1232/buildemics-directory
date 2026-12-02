import { extractText, getDocumentProxy } from "unpdf";

const MAX_EXTRACTED_CHARS = 25_000;

export interface PdfExtractionResult {
  text: string;
  pageCount: number;
  warning?: string;
}

/**
 * Normalizes extracted PDF text by collapsing erratic whitespace/newlines
 * and capping the output at MAX_EXTRACTED_CHARS characters.
 */
function normalizePdfText(raw: string): { text: string; truncated: boolean } {
  const normalized = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (normalized.length <= MAX_EXTRACTED_CHARS) {
    return { text: normalized, truncated: false };
  }

  return {
    text: normalized.slice(0, MAX_EXTRACTED_CHARS).trimEnd(),
    truncated: true,
  };
}

/**
 * Extracts normalized plain text and page count from an uploaded PDF buffer.
 * Handles corrupted, encrypted, or image-only PDFs gracefully without throwing.
 */
export async function extractTextFromPdfBuffer(
  buffer: Buffer
): Promise<PdfExtractionResult> {
  if (!buffer || buffer.byteLength === 0) {
    return {
      text: "",
      pageCount: 0,
      warning: "Uploaded PDF file is empty.",
    };
  }

  let pdfProxy: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;

  try {
    const data = new Uint8Array(buffer);
    pdfProxy = await getDocumentProxy(data);
    const result = await extractText(pdfProxy, { mergePages: true });

    const pageCount =
      typeof result.totalPages === "number" ? result.totalPages : 0;
    const rawText = Array.isArray(result.text)
      ? result.text.join("\n")
      : (result.text ?? "");

    const { text, truncated } = normalizePdfText(rawText);

    if (!text) {
      return {
        text: "",
        pageCount,
        warning:
          "No selectable text was found in this PDF (it may be scanned or image-only).",
      };
    }

    if (truncated) {
      return {
        text,
        pageCount,
        warning: `PDF text exceeded ${MAX_EXTRACTED_CHARS.toLocaleString()} characters and was truncated.`,
      };
    }

    return { text, pageCount };
  } catch {
    return {
      text: "",
      pageCount: 0,
      warning:
        "Could not extract text from this PDF. The file may be corrupted, password-protected, or malformed.",
    };
  } finally {
    if (
      pdfProxy &&
      typeof (pdfProxy as { destroy?: () => Promise<void> }).destroy ===
        "function"
    ) {
      await (pdfProxy as { destroy: () => Promise<void> })
        .destroy()
        .catch(() => {});
    }
  }
}
