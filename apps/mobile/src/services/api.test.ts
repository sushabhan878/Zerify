import { api, messageOf, session } from './api';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test' }));

const reply = (status: number, body: unknown) => ({ ok: status < 400, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) }) as Response;
const fetchMock = jest.fn();
beforeEach(() => { fetchMock.mockReset(); global.fetch = fetchMock; session.setToken(null); session.onUnauthorized(null); });

it('sends the session and JSON, and returns the answer', async () => {
  fetchMock.mockResolvedValue(reply(200, { id: 1 }));
  session.setToken('t');
  await expect(api.post('/x', { a: 1 })).resolves.toEqual({ id: 1 });
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe('http://api.test/x');
  expect(options).toMatchObject({ method: 'POST', body: '{"a":1}', headers: { Authorization: 'Bearer t', 'Content-Type': 'application/json' } });
});

it('shows the server’s explanation, but never the text of an unplanned failure', async () => {
  fetchMock.mockResolvedValueOnce(reply(400, { message: ['Name is required', 'Email is invalid'] }));
  await expect(api.get('/x')).rejects.toMatchObject({ status: 400, message: 'Name is required, Email is invalid' });
  fetchMock.mockResolvedValueOnce(reply(500, { message: 'Cashfree request failed (401): authentication Failed' }));
  const error = await api.get('/x').catch((reason) => reason);
  expect(messageOf(error)).toBe('Zerify is having trouble right now. Please try again shortly.');
  fetchMock.mockResolvedValueOnce(reply(502, '<html>Bad gateway</html>'));
  await expect(api.get('/x')).rejects.toThrow(/having trouble/);
});

it('explains a lost connection', async () => {
  fetchMock.mockRejectedValue(new TypeError('Network request failed'));
  await expect(api.get('/x')).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/internet connection/) });
});

it('ends the session only when the current token is refused', async () => {
  const ended = jest.fn();
  session.onUnauthorized(ended);
  fetchMock.mockResolvedValue(reply(401, {}));
  await api.get('/login').catch(() => null);
  expect(ended).not.toHaveBeenCalled();
  session.setToken('old');
  const slow = api.get('/x').catch(() => null);
  session.setToken('new');
  await slow;
  expect(ended).not.toHaveBeenCalled();
  await api.get('/x').catch(() => null);
  expect(ended).toHaveBeenCalledTimes(1);
});
