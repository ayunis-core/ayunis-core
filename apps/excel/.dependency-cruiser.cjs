/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-web-implementation',
      comment: 'Excel consumes shared packages, never Web implementation code.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^\\.\\./\\.\\./ayunis-core-frontend/src/' },
    },
    {
      name: 'no-outlook-implementation',
      comment: 'Excel and Outlook are independent hosts.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^\\.\\./outlook/' },
    },
    {
      name: 'no-circular-dependencies',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules'] },
    exclude: { path: '\\.test\\.(ts|tsx)$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: './tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
};
