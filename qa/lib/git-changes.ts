import { execFileSync, spawnSync } from 'node:child_process';

export function changedPathsIn(repo: string, from: string, to: string): string[] | null {
  const known = spawnSync('git', ['cat-file', '-e', `${from}^{commit}`], { cwd: repo });
  if (known.status !== 0) return null;
  return execFileSync('git', ['diff', '-z', '--name-only', '--no-renames', from, to], {
    cwd: repo,
    encoding: 'utf8',
  })
    .split('\0')
    .filter((changed) => changed !== '');
}
