import { afterEach, expect, test, vi } from 'vitest';
import { loadCustomEmployees, parseCustomJson } from './employees';
import { loadSlackEmployees } from './slack';

afterEach(() => vi.unstubAllGlobals());

test('parseCustomJson keeps usable records and gives each a unique id', () => {
  const users = [
    { email: 'a@example.com', firstName: 'Ann', lastName: 'Lee', role: 7 },
    { email: 'a@example.com', firstName: 'Bob' },
    { email: null, firstName: 'Cy' },
    {},
    null,
  ];
  const parsed = parseCustomJson({ users });
  expect(parsed.map((e) => [e.id, e.firstName, e.role, !!e.gravatar])).toEqual([
    [0, 'Ann', undefined, true],
    [1, 'Bob', undefined, true],
    [2, 'Cy', undefined, false],
  ]);
});

test.each([null, [], {}, { users: 'nope' }])('parseCustomJson rejects %j', (data) => {
  expect(() => parseCustomJson(data)).toThrow('Expected JSON');
});

test('a failed request does not reveal the endpoint URL', async () => {
  vi.stubGlobal('fetch', async () => new Response('', { status: 403 }));
  const error = await loadCustomEmployees('https://example.com/?key=secret').catch(String);
  expect(error).toContain('HTTP 403');
  expect(error).not.toContain('secret');
});

test('Slack loading follows pages and skips bots and members without photos', async () => {
  const member = (id: string, profile: object | undefined, over = {}) =>
    ({ id, name: id, is_bot: false, deleted: false, profile, ...over });
  const photo = { real_name: 'Ann Lee', is_custom_image: true, image_512: 'big.jpg' };
  const pages = [
    { ok: true, members: [member('U1', photo), member('U2', undefined)], response_metadata: { next_cursor: 'n' } },
    { ok: true, members: [member('U3', photo, { is_bot: true }), member('U4', photo)] },
  ];
  const fetchMock = vi.fn(async (url: string) => Response.json(pages[url.includes('cursor=n') ? 1 : 0]));
  vi.stubGlobal('fetch', fetchMock);

  const people = await loadSlackEmployees();
  expect(people.map((e) => [e.id, e.email, e.gravatar])).toEqual([
    [0, 'U1@slack', 'big.jpg'],
    [1, 'U4@slack', 'big.jpg'],
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
