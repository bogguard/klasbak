import type { Copy, Title } from './catalog';
import type { LibrarySettings, Loan } from './circulation';
import type { Asset, Assignment } from './equipment';
import type { FoundItem } from './lostFound';
import type { Photo, PhotoDay } from './photos';
import type { Reader } from './readers';
import type { ClassReport, Evacuation, SafetySetup } from './safety';

/** One record of the full data export (Instellingen → Gegevens exporteren). */
export type ExportRecord =
  | { kind: 'title'; data: Title }
  | { kind: 'copy'; data: Copy }
  | { kind: 'reader'; data: Reader }
  | { kind: 'loan'; data: Loan }
  | { kind: 'asset'; data: Asset }
  | { kind: 'assignment'; data: Assignment }
  | { kind: 'photoDay'; data: PhotoDay }
  | { kind: 'photo'; data: Photo }
  | { kind: 'foundItem'; data: FoundItem }
  | { kind: 'evacuation'; data: Evacuation }
  | { kind: 'classReport'; data: ClassReport }
  | { kind: 'safetySetup'; data: SafetySetup }
  | { kind: 'settings'; data: LibrarySettings };

/** The export comes in pages; `next` is passed back to get the following page. */
export type ExportPage = { records: ExportRecord[]; next?: string };
