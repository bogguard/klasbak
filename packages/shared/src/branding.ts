import { z } from 'zod';
import { text } from './catalog';

/** Public file the website reads for the library's name and logo (no API call needed). */
export const BRANDING_PATH = 'branding/branding.json';

export const LOGO_MAX_BYTES = 1024 * 1024;

export const UpdateBrandingRequestSchema = z.object({ libraryName: text(80) }).strict();

export const LogoUploadRequestSchema = z.object({
  image: z.base64().max(Math.ceil((LOGO_MAX_BYTES * 4) / 3) + 4),
});

/**
 * Modules with a public page, published so the site can link to them without an API call:
 * which ones a school uses is no secret. Equipment has no public page.
 */
export type PublicModules = { photos?: boolean; lostFound?: boolean };

export type Branding = {
  libraryName?: string;
  logoKey?: string;
  /** Only in the published file (`BRANDING_PATH`), from the settings. */
  modules?: PublicModules;
};
