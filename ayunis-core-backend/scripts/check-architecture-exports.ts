import { readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import ts from 'typescript';
import type { Violation } from './check-architecture';

const SPEC_FILE = /\.(spec|test|e2e-spec)\.ts$/;
const EXPORTABLE_FOLDERS = ['application/use-cases/', 'application/guards/'];

interface ModuleFile {
  source: ts.SourceFile;
  imports: Map<string, string>;
}

/** A backend path such as `src/domain/x/x.module`, or the package name for anything from node_modules. */
function resolveImport(file: string, specifier: string): string {
  return specifier.startsWith('.')
    ? posix.join(posix.dirname(file), specifier)
    : specifier;
}

function collectImports(file: string, source: ts.SourceFile) {
  const imports = new Map<string, string>();
  for (const statement of source.statements.filter(ts.isImportDeclaration)) {
    const specifier = (statement.moduleSpecifier as ts.StringLiteral).text;
    const path = resolveImport(file, specifier);
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const element of bindings.elements) {
      imports.set(element.name.text, path);
    }
  }
  return imports;
}

/** The variable an identifier refers to, declared in the nearest enclosing block or the file. */
function findVariable(
  identifier: ts.Identifier,
): ts.VariableDeclaration | undefined {
  for (let scope = identifier.parent; !ts.isSourceFile(scope);) {
    scope = scope.parent;
    if (!ts.isBlock(scope) && !ts.isSourceFile(scope)) continue;
    const declaration = scope.statements
      .filter(ts.isVariableStatement)
      .flatMap((statement) => [...statement.declarationList.declarations])
      .find(
        ({ name }) => ts.isIdentifier(name) && name.text === identifier.text,
      );
    if (declaration) return declaration;
  }
  return undefined;
}

function parseModuleFile(root: string, file: string): ModuleFile {
  const text = readFileSync(join(root, file), 'utf8');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  return {
    source,
    imports: collectImports(file, source),
  };
}

function findExportsProperties(node: ts.Node): ts.Expression[] {
  const found: ts.Expression[] = [];
  const visit = (child: ts.Node) => {
    const named =
      (ts.isPropertyAssignment(child) ||
        ts.isShorthandPropertyAssignment(child)) &&
      ts.isIdentifier(child.name) &&
      child.name.text === 'exports';
    if (named && ts.isPropertyAssignment(child)) found.push(child.initializer);
    if (named && ts.isShorthandPropertyAssignment(child)) {
      found.push(child.name);
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return found;
}

function forwardRefTarget(expression: ts.Expression) {
  if (
    !ts.isCallExpression(expression) ||
    expression.expression.getText() !== 'forwardRef'
  ) {
    return undefined;
  }
  const callback = expression.arguments.at(0);
  return callback && ts.isArrowFunction(callback) && !ts.isBlock(callback.body)
    ? callback.body
    : undefined;
}

/** The individual exports, with array variables, spreads and forwardRef() unwrapped. */
function flattenExports(expression: ts.Expression): ts.Expression[] {
  if (ts.isArrayLiteralExpression(expression)) {
    return expression.elements.flatMap((element) =>
      flattenExports(
        ts.isSpreadElement(element) ? element.expression : element,
      ),
    );
  }
  const variable = ts.isIdentifier(expression)
    ? findVariable(expression)?.initializer
    : undefined;
  if (variable && ts.isArrayLiteralExpression(variable)) {
    return flattenExports(variable);
  }
  const target = forwardRefTarget(expression);
  return target ? flattenExports(target) : [expression];
}

/** `BullModule` for `BullModule.registerQueue(...)`, the identifier itself otherwise. */
function rootIdentifier(expression: ts.Expression): ts.Identifier | undefined {
  if (ts.isIdentifier(expression)) return expression;
  if (ts.isCallExpression(expression)) {
    return rootIdentifier(expression.expression);
  }
  return ts.isPropertyAccessExpression(expression)
    ? rootIdentifier(expression.expression)
    : undefined;
}

function exportName(expression: ts.Expression): string {
  const target = ts.isCallExpression(expression)
    ? expression.expression
    : expression;
  return target.getText().replace(/\s+/g, ' ');
}

// Besides its own use cases and guards, a root module may re-export any root
// module (its own siblings or another module's), third-party Nest modules and
// anything from src/common, none of which exposes a module's internals.
function isAllowedExport(
  path: string | undefined,
  moduleRoot: string,
  rootModuleDirs: Set<string>,
): boolean {
  if (!path) return false;
  const external = !path.startsWith('src/');
  const ownUseCaseOrGuard = EXPORTABLE_FOLDERS.some((folder) =>
    path.startsWith(`${moduleRoot}/${folder}`),
  );
  const rootModule =
    path.endsWith('.module') && rootModuleDirs.has(posix.dirname(path));
  return (
    external ||
    ownUseCaseOrGuard ||
    rootModule ||
    path.startsWith('src/common/')
  );
}

/** Rule 1's export rule for the *.module.ts files directly in one module (or group) root. */
export function checkRootModuleExports(
  root: string,
  moduleRoot: string,
  rootModuleDirs: Set<string>,
): Violation[] {
  const moduleFiles = readdirSync(join(root, moduleRoot))
    .filter((name) => name.endsWith('.module.ts') && !SPEC_FILE.test(name))
    .map((name) => posix.join(moduleRoot, name));
  return moduleFiles.flatMap((file) => {
    const { source, imports } = parseModuleFile(root, file);
    return findExportsProperties(source)
      .flatMap(flattenExports)
      .filter((expression) => {
        const identifier = rootIdentifier(expression);
        // A local variable shadows an import of the same name.
        const path =
          identifier && !findVariable(identifier)
            ? imports.get(identifier.text)
            : undefined;
        return !isAllowedExport(path, moduleRoot, rootModuleDirs);
      })
      .map((expression) => ({
        rule: 'root-module-exports' as const,
        key: `${file} exports ${exportName(expression)}`,
        message:
          'a root module exports only its use cases and guards, root modules, third-party modules and src/common providers',
      }));
  });
}
