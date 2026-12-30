/**
 * A module path that names a surface, as a word of a kebab-case or a
 * PascalCase file or folder name, e.g. `outlook-pane.tsx` or `ExcelTools.tsx`.
 */
const SURFACE_NAMED =
  '(^|[/._-])(web|outlook|excel|word|powerpoint|office|visitor|embedded)([/._-]|$)|(Web|Outlook|Excel|Word|PowerPoint|Office|Visitor|Embedded)([A-Z/._-]|$)';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    // ═══════════════════════════════════════════════════════════════════════════
    // FEATURE-SLICED DESIGN — Layer hierarchy (top to bottom), as in the frontend:
    // parts → widgets → features → shared
    // Each layer can only import from layers BELOW it.
    // ═══════════════════════════════════════════════════════════════════════════

    // ─────────────────────────────────────────────────────────────────────────────
    // SHARED — Base layer, cannot import anything above
    // ─────────────────────────────────────────────────────────────────────────────
    {
      name: 'shared-no-features',
      comment: 'shared/ cannot import from features/',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: '^src/features/' },
    },
    {
      name: 'shared-no-widgets',
      comment: 'shared/ cannot import from widgets/',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: '^src/widgets/' },
    },
    {
      name: 'shared-no-parts',
      comment: 'shared/ cannot import from parts/',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: '^src/parts/' },
    },

    // ─────────────────────────────────────────────────────────────────────────────
    // FEATURES — Can only import from shared
    // ─────────────────────────────────────────────────────────────────────────────
    {
      name: 'features-no-widgets',
      comment: 'features/ cannot import from widgets/',
      severity: 'error',
      from: { path: '^src/features/' },
      to: { path: '^src/widgets/' },
    },
    {
      name: 'features-no-parts',
      comment: 'features/ cannot import from parts/',
      severity: 'error',
      from: { path: '^src/features/' },
      to: { path: '^src/parts/' },
    },

    // ─────────────────────────────────────────────────────────────────────────────
    // WIDGETS — Can import from features and shared only
    // ─────────────────────────────────────────────────────────────────────────────
    {
      name: 'widgets-no-parts',
      comment: 'widgets/ cannot import from parts/',
      severity: 'error',
      from: { path: '^src/widgets/' },
      to: { path: '^src/parts/' },
    },

    // ─────────────────────────────────────────────────────────────────────────────
    // ENGINE — The chat without UI, below every layer
    // ─────────────────────────────────────────────────────────────────────────────
    {
      name: 'engine-no-ui',
      comment:
        'engine/ holds the chat state and its runs; it imports no part of the UI: no layer and no stylesheet',
      severity: 'error',
      from: { path: '^src/engine/' },
      to: {
        path: ['^src/(shared|features|widgets|parts)/', '\\.css$'],
      },
    },
    {
      name: 'engine-no-design-system',
      comment:
        'The engine raises notices (runtime.notices) instead of showing them; it imports nothing from @ayunis/ui, not even its toast',
      severity: 'error',
      from: { path: '^src/engine/' },
      to: { path: '^(\\.\\./ui|node_modules/@ayunis/ui)/' },
    },

    {
      name: 'ui-uses-engine-index',
      comment:
        'The UI reaches the engine only through its entry point, src/engine/index.ts, never its internal files',
      severity: 'error',
      from: {
        path: '^src/(shared|features|widgets|parts)/',
      },
      to: { path: '^src/engine/', pathNot: '^src/engine/index\\.ts$' },
    },

    // ═══════════════════════════════════════════════════════════════════════════
    // PUBLIC API
    // ═══════════════════════════════════════════════════════════════════════════
    {
      name: 'no-slice-internals',
      comment:
        'Another slice is reached through its index.ts, never its internal files',
      severity: 'error',
      from: { path: '^src/(features|widgets|parts)/([^/]+)/' },
      to: {
        path: '^src/(features|widgets|parts)/[^/]+/',
        pathNot: [
          '^src/$1/$2/',
          '^src/(features|widgets|parts)/[^/]+/index\\.ts$',
        ],
      },
    },
    {
      name: 'entry-points-use-slice-index',
      comment:
        'Package entry points reach a slice through its index.ts, never its internal files',
      severity: 'error',
      from: { path: '^src/[^/]+\\.ts$' },
      to: {
        path: '^src/(features|widgets|parts)/[^/]+/',
        pathNot: '^src/(features|widgets|parts)/[^/]+/index\\.ts$',
      },
    },
    {
      name: 'layers-no-entry-points',
      comment:
        'Layers import each other directly; the entry points are for hosts only',
      severity: 'error',
      from: { path: '^src/(engine|shared|features|widgets|parts)/' },
      to: { path: '^src/[^/]+\\.ts$' },
    },

    // ═══════════════════════════════════════════════════════════════════════════
    // GENERAL RULES
    // ═══════════════════════════════════════════════════════════════════════════
    {
      name: 'backend-only-through-chat-client',
      comment:
        'The chat reaches the backend through the injected ChatClient. Only the user adapter imports endpoints, transport or uploads; generated schemas stay allowed.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/user-client/' },
      to: {
        path: '^(\\.\\./api-client|node_modules/@ayunis/api-client)/',
        pathNot: 'src/generated/ayunisCoreAPI\\.schemas\\.ts$',
      },
    },
    {
      name: 'chat-uses-no-user-client',
      comment:
        'The chat works with any ChatClient; only the entry point exports the user adapter.',
      severity: 'error',
      from: { path: '^src/', pathNot: '^src/user-client(/|\\.ts$)' },
      to: { path: '^src/user-client(/|\\.ts$)' },
    },
    {
      name: 'no-hosts',
      comment:
        'Neither the engine nor the UI imports a host: Web, the Office apps and the Office pane compose the chat from its entry points, never the reverse.',
      severity: 'error',
      from: { path: '^src/' },
      to: {
        path: [
          '^\\.\\./\\.\\./(ayunis-core-frontend|apps)/',
          '^\\.\\./office-addin/',
          '(^|/)(node_modules/)?(@ayunis/(office-addin|outlook|excel)|core-frontend-tanstack)(/|$)',
        ],
      },
    },
    {
      name: 'no-surface-names',
      comment:
        'Package code names no surface: no module of the package, and nothing it imports, is named after one. A surface composes its own screen from the parts.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: SURFACE_NAMED },
    },
    {
      name: 'no-surface-named-modules',
      comment:
        'Package code names no surface: a module named after one belongs to that surface.',
      severity: 'error',
      from: { path: ['^src/.*(' + SURFACE_NAMED + ')'] },
      to: {},
    },
    {
      name: 'no-circular-dependencies',
      comment: 'Circular dependencies indicate poor module design',
      severity: 'error',
      from: {},
      to: {
        circular: true,
      },
    },
  ],

  options: {
    doNotFollow: {
      path: ['node_modules'],
    },
    exclude: {
      path: [
        // Test files and the test host
        '\\.test\\.(ts|tsx)$',
        '^src/test-host/',
      ],
    },
    tsPreCompilationDeps: true,
    tsConfig: {
      fileName: './tsconfig.json',
    },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
    reporterOptions: {
      text: {
        highlightFocused: true,
      },
    },
  },
};
