import { ACCESS_CODE_ALPHABET, ACCESS_CODE_LENGTH } from '@klasbak/shared';

/** A random code; rejection sampling keeps every character equally likely. */
export function newAccessCode(): string {
  const alphabet = ACCESS_CODE_ALPHABET;
  const limit = Math.floor(256 / alphabet.length) * alphabet.length;
  let code = '';
  while (code.length < ACCESS_CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(ACCESS_CODE_LENGTH))) {
      if (byte < limit && code.length < ACCESS_CODE_LENGTH)
        code += alphabet[byte % alphabet.length];
    }
  }
  return code;
}
