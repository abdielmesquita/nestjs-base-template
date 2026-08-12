// CAMADA: infrastructure

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

interface PackageInfo {
  name: string;
  version: string;
  description: string;
}

/** Used per-field, so a package.json missing one key still yields the others. */
const FALLBACK: PackageInfo = {
  name: 'api',
  version: '0.0.0',
  description: '',
};

/**
 * package.json is read at runtime rather than imported.
 *
 * tsconfig.json declares no rootDir, so TypeScript infers it from the input
 * set. An `import ... from '../../package.json'` would pull the project root
 * into that set, moving emitted output from dist/main.js to dist/src/main.js
 * and breaking `npm run start:prod` (`node dist/main`).
 *
 * ponytail: resolves from process.cwd(), which assumes the process starts at
 * the project root (npm scripts, Docker WORKDIR). If that stops holding, walk
 * up from __dirname until package.json is found.
 */
function readPackageInfo(): PackageInfo {
  try {
    const raw = readFileSync(resolve(process.cwd(), 'package.json'), 'utf8');
    const parsed = JSON.parse(raw) as Partial<PackageInfo>;
    return {
      name: parsed.name ?? FALLBACK.name,
      version: parsed.version ?? FALLBACK.version,
      description: parsed.description ?? FALLBACK.description,
    };
  } catch {
    // Neither the version endpoint nor the OpenAPI document may take the
    // service down over a metadata read.
    return FALLBACK;
  }
}

/**
 * Resolved once at module load — this must not touch the disk per request.
 *
 * Source of truth for the service identity: the OpenAPI title, description and
 * version all derive from here, so renaming the package is the only edit a
 * fork of this project needs.
 */
export const PKG: PackageInfo = readPackageInfo();
