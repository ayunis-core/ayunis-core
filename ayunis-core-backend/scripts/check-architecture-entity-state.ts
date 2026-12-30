import { join, posix, relative, sep } from 'node:path';
import ts from 'typescript';
import type { Violation } from './check-architecture';

const SPEC_FILE = /\.(spec|test|e2e-spec)\.ts$/;

interface FieldWrite {
  owner: string;
  field: string;
}

// The real type check resolves imports the way the backend does; without its
// config every import would be `any` and the rule would silently pass.
function readCompilerOptions(root: string): ts.CompilerOptions {
  const fail = (diagnostic: ts.Diagnostic): never => {
    throw new Error(
      ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
    );
  };
  const parsed = ts.getParsedCommandLineOfConfigFile(
    join(root, 'tsconfig.json'),
    { noEmit: true, incremental: false },
    {
      ...ts.sys,
      readDirectory: () => [],
      onUnRecoverableConfigFileDiagnostic: fail,
    },
  );
  return parsed?.options ?? {};
}

/** `x.y` in `x.y = …`, `x.y ??= …`, `x.y++` and the like. */
function writtenProperty(
  node: ts.Node,
): ts.PropertyAccessExpression | undefined {
  let target: ts.Expression | undefined;
  if (ts.isBinaryExpression(node)) {
    const { kind } = node.operatorToken;
    const assigns =
      kind >= ts.SyntaxKind.FirstAssignment &&
      kind <= ts.SyntaxKind.LastAssignment;
    target = assigns ? node.left : undefined;
  } else if (
    ts.isPostfixUnaryExpression(node) ||
    (ts.isPrefixUnaryExpression(node) &&
      [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(
        node.operator,
      ))
  ) {
    target = node.operand;
  }
  return target && ts.isPropertyAccessExpression(target) ? target : undefined;
}

/** The class a field belongs to; setters are behavior of the class, not fields. */
function fieldOwner(
  declaration: ts.Declaration,
): ts.ClassLikeDeclaration | undefined {
  if (ts.isPropertyDeclaration(declaration)) return declaration.parent;
  return ts.isParameter(declaration) &&
    ts.isConstructorDeclaration(declaration.parent)
    ? declaration.parent.parent
    : undefined;
}

/** Rule 5: `application/` changes domain objects through their methods, never by assigning their fields. */
export function checkEntityState(
  root: string,
  files: string[],
  modules: string[],
): Violation[] {
  const applicationFiles = files.filter((file) => !SPEC_FILE.test(file));
  const program = ts.createProgram(
    applicationFiles.map((file) => join(root, file)),
    readCompilerOptions(root),
  );
  const checker = program.getTypeChecker();
  const isDomainFile = (source: ts.SourceFile) => {
    const path = relative(root, source.fileName).split(sep).join(posix.sep);
    return modules.some((module) => path.startsWith(`${module}/domain/`));
  };

  const domainFieldWrite = (node: ts.Node): FieldWrite | undefined => {
    const property = writtenProperty(node);
    if (!property) return undefined;
    const owner = checker
      .getSymbolAtLocation(property.name)
      ?.declarations?.map(fieldOwner)
      .find(
        (candidate) => candidate && isDomainFile(candidate.getSourceFile()),
      );
    return owner
      ? { owner: owner.name?.text ?? '(anonymous)', field: property.name.text }
      : undefined;
  };

  return applicationFiles.flatMap((file) => {
    const source = program.getSourceFile(join(root, file));
    const violations: Violation[] = [];
    const visit = (node: ts.Node) => {
      const write = domainFieldWrite(node);
      if (write) {
        violations.push({
          rule: 'entity-state',
          key: `${file} sets ${write.owner}.${write.field}`,
          message: `application/ must not assign fields of domain classes; call a method on ${write.owner} that applies the rule`,
        });
      }
      ts.forEachChild(node, visit);
    };
    if (source) visit(source);
    return violations;
  });
}
