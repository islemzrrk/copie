const request = require('supertest');
const app = require('../src/app');

describe('Quiz (accès protégé)', () => {
  test.each([
    ['get', '/api/quizzes?course=1'],
    ['post', '/api/quizzes/generate'],
    ['get', '/api/quizzes/1'],
    ['post', '/api/quizzes/1/start'],
    ['post', '/api/quizzes/1/attempts/1/submit'],
  ])('%s %s sans jeton renvoie 401', async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.statusCode).toBe(401);
  });
});
