/** Product categories, and putting them in order: each one followed by its sub-categories. */
export interface Category { id: string; name: string; parentId: string | null; isActive: boolean }
export interface TreeCategory extends Category {
  depth: number;
  /** With what it sits inside, e.g. "Food › Noodles". */
  path: string;
  /** The categories it sits inside. */
  above: string[];
}

export function inTreeOrder(all: Category[]): TreeCategory[] {
  const below = (parent: TreeCategory | null): TreeCategory[] =>
    all
      .filter((c) => c.parentId === (parent?.id ?? null))
      .flatMap((c) => {
        const here = { ...c, depth: parent ? parent.depth + 1 : 0, path: parent ? `${parent.path} › ${c.name}` : c.name, above: parent ? [...parent.above, parent.id] : [] };
        return [here, ...below(here)];
      });
  return below(null);
}
