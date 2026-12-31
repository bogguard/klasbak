/**
 * Labels confirmed per request. The API writes them one by one, so small batches keep each
 * request well within its time limit, and a print queue of any length can be confirmed.
 */
export const PRINTED_BATCH_SIZE = 100;

/** Sends a list in batches, one after the other; stops at the first batch that fails. */
export async function sendInBatches<T>(
  items: T[],
  size: number,
  send: (batch: T[]) => Promise<unknown>,
): Promise<void> {
  for (let start = 0; start < items.length; start += size) {
    await send(items.slice(start, start + size));
  }
}
