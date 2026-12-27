import type { Employee } from '../types';

/** Splits items into `count` rows whose lengths differ by at most one. */
export function splitRows<T>(items: T[], count: number): T[][] {
  return Array.from({ length: count }, (_, r) =>
    items.slice(
      Math.floor((r * items.length) / count),
      Math.floor(((r + 1) * items.length) / count)
    )
  );
}

/** Employees who may be featured: they have a photo and no excluded role. */
export function getFeaturable(employees: Employee[], excludedRoles: string): Employee[] {
  const excluded = new Set(
    excludedRoles.split('\n').map((r) => r.trim().toLowerCase()).filter(Boolean)
  );
  return employees.filter(
    (e) => e.gravatar && !excluded.has((e.role ?? '').trim().toLowerCase())
  );
}

export function initials({ firstName, lastName }: Employee): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}
