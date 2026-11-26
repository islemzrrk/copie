const request = require('supertest');
const app = require('../src/app');

describe('Cours (accès protégé)', () => {
  test('GET /api/courses sans jeton renvoie 401', async () => {
    const res = await request(app).get('/api/courses');
    expect(res.statusCode).toBe(401);
  });

  test('POST /api/courses sans jeton renvoie 401', async () => {
    const res = await request(app).post('/api/courses').send({ titre: 'Test' });
    expect(res.statusCode).toBe(401);
  });

  test('GET /api/courses/mine sans jeton renvoie 401', async () => {
    const res = await request(app).get('/api/courses/mine');
    expect(res.statusCode).toBe(401);
  });

  test('DELETE /api/courses/1 sans jeton renvoie 401', async () => {
    const res = await request(app).delete('/api/courses/1');
    expect(res.statusCode).toBe(401);
  });
});
