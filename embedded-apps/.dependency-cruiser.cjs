const layers = [
  'shared',
  'features',
  'widgets',
  'layouts',
  'pages',
  'bootstrap',
  'apps',
];

const layerRules = layers.slice(0, -1).map((layer, index) => ({
  name: `${layer}-imports-no-higher-layer`,
  severity: 'error',
  from: { path: `^src/${layer}/` },
  to: { path: `^src/(${layers.slice(index + 1).join('|')})/` },
}));

const hostFeatures = {
  excel: 'excel-workbook',
  outlook: 'outlook-mail',
  word: 'word-document',
};

const hostRules = Object.entries(hostFeatures).map(([app, feature]) => ({
  name: `${feature}-only-from-${app}`,
  severity: 'error',
  from: { pathNot: `^src/(apps/${app}|features/${feature})/` },
  to: { path: `^src/features/${feature}/` },
}));

module.exports = {
  forbidden: [
    {
      name: 'no-web-implementation',
      severity: 'error',
      from: {},
      to: { path: 'ayunis-core-frontend/src' },
    },
    {
      name: 'no-circular-dependencies',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'bootstrap-no-office',
      severity: 'error',
      from: { path: '^src/bootstrap/' },
      to: { path: '^src/(apps|shared/office|features/office-sign-in)/' },
    },
    {
      name: 'features-no-other-feature',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/' },
      to: { path: '^src/features/', pathNot: '^src/features/$1/' },
    },
    ...layerRules,
    ...hostRules,
  ],
  options: {
    doNotFollow: { path: ['node_modules'] },
    exclude: { path: '\\.test\\.(ts|tsx)$' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: './tsconfig.json' },
  },
};
