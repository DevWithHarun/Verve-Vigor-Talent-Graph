const fs = require('node:fs');
const path = require('node:path');

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function featureDirectories() {
  return ['apps/web', 'apps/api'].flatMap((app) => {
    const directory = path.join(app, 'src', 'features');
    return fs.existsSync(directory)
      ? fs.readdirSync(directory, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => ({ app, name: entry.name }))
      : [];
  });
}

const crossFeatureImports = featureDirectories().map(({ app, name }) => ({
  name: `${app.replace('/', '-')}-${name}-cross-feature-barrel`,
  comment: 'Cross-feature imports must use the destination feature index.ts.',
  severity: 'warn',
  from: { path: `^${app}/src/features/${escapeRegExp(name)}/` },
  to: {
    path: `^${app}/src/features/(?!${escapeRegExp(name)}/)[^/]+/(?!index\\.tsx?$)`,
  },
}));

module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'domain-no-app-imports',
      severity: 'error',
      from: { path: '^packages/domain/' },
      to: { path: '^apps/' },
    },
    {
      name: 'domain-no-forbidden-libraries',
      severity: 'error',
      from: { path: '^packages/domain/' },
      to: {
        dependencyTypes: ['npm'],
        path: '(^|/)node_modules/(react|firebase|firebase-admin|express)(/|$)',
      },
    },
    {
      name: 'domain-no-filesystem',
      severity: 'error',
      from: { path: '^packages/domain/' },
      to: { dependencyTypes: ['core'], path: '^(node:)?fs(?:/|$)' },
    },
    {
      name: 'web-api-boundary',
      severity: 'error',
      from: { path: '^apps/web/' },
      to: { path: '^apps/api/' },
    },
    {
      name: 'api-web-boundary',
      severity: 'error',
      from: { path: '^apps/api/' },
      to: { path: '^apps/web/' },
    },
    {
      name: 'web-shared-does-not-import-features',
      severity: 'error',
      from: { path: '^apps/web/src/shared/' },
      to: { path: '^apps/web/src/features/' },
    },
    {
      name: 'api-shared-does-not-import-features',
      severity: 'error',
      from: { path: '^apps/api/src/shared/' },
      to: { path: '^apps/api/src/features/' },
    },
    ...crossFeatureImports,
  ],
  options: {
    doNotFollow: {
      path: 'node_modules',
      dependencyTypes: ['npm', 'npm-dev', 'npm-optional', 'npm-peer'],
    },
    tsConfig: {
      fileName: 'apps/web/tsconfig.json',
    },
  },
};
