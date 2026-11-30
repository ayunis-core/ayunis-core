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
      name: 'no-chat-package',
      comment: 'Office platform plumbing must not own chat composition.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '(^@ayunis/chat(?:/|$)|^\\.\\./chat/)' },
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
