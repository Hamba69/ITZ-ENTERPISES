import 'server-only';
import catalogue from './source-catalogue.json';
export const sourceMaterials = catalogue;
export function findSource(id: string) {
  return sourceMaterials.find((source) => source.id === id);
}
