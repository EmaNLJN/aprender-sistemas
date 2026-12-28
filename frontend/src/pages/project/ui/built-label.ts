export function builtLabel(built: number, total: number): string {
  const floors = built === 1 ? 'piso construido' : 'pisos construidos';
  return `${built} ${floors}, ${total - built} por hacer`;
}
