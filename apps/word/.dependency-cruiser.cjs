/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-web-implementation',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^\\.\\./\\.\\./ayunis-core-frontend/' },
    },
    {
      name: 'no-other-office-hosts',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^\\.\\./(excel|outlook)/' },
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
    exclude: { path: '\\.test\\.tsx?$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: './tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
};
