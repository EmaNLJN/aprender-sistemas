import path from 'node:path';
import vm from 'node:vm';
import esbuild from 'esbuild';

export const repoRoot: string = path.resolve(import.meta.dirname, '..', '..');

export interface BundleOptions {
  minify?: boolean;
}

const iifeCache = new Map<string, string>();
const esmCache = new Map<string, string>();
const moduleCache = new Map<string, string>();

const MODULE_GLOBAL_NAME = '__sourceModule';

function buildOptions(relativePath: string, options: esbuild.BuildOptions): esbuild.BuildOptions {
  return {
    ...(options.stdin ? {} : { entryPoints: [path.join(repoRoot, relativePath)] }),
    bundle: true,
    write: false,
    logLevel: 'silent',
    ...options,
  };
}

function firstOutput(result: esbuild.BuildResult): string {
  const output = result.outputFiles?.[0];
  if (!output) throw new Error('esbuild no produjo salida');
  return output.text;
}

function bundleFailure(relativePath: string, error: unknown): Error {
  const failure = error as { errors?: esbuild.Message[]; message?: string };
  const details = failure.errors?.length
    ? failure.errors.map((message) => message.text).join('\n')
    : (failure.message ?? String(error));
  return new Error(`Could not bundle ${relativePath}:\n${details}`, { cause: error });
}

function build(relativePath: string, options: esbuild.BuildOptions): string {
  try {
    return firstOutput(esbuild.buildSync(buildOptions(relativePath, options)));
  } catch (error) {
    throw bundleFailure(relativePath, error);
  }
}

export function bundleSource(relativePath: string, options: BundleOptions = {}): string {
  const minify = options.minify ?? false;
  const key = `${relativePath}|minify=${minify}`;
  const cached = iifeCache.get(key);
  if (cached !== undefined) return cached;
  const text = build(relativePath, {
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    legalComments: 'inline',
    minify,
  });
  iifeCache.set(key, text);
  return text;
}

export async function importModule<T>(relativePath: string): Promise<T> {
  let text = esmCache.get(relativePath);
  if (text === undefined) {
    text = build(relativePath, {
      format: 'esm',
      platform: 'node',
      target: 'es2022',
      jsx: 'automatic',
    });
    esmCache.set(relativePath, text);
  }
  const url = `data:text/javascript;base64,${Buffer.from(text).toString('base64')}`;
  return (await import(url)) as T;
}

export function runModuleEntry<T>(
  context: vm.Context,
  name: string,
  contents: string,
  options: BundleOptions = {},
): T {
  const minify = options.minify ?? false;
  const key = `entry:${name}|minify=${minify}|${contents}`;
  let wrapped = moduleCache.get(key);
  if (wrapped === undefined) {
    const bundle = build(name, {
      stdin: { contents, resolveDir: repoRoot, loader: 'js', sourcefile: name },
      format: 'iife',
      globalName: MODULE_GLOBAL_NAME,
      platform: 'browser',
      target: 'es2020',
      legalComments: 'inline',
      minify,
    });
    wrapped = `(function () {\n${bundle}\nreturn ${MODULE_GLOBAL_NAME};\n})()`;
    moduleCache.set(key, wrapped);
  }
  return vm.runInContext(wrapped, context, { filename: name }) as T;
}
