import type { Employee } from '../types';
import { gravatarUrl } from '../utils/gravatar';
import { loadSlackEmployees } from './slack';
import type { AppSettings } from '../store/settings';

const SAMPLE_ROLES = [
  'Software Engineer', 'Senior Software Engineer', 'Principal Engineer',
  'Product Manager', 'Designer', 'UX Researcher', 'Data Scientist',
  'Engineering Manager', 'VP of Engineering', 'CEO', 'CTO',
  'Marketing Manager', 'Sales Engineer', 'Customer Success', 'DevOps Engineer',
  'Frontend Engineer', 'Backend Engineer', 'QA Engineer', 'Security Engineer',
  'Technical Writer',
];

interface RandomUserResult {
  name: { first: string; last: string };
  email: string;
  picture: { large: string };
}

async function loadFromRandomUser(count: number): Promise<Employee[]> {
  const res = await fetch(
    `https://randomuser.me/api/?results=${count}&inc=name,email,picture&nat=us,gb,au,ca,nz`
  );
  if (!res.ok) throw new Error('Failed to fetch demo users from randomuser.me');
  const data: { results: RandomUserResult[] } = await res.json();
  return data.results.map((u, i) => ({
    id: i,
    email: u.email,
    firstName: u.name.first,
    lastName: u.name.last,
    role: SAMPLE_ROLES[i % SAMPLE_ROLES.length],
    gravatar: u.picture.large,
  }));
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export function parseCustomJson(data: unknown, showShame = false): Employee[] {
  const users = (data as { users?: unknown } | null)?.users;
  if (!Array.isArray(users)) throw new Error('Expected JSON in the shape { "users": [...] }');

  return users
    .map((u) => ({
      email: text(u?.email),
      firstName: text(u?.firstName),
      lastName: text(u?.lastName),
      role: text(u?.role) || undefined,
    }))
    .filter((u) => u.email || u.firstName || u.lastName)
    .map((u, id) => ({
      ...u,
      id,
      gravatar: u.email ? gravatarUrl(u.email, showShame ? 'blank' : '404') : undefined,
    }));
}

// Errors leave out the URL: it may carry a key, and they are shown on a public display.
export async function loadCustomEmployees(url: string, showShame = false): Promise<Employee[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Employee request failed: HTTP ${res.status}`);
  return parseCustomJson(await res.json(), showShame);
}

export async function loadEmployees(
  settings: Pick<AppSettings, 'dataSource' | 'customUrl' | 'demoUserCount'>
): Promise<Employee[]> {
  const showShame = new URLSearchParams(window.location.search).get('shame') !== null;

  switch (settings.dataSource) {
    case 'url': {
      if (!settings.customUrl) throw new Error('No custom URL configured.');
      return loadCustomEmployees(settings.customUrl, showShame);
    }

    case 'slack':
      return loadSlackEmployees();

    case 'demo':
    default:
      return loadFromRandomUser(settings.demoUserCount);
  }
}
