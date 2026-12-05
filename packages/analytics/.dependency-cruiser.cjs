/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-host-apps',
      comment: 'Hosts depend on the shared tracking plan, never the reverse.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^\\.\\./\\.\\./(apps|ayunis-core-frontend)/' },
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
