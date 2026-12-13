// Two module groups nest their submodules one level deeper than flat modules:
//   src/domain/rag/*        → embeddings, indexers, splitters
//   src/domain/retrievers/* → file-retrievers, internet-search-retrievers, url-retrievers
// The `(?:rag/|retrievers/)?` prefix makes those submodules modules of their
// own. A literal alternation is used deliberately — depcruise's ReDoS guard
// rejects the equivalent `(?:[^/]+/)?`.
const MODULE_GROUP_PREFIX = '(?:rag/|retrievers/)?';

// Connector providers (src/domain/connectors/providers/*) have their own
// layers inside the connectors module, so the layer rules match them as
// modules, while the cross-module rule treats them as part of connectors.
const LAYERED_GROUP_PREFIX = '(?:rag/|retrievers/|connectors/providers/)?';

// Matches the root of any module, e.g. `src/domain/threads` or
// `src/domain/retrievers/url-retrievers`. `(domain|iam)` is a capture group;
// rules that only need path scoping ignore it.
const MODULE_ROOT = `^src/(domain|iam)/${LAYERED_GROUP_PREFIX}[^/]+`;

// Files the module rules don't apply to: test fixtures under any `testing/`
// folder, and nested sub-hexagons inside an adapter (e.g. rag/indexers'
// parent-child-index), which have their own application layer.
const EXEMPT_FROM = [
  '/testing/',
  '/infrastructure/adapters/[^/]+/application/',
];

// What one module may import from another module (rule 1 in ARCHITECTURE.md).
// Everything else — services, ports, util, registries and all other
// infrastructure — is internal to the module that owns it.
const CROSS_MODULE_ALLOWED = [
  `${MODULE_ROOT}/application/use-cases/`,
  `${MODULE_ROOT}/domain/`,
  `${MODULE_ROOT}/application/[^/]+\\.errors?\\.ts$`,
  `${MODULE_ROOT}/application/(events|models|guards|decorators)/`,
  `${MODULE_ROOT}/infrastructure/persistence/schema/[^/]+\\.record\\.ts$`,
  `${MODULE_ROOT}/infrastructure/persistence/.+/schema/[^/]+\\.record\\.ts$`,
  `${MODULE_ROOT}/infrastructure/persistence/mappers/`,
  `${MODULE_ROOT}/infrastructure/persistence/.+/mappers/`,
  `${MODULE_ROOT}/presenters/http/dtos/`,
  `${MODULE_ROOT}/presenters/http/.+/dtos/`,
  `${MODULE_ROOT}/presenters/http/mappers/`,
  `${MODULE_ROOT}/presenters/http/.+/mappers/`,
  // The shared owner model; it has no Nest module (see its SUMMARY.md).
  '^src/domain/ownership/',
];

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    // ═══════════════════════════════════════════════════════════════════════════
    // RULE 1 — MODULES TALK THROUGH USE CASES
    // A module may import another module's use cases (with their commands,
    // queries and results), domain, root error files, events, models, guards,
    // decorators, records, persistence mappers and presenter DTOs/mappers.
    // ═══════════════════════════════════════════════════════════════════════════
    {
      name: 'cross-module-internals',
      comment:
        "Modules must not import another module's internals (services, ports, util, registries, infrastructure). Call one of its exported use cases instead.",
      severity: 'error',
      from: {
        // `$2` captures the full module path (including any rag/retrievers group
        // segment) so the same-module exemption backreference below stays exact.
        path: `^src/(domain|iam)/(${MODULE_GROUP_PREFIX}[^/]+)/`,
        pathNot: EXEMPT_FROM,
      },
      to: {
        path: '^src/(domain|iam)/',
        pathNot: ['^src/$1/$2/', ...CROSS_MODULE_ALLOWED],
      },
    },
    {
      name: 'connectors-core-no-providers',
      comment:
        'The connectors core is product-neutral: providers register with it, it never imports them',
      severity: 'error',
      from: {
        path: '^src/domain/connectors/',
        pathNot: '^src/domain/connectors/providers/',
      },
      to: {
        path: '^src/domain/connectors/providers/',
      },
    },

    // ═══════════════════════════════════════════════════════════════════════════
    // RULE 2 — LAYERS
    // Applies within a module and across modules. Each rule scopes a whole
    // layer, so a new folder inside it cannot slip past.
    // ═══════════════════════════════════════════════════════════════════════════
    {
      name: 'domain-no-outer-layers',
      comment:
        'The domain layer is pure: it must not import application, infrastructure or presenters',
      severity: 'error',
      from: { path: `${MODULE_ROOT}/domain/`, pathNot: EXEMPT_FROM },
      to: { path: `${MODULE_ROOT}/(application|infrastructure|presenters)/` },
    },
    {
      name: 'application-no-infrastructure',
      comment:
        'The application layer must not import infrastructure — depend on a port in application/ports instead',
      severity: 'error',
      from: { path: `${MODULE_ROOT}/application/`, pathNot: EXEMPT_FROM },
      to: { path: `${MODULE_ROOT}/infrastructure/` },
    },
    {
      name: 'application-no-presenters',
      comment:
        'The application layer must not import presenters (controllers, HTTP DTOs)',
      severity: 'error',
      from: { path: `${MODULE_ROOT}/application/`, pathNot: EXEMPT_FROM },
      to: { path: `${MODULE_ROOT}/presenters/` },
    },
    {
      name: 'ports-no-use-cases-or-services',
      comment:
        'Ports are contracts for adapters and must not import use cases or services',
      severity: 'error',
      from: { path: `${MODULE_ROOT}/application/ports/`, pathNot: EXEMPT_FROM },
      to: { path: `${MODULE_ROOT}/application/(use-cases|services)/` },
    },
    {
      name: 'presenters-no-infrastructure',
      comment:
        'Presenters must not import infrastructure — call a use case instead',
      severity: 'error',
      from: { path: `${MODULE_ROOT}/presenters/`, pathNot: EXEMPT_FROM },
      to: { path: `${MODULE_ROOT}/infrastructure/` },
    },
    {
      name: 'presenters-no-ports-or-services',
      comment:
        'Presenters call use cases only — they must not import ports or services',
      severity: 'error',
      from: { path: `${MODULE_ROOT}/presenters/`, pathNot: EXEMPT_FROM },
      to: { path: `${MODULE_ROOT}/application/(ports|services)/` },
    },
    {
      name: 'infrastructure-no-presenters',
      comment: 'Infrastructure must not import presenters',
      severity: 'error',
      from: { path: `${MODULE_ROOT}/infrastructure/`, pathNot: EXEMPT_FROM },
      to: { path: `${MODULE_ROOT}/presenters/` },
    },
    {
      name: 'infrastructure-no-services',
      comment:
        'Infrastructure must not import application services — inbound adapters call use cases, driven adapters implement ports',
      severity: 'error',
      from: { path: `${MODULE_ROOT}/infrastructure/`, pathNot: EXEMPT_FROM },
      to: { path: `${MODULE_ROOT}/application/services/` },
    },
    // Infrastructure is called BY the application layer through ports, never the
    // reverse — a driven adapter importing a use case inverts the dependency
    // (AYC-266). Driving/inbound adapters (queue consumers, scheduled tasks,
    // passport strategies) are entry points that legitimately orchestrate use
    // cases, so they are exempt.
    {
      name: 'adapters-no-use-cases',
      comment:
        'Driven infrastructure adapters must not import use cases — infrastructure is called BY the application layer via ports, not the reverse. Queue consumers, scheduled tasks and passport strategies (driving adapters) are exempt.',
      severity: 'error',
      from: {
        path: `${MODULE_ROOT}/infrastructure/`,
        pathNot: [
          '/infrastructure/queue/', // BullMQ consumers/services (driving)
          '/infrastructure/tasks/', // scheduled cron tasks (driving)
          '/infrastructure/adapters/strategies/', // passport strategies (driving)
          ...EXEMPT_FROM,
        ],
      },
      to: {
        path: `${MODULE_ROOT}/application/use-cases/`,
        // Don't count a nested sub-hexagon's own use cases as the forbidden target.
        pathNot: '/infrastructure/.+/application/use-cases/',
      },
    },
    {
      name: 'common-no-modules',
      comment:
        'src/common is shared infrastructure and must not import anything from src/domain or src/iam',
      severity: 'error',
      from: { path: '^src/common/', pathNot: '/testing/' },
      to: { path: '^src/(domain|iam)/' },
    },

    // ═══════════════════════════════════════════════════════════════════════════
    // GENERAL ARCHITECTURE RULES
    // ═══════════════════════════════════════════════════════════════════════════
    {
      name: 'no-circular-dependencies',
      comment: 'Circular dependencies indicate poor module design',
      severity: 'error',
      from: {
        // Exclude records (TypeORM bidirectional relations) and entities (inheritance patterns)
        pathNot: '(\\.record\\.ts$|\\.entity\\.ts$)',
      },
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
        // Test files
        '\\.spec\\.ts$',
        '\\.test\\.ts$',
        '\\.e2e-spec\\.ts$',
        // Test fixtures
        '/test/',
        // Generated code
        '/generated/',
        // Migrations
        '/db/migrations/',
        // Module files (NestJS wiring)
        '\\.module\\.ts$',
      ],
    },
    includeOnly: {
      path: '^src/',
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
      dot: {
        collapsePattern: 'node_modules/(@[^/]+/[^/]+|[^/]+)',
      },
      text: {
        highlightFocused: true,
      },
    },
  },
};
