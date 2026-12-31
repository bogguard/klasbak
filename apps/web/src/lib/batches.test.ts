import {
  MarkAssetLabelsPrintedRequestSchema,
  MarkLabelsPrintedRequestSchema,
} from '@klasbak/shared';
import { describe, expect, it, vi } from 'vitest';
import { PRINTED_BATCH_SIZE, sendInBatches } from './batches';

describe('sendInBatches', () => {
  it('sends a print queue longer than one request may hold, in requests the API accepts', async () => {
    const codes = Array.from({ length: 1234 }, (_, i) => String(123456000001 + i));
    const sent: string[][] = [];

    await sendInBatches(codes, PRINTED_BATCH_SIZE, async (batch) => sent.push(batch));

    expect(sent.flat()).toEqual(codes);
    for (const batch of sent) {
      expect(MarkLabelsPrintedRequestSchema.safeParse({ codes: batch }).success).toBe(true);
      expect(MarkAssetLabelsPrintedRequestSchema.safeParse({ ids: batch }).success).toBe(true);
    }
  });

  it('stops and reports the error when a batch fails', async () => {
    const send = vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('offline'));

    await expect(sendInBatches([1, 2, 3], 1, send)).rejects.toThrow('offline');
    expect(send).toHaveBeenCalledTimes(2);
  });
});
