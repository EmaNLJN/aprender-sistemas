import fs from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';

const FOLDER = 'tu-kernel';
// What cargo leaves behind when somebody tries the kit in place.
const LEFTOVERS = new Set(['target', 'Cargo.lock']);
// A zip stores the local time of each file: a fixed one keeps the same bytes in every build.
const FIXED_DATE = new Date(2026, 0, 1);

export const KERNEL_KIT_DIRECTORY = path.resolve(import.meta.dirname, '../../content/kernel-kit');
export const KERNEL_KIT_FILE = 'kits/tu-kernel.zip';

function filesIn(directory: string): string[] {
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .filter((entry) => !LEFTOVERS.has(entry.name))
    .flatMap((entry) => {
      const location = path.join(directory, entry.name);
      return entry.isDirectory() ? filesIn(location) : [location];
    })
    .sort();
}

export function kernelKitArchive(): Uint8Array {
  const entries = filesIn(KERNEL_KIT_DIRECTORY).map((file) => {
    const name = path.relative(KERNEL_KIT_DIRECTORY, file).split(path.sep).join('/');
    return [`${FOLDER}/${name}`, new Uint8Array(fs.readFileSync(file))] as const;
  });
  return zipSync(Object.fromEntries(entries), { level: 6, mtime: FIXED_DATE });
}
