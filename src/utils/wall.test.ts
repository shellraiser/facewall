import { expect, test } from 'vitest';
import type { Employee } from '../types';
import { gravatarUrlSized } from './gravatar';
import { getFeaturable, initials, splitRows } from './wall';

const person = (over: Partial<Employee>): Employee => ({
  id: 0, email: '', firstName: '', lastName: '', gravatar: 'photo.jpg', ...over,
});

test('splitRows keeps everyone and never leaves a row empty', () => {
  const rows = splitRows([...Array(10).keys()], 7);
  expect(rows.flat()).toEqual([...Array(10).keys()]);
  expect(rows.map((r) => r.length).sort()).toEqual([1, 1, 1, 1, 2, 2, 2]);
});

test('getFeaturable drops excluded roles and people without a photo', () => {
  const people = [
    person({ id: 1, role: ' ceo ' }),
    person({ id: 2, role: 'Designer' }),
    person({ id: 3, gravatar: undefined }),
    person({ id: 4 }),
  ];
  expect(getFeaturable(people, 'CEO\n\n').map((e) => e.id)).toEqual([2, 4]);
  expect(getFeaturable([people[0]], 'CEO')).toEqual([]);
});

test('initials copes with missing names', () => {
  expect(initials(person({ firstName: 'jane', lastName: 'smith' }))).toBe('JS');
  expect(initials(person({}))).toBe('');
});

test('gravatarUrlSized only resizes real Gravatar URLs', () => {
  expect(gravatarUrlSized('https://secure.gravatar.com/avatar/x?d=404', 80))
    .toBe('https://secure.gravatar.com/avatar/x?d=404&s=80');
  for (const url of ['https://cdn.example/p?from=gravatar.com', '/gravatar.com/p.jpg']) {
    expect(gravatarUrlSized(url, 80)).toBe(url);
  }
});
