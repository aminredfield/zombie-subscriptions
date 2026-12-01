export type CopyResult = 'copied' | 'unavailable';

export const COPY_UNAVAILABLE_MESSAGE =
  "Copying isn't available here. Select the text above and copy it yourself, or download the file.";

/**
 * Put text on the clipboard. Never throws: a browser without the Clipboard API,
 * or one that refuses permission, gives 'unavailable' so the UI can say so.
 */
export async function copyText(text: string): Promise<CopyResult> {
  const clipboard: Clipboard | undefined = typeof navigator === 'undefined' ? undefined : navigator.clipboard;
  if (!clipboard || typeof clipboard.writeText !== 'function') return 'unavailable';
  try {
    await clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'unavailable';
  }
}
