/*
 * Codes Klasbak generates for book labels and reader cards start with the school's
 * instellingsnummer (decision 038): unique across Flanders without a register, and a code from
 * another school can be recognised instead of being mistaken for one of ours.
 *
 *   Book        123456 000042    12 digits: Code 128 prints digit pairs compactly
 *   Reader card L 123456 000123  the "L" keeps cards and books apart at a glance
 *   Equipment   M 123456 000007  the "M" of materiaal, with its own counter
 *
 * Codes typed or imported by the school (e.g. labels from a previous library program) keep
 * whatever form they have.
 */

/** The official number of a Flemish school (Departement Onderwijs): six digits. */
export const INSTITUTION_NUMBER_PATTERN = /^\d{6}$/;

const SEQUENCE_DIGITS = 6;
const SEQUENCE_MAX = 10 ** SEQUENCE_DIGITS - 1;

function sequence(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > SEQUENCE_MAX) {
    throw new Error(`Code number out of range: ${n}`);
  }
  return String(n).padStart(SEQUENCE_DIGITS, '0');
}

export function bookBarcode(institutionNumber: string, n: number): string {
  return `${institutionNumber}${sequence(n)}`;
}

export function memberNumber(institutionNumber: string, n: number): string {
  return `L${institutionNumber}${sequence(n)}`;
}

export function assetBarcode(institutionNumber: string, n: number): string {
  return `M${institutionNumber}${sequence(n)}`;
}

/** The school a generated code belongs to, or undefined for codes Klasbak didn't make. */
export function institutionNumberOf(code: string): string | undefined {
  if (/^\d{12}$/.test(code)) return code.slice(0, 6);
  if (/^[LM]\d{12}$/.test(code)) return code.slice(1, 7);
  return undefined;
}

/**
 * What a librarian types for a book label: "42" is book 42 of this school, anything else is
 * taken as a full barcode.
 */
export function bookBarcodeFromInput(input: string, institutionNumber: string | undefined): string {
  const text = input.trim();
  if (institutionNumber && /^\d{1,6}$/.test(text))
    return bookBarcode(institutionNumber, Number(text));
  return text;
}

/*
 * Access codes: what someone without an account types or scans from paper (a parent's photo slip,
 * a class's evacuation sheet). 12 characters from an alphabet without look-alikes (no 0/O,
 * 1/I/L), about 60 bits. Far too many to guess, so no card number or PIN is needed next to it.
 */
export const ACCESS_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const ACCESS_CODE_LENGTH = 12;

/** What someone typed or scanned, as stored: uppercase, without spaces or dashes. */
export function normalizeAccessCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function isAccessCode(code: string): boolean {
  return (
    code.length === ACCESS_CODE_LENGTH && [...code].every((c) => ACCESS_CODE_ALPHABET.includes(c))
  );
}

/** "K7PM-3QXD-9TWA": groups of four are easier to type over from paper. */
export function formatAccessCode(code: string): string {
  return code.match(/.{1,4}/g)?.join('-') ?? code;
}
