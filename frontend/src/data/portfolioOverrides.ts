export interface PortfolioOverride {
  photo_id: string;
  title: string;
  category: string;
  description: string;
}

export function applyPortfolioOverrides<T extends { id: string; title: string; category: string; description: string }>(items: T[], overrides: PortfolioOverride[]): T[] {
  const byId = new Map(overrides.map(item => [item.photo_id, item]));
  return items.map(item => {
    const edit = byId.get(item.id);
    return edit ? { ...item, title: edit.title, category: edit.category, description: edit.description } : item;
  });
}
