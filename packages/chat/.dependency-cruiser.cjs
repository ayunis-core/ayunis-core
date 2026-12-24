/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    // ═══════════════════════════════════════════════════════════════════════════
    // FEATURE-SLICED DESIGN — Layer hierarchy (top to bottom), as in the frontend:
    // screens → parts → widgets → features → shared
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
    {
      name: 'shared-no-screens',
      comment: 'shared/ cannot import from screens/',
      severity: 'error',
      from: { path: '^src/shared/' },
      to: { path: '^src/screens/' },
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
    {
      name: 'features-no-screens',
      comment: 'features/ cannot import from screens/',
      severity: 'error',
      from: { path: '^src/features/' },
      to: { path: '^src/screens/' },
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
    {
      name: 'widgets-no-screens',
      comment: 'widgets/ cannot import from screens/',
      severity: 'error',
      from: { path: '^src/widgets/' },
      to: { path: '^src/screens/' },
    },

    // ─────────────────────────────────────────────────────────────────────────────
    // PARTS — The composable parts of @ayunis/chat/ui; below the screens
    // ─────────────────────────────────────────────────────────────────────────────
    {
      name: 'parts-no-screens',
      comment: 'parts/ cannot import from screens/',
      severity: 'error',
      from: { path: '^src/parts/' },
      to: { path: '^src/screens/' },
    },

    // ─────────────────────────────────────────────────────────────────────────────
    // ENGINE — The chat without UI, below every layer
    // ─────────────────────────────────────────────────────────────────────────────
    {
      name: 'engine-no-ui',
      comment:
        'engine/ holds the chat state and its runs; it imports no part of the UI: no layer, no compact chat and no stylesheet',
      severity: 'error',
      from: { path: '^src/engine/' },
      to: {
        path: [
          '^src/(shared|features|widgets|parts|screens|compact-chat)/',
          '\\.css$',
        ],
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
        path: '^src/(shared|features|widgets|parts|screens|compact-chat)/',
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
      from: { path: '^src/(features|widgets|parts|screens)/([^/]+)/' },
      to: {
        path: '^src/(features|widgets|parts|screens)/[^/]+/',
        pathNot: [
          '^src/$1/$2/',
          '^src/(features|widgets|parts|screens)/[^/]+/index\\.ts$',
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
        path: '^src/(features|widgets|parts|screens)/[^/]+/',
        pathNot: '^src/(features|widgets|parts|screens)/[^/]+/index\\.ts$',
      },
    },
    {
      name: 'layers-no-entry-points',
      comment:
        'Layers import each other directly; the entry points are for hosts only',
      severity: 'error',
      from: { path: '^src/(engine|shared|features|widgets|parts|screens)/' },
      to: { path: '^src/[^/]+\\.ts$' },
    },

    // ═══════════════════════════════════════════════════════════════════════════
    // GENERAL RULES
    // ═══════════════════════════════════════════════════════════════════════════
    {
      name: 'layers-no-compact-composition',
      comment: 'The compact chat composes the screens above the slice layers.',
      severity: 'error',
      from: { path: '^src/(engine|shared|features|widgets|parts|screens)/' },
      to: { path: '^src/compact-chat/' },
    },
    {
      name: 'backend-only-through-chat-client',
      comment:
        'The chat reaches the backend through the injected ChatClient. Only the user adapter imports endpoints, transport or uploads; generated schemas stay allowed. The unread hooks are Web-only and move to the frontend in AYC-2693.',
      severity: 'error',
      from: {
        path: '^src/',
        pathNot: [
          '^src/user-client/',
          '^src/screens/new-chat/api/use-unread-(notifications|release-notes)\\.ts$',
        ],
      },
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
      name: 'no-host-apps',
      comment:
        'Host configuration flows into the chat package through its public API.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^\\.\\./\\.\\./(ayunis-core-frontend|apps)/' },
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
