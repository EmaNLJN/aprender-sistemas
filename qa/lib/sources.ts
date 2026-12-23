import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import esbuild from 'esbuild';
import { contentVersion, curriculumDocumentText } from './content-document.ts';

export const repoRoot: string = path.resolve(import.meta.dirname, '..', '..');

export interface BundleOptions {
  minify?: boolean;
  withContent?: boolean;
}

export interface RunOptions extends BundleOptions {
  timeout?: number;
}

const iifeCache = new Map<string, string>();
const esmCache = new Map<string, string>();
const appCache = new Map<string, string>();
const moduleCache = new Map<string, string>();

const MODULE_GLOBAL_NAME = '__sourceModule';
const START_CALL_STATEMENT = /^[ \t]*startApp\(\);?[ \t]*$/gm;
const DEFERRED_START = 'globalThis.deferredStartApp = startApp;';

export interface AppBundleOptions {
  withoutStartCall?: boolean;
}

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

async function buildWithPlugins(
  relativePath: string,
  options: esbuild.BuildOptions,
): Promise<string> {
  try {
    return firstOutput(await esbuild.build(buildOptions(relativePath, options)));
  } catch (error) {
    throw bundleFailure(relativePath, error);
  }
}

function entryWithContent(adapter: string): esbuild.BuildOptions {
  const fixture = path.join(repoRoot, 'qa', 'lib', 'publish-content-fixture.ts');
  return {
    stdin: {
      contents: `import ${JSON.stringify(fixture)};\nimport ${JSON.stringify(path.join(repoRoot, adapter))};`,
      resolveDir: repoRoot,
      loader: 'js',
      sourcefile: `with-content:${adapter}`,
    },
  };
}

export function bundleSource(relativePath: string, options: BundleOptions = {}): string {
  const minify = options.minify ?? false;
  const withContent = options.withContent ?? false;
  const key = `${relativePath}|minify=${minify}|withContent=${withContent}`;
  const cached = iifeCache.get(key);
  if (cached !== undefined) return cached;
  const text = build(relativePath, {
    ...(withContent ? entryWithContent(relativePath) : {}),
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    legalComments: 'inline',
    minify,
  });
  iifeCache.set(key, text);
  return text;
}

const groupCache = new Map<string, string>();

function groupEntry(relativePaths: readonly string[]): esbuild.BuildOptions {
  return {
    stdin: {
      contents: relativePaths
        .map((file) => `import ${JSON.stringify(path.join(repoRoot, file))};`)
        .join('\n'),
      resolveDir: repoRoot,
      loader: 'js',
      sourcefile: `group:${relativePaths.join('+')}`,
    },
  };
}

export function bundleSourceGroup(relativePaths: readonly string[]): string {
  const key = relativePaths.join('|');
  const cached = groupCache.get(key);
  if (cached !== undefined) return cached;
  const text = build(key, {
    ...groupEntry(relativePaths),
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  groupCache.set(key, text);
  return text;
}

export function runSourceGroup(
  context: vm.Context,
  relativePaths: readonly string[],
  options: RunOptions = {},
): void {
  vm.runInContext(bundleSourceGroup(relativePaths), context, {
    filename: relativePaths.join('+'),
    timeout: options.timeout,
  });
}

const APP_SOURCE = /[\\/]frontend[\\/]src[\\/]app[\\/].*\.tsx?$/;

function stripStartCall(): esbuild.Plugin {
  return {
    name: 'strip-start-call',
    setup(pluginBuild) {
      pluginBuild.onLoad({ filter: APP_SOURCE }, async (args) => ({
        contents: (await fs.promises.readFile(args.path, 'utf8')).replace(
          START_CALL_STATEMENT,
          DEFERRED_START,
        ),
        loader: args.path.endsWith('.tsx') ? 'tsx' : 'ts',
      }));
    },
  };
}

export async function bundleApp(
  relativePath: string,
  options: AppBundleOptions = {},
): Promise<string> {
  const withoutStartCall = options.withoutStartCall ?? false;
  const key = `${relativePath}|withoutStartCall=${withoutStartCall}`;
  const cached = appCache.get(key);
  if (cached !== undefined) return cached;
  const text = await buildWithPlugins(relativePath, {
    ...(withoutStartCall ? { plugins: [stripStartCall()] } : {}),
    format: 'iife',
    platform: 'browser',
    target: 'es2020',
    jsx: 'automatic',
    loader: { '.css': 'empty' },
    define: {
      'process.env.NODE_ENV': '"production"',
      __CONTENT_VERSION__: JSON.stringify(contentVersion()),
    },
  });
  appCache.set(key, text);
  return text;
}

export function runSource(
  context: vm.Context,
  relativePath: string,
  options: RunOptions = {},
): void {
  if (options.withContent) context.__TALLER_QA_CONTENT__ = curriculumDocumentText();
  vm.runInContext(bundleSource(relativePath, options), context, {
    filename: relativePath,
    timeout: options.timeout,
  });
}

export function runModule<T>(
  context: vm.Context,
  relativePath: string,
  options: RunOptions = {},
): T {
  const minify = options.minify ?? false;
  const key = `${relativePath}|minify=${minify}`;
  let wrapped = moduleCache.get(key);
  if (wrapped === undefined) {
    const bundle = build(relativePath, {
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
  return vm.runInContext(wrapped, context, {
    filename: relativePath,
    timeout: options.timeout,
  }) as T;
}

// Node does not resolve extensionless relative imports, so the module is bundled as ESM and loaded from a data: URL.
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

export function runModuleEntry<T>(context: vm.Context, name: string, contents: string): T {
  const key = `entry:${name}|${contents}`;
  let wrapped = moduleCache.get(key);
  if (wrapped === undefined) {
    const bundle = build(name, {
      stdin: { contents, resolveDir: repoRoot, loader: 'js', sourcefile: name },
      format: 'iife',
      globalName: MODULE_GLOBAL_NAME,
      platform: 'browser',
      target: 'es2020',
      legalComments: 'inline',
    });
    wrapped = `(function () {\n${bundle}\nreturn ${MODULE_GLOBAL_NAME};\n})()`;
    moduleCache.set(key, wrapped);
  }
  return vm.runInContext(wrapped, context, { filename: name }) as T;
}
