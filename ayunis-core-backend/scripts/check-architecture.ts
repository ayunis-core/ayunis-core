// Checks the backend architecture rules dependency-cruiser cannot express
// (rule 1's root-module exports, rule 3's folder names, rule 4's file
// suffixes and rule 5's entity state; see ARCHITECTURE.md). Like `depcruise --ignore-known`, it fails
// only on violations missing from the baseline, so stale baseline entries
// never fail a build.
//
//   ts-node --transpile-only scripts/check-architecture.ts                    check
//   ts-node --transpile-only scripts/check-architecture.ts --update-baseline  regenerate the baseline
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { checkEntityState } from './check-architecture-entity-state';
import { checkRootModuleExports } from './check-architecture-exports';

export const RULES = [
  'root-module-exports',
  'folder-names',
  'file-suffixes',
  'entity-state',
] as const;
export type Rule = (typeof RULES)[number];

export interface Violation {
  rule: Rule;
  key: string;
  message: string;
}

export type Baseline = Record<Rule, string[]>;

export const BASELINE_FILE = '.architecture-known-violations.json';

const MODULE_AREAS = ['src/domain', 'src/iam'];
const MODULE_GROUPS = ['src/domain/rag', 'src/domain/retrievers'];
// Connector providers are modules of their own for these rules but live
// inside the connectors module's root.
const NESTED_MODULE_FOLDERS: Record<string, string> = {
  'src/domain/connectors': 'providers',
};

const ROOT_DIRS = [
  'application',
  'domain',
  'infrastructure',
  'presenters',
  'testing',
];
const LAYER_FOLDERS: Partial<Record<string, string[]>> = {
  application: [
    'use-cases',
    'services',
    'ports',
    'models',
    'events',
    'listeners',
    'guards',
    'decorators',
    'util',
  ],
  infrastructure: ['persistence', 'queue', 'tasks', 'adapters'],
  presenters: ['http'],
};

interface SuffixRule {
  scope: string;
  dir: RegExp;
  suffixes: string[];
}

// Matched against a file's folder relative to its module root; first match wins.
const SUFFIX_RULES: SuffixRule[] = [
  {
    scope: 'application/services/',
    dir: /^application\/services(\/.*)?$/,
    suffixes: [
      '.service.ts',
      '.registry.ts',
      '.factory.ts',
      '.handler.ts',
      '.policy.ts',
      '.capability.ts',
      '.adapter.ts',
      '.provider.ts',
      '.mapper.ts',
    ],
  },
  ...(
    [
      ['ports', '.port.ts'],
      ['models', '.model.ts'],
      ['events', '.event.ts'],
      ['listeners', '.listener.ts'],
      ['guards', '.guard.ts'],
      ['decorators', '.decorator.ts'],
      ['util', '.util.ts'],
    ] as const
  ).map(([folder, suffix]) => ({
    scope: `application/${folder}/`,
    dir: new RegExp(`^application/${folder}(/.*)?$`),
    suffixes: [suffix],
  })),
  {
    scope: 'infrastructure/persistence/**/schema/',
    dir: /^infrastructure\/persistence\/(.+\/)?schema(\/.*)?$/,
    suffixes: ['.record.ts'],
  },
  {
    scope: 'infrastructure/persistence/**/mappers/',
    dir: /^infrastructure\/persistence\/(.+\/)?mappers(\/.*)?$/,
    suffixes: ['.mapper.ts'],
  },
  {
    scope: 'infrastructure/tasks/',
    dir: /^infrastructure\/tasks(\/.*)?$/,
    suffixes: ['.task.ts'],
  },
  {
    scope: 'presenters/http/',
    dir: /^presenters\/http$/,
    suffixes: ['.controller.ts'],
  },
  {
    scope: 'presenters/http/**/dtos/',
    dir: /^presenters\/http\/(.+\/)?dtos(\/.*)?$/,
    suffixes: ['.dto.ts'],
  },
  {
    scope: 'presenters/http/**/mappers/',
    dir: /^presenters\/http\/(.+\/)?mappers(\/.*)?$/,
    suffixes: ['.mapper.ts'],
  },
];

const USE_CASE_PARTS = ['.command.ts', '.query.ts', '.result.ts'];
const SPEC_FILE = /\.(spec|test|e2e-spec)\.ts$/;

// Locale-independent, so the baseline sorts the same on every machine.
const byCodePoint = (a: string, b: string) => (a < b ? -1 : Number(a > b));

function subdirs(root: string, dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => posix.join(dir, entry.name))
    .sort(byCodePoint);
}

function listFiles(root: string, dir: string, skip: Set<string>): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true })
    .sort((a, b) => byCodePoint(a.name, b.name))
    .flatMap((entry) => {
      const path = posix.join(dir, entry.name);
      if (skip.has(path)) return [];
      return entry.isDirectory() ? listFiles(root, path, skip) : [path];
    });
}

/** Module roots (posix paths relative to the backend root), plus the group roots that hold submodules. */
export function findModuleRoots(root: string): {
  modules: string[];
  groups: string[];
} {
  const dirs = MODULE_AREAS.flatMap((area) => subdirs(root, area));
  const groups = dirs.filter((dir) => MODULE_GROUPS.includes(dir));
  const modules = dirs.flatMap((dir) =>
    groups.includes(dir) ? subdirs(root, dir) : [dir],
  );
  const nested = Object.entries(NESTED_MODULE_FOLDERS)
    .filter(
      ([parent, folder]) =>
        dirs.includes(parent) &&
        subdirs(root, parent).includes(posix.join(parent, folder)),
    )
    .flatMap(([parent, folder]) => subdirs(root, posix.join(parent, folder)));
  return { modules: [...modules, ...nested].toSorted(byCodePoint), groups };
}

function folderViolation(key: string, message: string): Violation {
  return { rule: 'folder-names', key, message };
}

function checkRootEntry(moduleRoot: string, segments: string[]) {
  const [first] = segments;
  if (segments.length > 1) {
    return ROOT_DIRS.includes(first)
      ? undefined
      : folderViolation(
          `${moduleRoot}/${first}`,
          `a module root holds only ${ROOT_DIRS.join('/, ')}/, SUMMARY.md and *.module.ts`,
        );
  }
  if (first === 'SUMMARY.md' || first.endsWith('.module.ts')) return undefined;
  return folderViolation(
    `${moduleRoot}/${first}`,
    'only SUMMARY.md and *.module.ts may sit directly in a module root',
  );
}

function checkLayerFolder(moduleRoot: string, segments: string[]) {
  const [layer, folder] = segments;
  const allowed = LAYER_FOLDERS[layer];
  if (!allowed) return undefined;
  const key = `${moduleRoot}/${layer}/${folder}`;
  if (segments.length > 2) {
    return allowed.includes(folder)
      ? undefined
      : folderViolation(
          key,
          `${layer}/ allows only these folders: ${allowed.join(', ')}`,
        );
  }
  if (layer === 'application' && /\.errors?\.ts$/.test(folder)) {
    return undefined;
  }
  return folderViolation(
    key,
    layer === 'application'
      ? 'only *.errors.ts / *.error.ts may sit directly in application/'
      : `files in ${layer}/ belong in one of its folders: ${allowed.join(', ')}`,
  );
}

function checkUseCaseFile(file: string, segments: string[]) {
  const name = posix.basename(file);
  const message =
    'use case files live in application/use-cases/<name>/ as <name>.use-case.ts, *.command.ts, *.query.ts or *.result.ts';
  if (segments.length === 3) {
    return { rule: 'file-suffixes' as const, key: file, message };
  }
  const useCase = segments[2];
  const ok =
    name === `${useCase}.use-case.ts` ||
    USE_CASE_PARTS.some((suffix) => name.endsWith(suffix));
  return ok
    ? undefined
    : { rule: 'file-suffixes' as const, key: file, message };
}

function checkSuffix(file: string, segments: string[]) {
  if (!file.endsWith('.ts')) return undefined;
  if (segments[0] === 'application' && segments[1] === 'use-cases') {
    return checkUseCaseFile(file, segments);
  }
  const dir = segments.slice(0, -1).join('/');
  const rule = SUFFIX_RULES.find(({ dir: pattern }) => pattern.test(dir));
  if (!rule || rule.suffixes.some((suffix) => file.endsWith(suffix))) {
    return undefined;
  }
  return {
    rule: 'file-suffixes' as const,
    key: file,
    message: `files under ${rule.scope} must end in ${rule.suffixes.join(', ')}`,
  };
}

function checkModuleFile(
  moduleRoot: string,
  file: string,
): Violation | undefined {
  const segments = file.slice(moduleRoot.length + 1).split('/');
  if (segments[0] === 'testing') return undefined;
  return (
    checkRootEntry(moduleRoot, segments) ??
    checkLayerFolder(moduleRoot, segments) ??
    checkSuffix(file, segments)
  );
}

/** Rule 3 (folder names) and rule 4 (file suffixes) for one module. */
export function checkModuleLayout(root: string, moduleRoot: string) {
  const nested = NESTED_MODULE_FOLDERS[moduleRoot];
  const skip = new Set(nested ? [posix.join(moduleRoot, nested)] : []);
  return listFiles(root, moduleRoot, skip)
    .filter((file) => !SPEC_FILE.test(file))
    .flatMap((file) => checkModuleFile(moduleRoot, file) ?? []);
}

function listApplicationFiles(root: string, moduleRoot: string): string[] {
  return subdirs(root, moduleRoot)
    .filter((dir) => posix.basename(dir) === 'application')
    .flatMap((dir) => listFiles(root, dir, new Set()))
    .filter((file) => file.endsWith('.ts'));
}

export function findViolations(root: string): Violation[] {
  const { modules, groups } = findModuleRoots(root);
  const rootModuleDirs = new Set([...modules, ...groups]);
  const unique = new Map<string, Violation>();
  for (const moduleRoot of modules) {
    for (const violation of checkModuleLayout(root, moduleRoot)) {
      unique.set(`${violation.rule} ${violation.key}`, violation);
    }
  }
  for (const moduleRoot of [...modules, ...groups]) {
    for (const violation of checkRootModuleExports(
      root,
      moduleRoot,
      rootModuleDirs,
    )) {
      unique.set(`${violation.rule} ${violation.key}`, violation);
    }
  }
  const applicationFiles = modules.flatMap((moduleRoot) =>
    listApplicationFiles(root, moduleRoot),
  );
  for (const violation of checkEntityState(root, applicationFiles, modules)) {
    unique.set(`${violation.rule} ${violation.key}`, violation);
  }
  return [...unique.values()];
}

export function toBaseline(violations: Violation[]): Baseline {
  const baseline = Object.fromEntries(
    RULES.map((rule) => [rule, [] as string[]]),
  ) as Baseline;
  for (const { rule, key } of violations) baseline[rule].push(key);
  for (const rule of RULES) baseline[rule].sort(byCodePoint);
  return baseline;
}

/** Violations not in the baseline, and baseline entries that no longer occur. */
export function compareWithBaseline(
  violations: Violation[],
  baseline: Partial<Baseline>,
): { unknown: Violation[]; stale: number } {
  const known = new Set(
    RULES.flatMap((rule) =>
      (baseline[rule] ?? []).map((key) => `${rule} ${key}`),
    ),
  );
  const current = new Set(violations.map((v) => `${v.rule} ${v.key}`));
  return {
    unknown: violations.filter((v) => !known.has(`${v.rule} ${v.key}`)),
    stale: [...known].filter((entry) => !current.has(entry)).length,
  };
}

function readBaseline(root: string): Partial<Baseline> {
  try {
    return JSON.parse(
      readFileSync(join(root, BASELINE_FILE), 'utf8'),
    ) as Partial<Baseline>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw error;
  }
}

function report(violations: Violation[], baseline: Partial<Baseline>): number {
  const { unknown, stale } = compareWithBaseline(violations, baseline);
  const ignored = violations.length - unknown.length;
  const staleNote = stale
    ? `, ${stale} baseline entries no longer occur (prune with \`pnpm run deps:baseline\`)`
    : '';
  if (!unknown.length) {
    process.stdout.write(
      `✔ no architecture violations found (${ignored} known violations ignored${staleNote})\n`,
    );
    return 0;
  }
  for (const { rule, key, message } of unknown) {
    process.stderr.write(`  ✖ ${rule}: ${key}\n      ${message}\n`);
  }
  process.stderr.write(
    `\n✖ ${unknown.length} architecture violations (${ignored} known violations ignored${staleNote}). See "Backend architecture rules" in ARCHITECTURE.md.\n`,
  );
  return 1;
}

function main(): number {
  const root = process.cwd();
  const violations = findViolations(root);
  if (!process.argv.includes('--update-baseline')) {
    return report(violations, readBaseline(root));
  }
  writeFileSync(
    join(root, BASELINE_FILE),
    JSON.stringify(toBaseline(violations), null, 2) + '\n',
  );
  process.stdout.write(
    `Wrote ${violations.length} violations to ${BASELINE_FILE}\n`,
  );
  return 0;
}

if (require.main === module) {
  process.exitCode = main();
}
