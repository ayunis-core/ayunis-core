/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-host-apps',
      comment: 'Office hosts depend on the shared package, never the reverse.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^\\.\\./\\.\\./apps/' },
    },
    {
      name: 'chat-package-entry-points-only',
      comment:
        'The Office chat pane is composed from the public entry points of the chat package (its package.json exports), never from its internals.',
      severity: 'error',
      from: { path: '^src/' },
      to: {
        path: '^\\.\\./chat/',
        pathNot: '^\\.\\./chat/src/[^/]+\\.tsx?$',
      },
    },
    {
      name: 'no-circular-dependencies',
      comment: 'Circular dependencies indicate poor module design.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules'] },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: './tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
};
