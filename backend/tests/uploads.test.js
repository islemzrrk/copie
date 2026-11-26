const request = require('supertest');
const app = require('../src/app');

describe('Fichiers et enseignement (accès protégé)', () => {
  test('POST /api/courses/1/resources/file sans jeton renvoie 401', async () => {
    const res = await request(app).post('/api/courses/1/resources/file');
    expect(res.statusCode).toBe(401);
  });

  test('GET /api/courses/1/resources/1/file sans jeton renvoie 401', async () => {
    const res = await request(app).get('/api/courses/1/resources/1/file');
    expect(res.statusCode).toBe(401);
  });

  // Matière et niveaux sont choisis une fois pour toutes à l'inscription : plus de route de modification.
  test('PUT /api/users/me/enseignement n\'existe plus', async () => {
    const res = await request(app).put('/api/users/me/enseignement').send({ matieres: [1], niveaux: ['lycee_bac'] });
    expect([401, 404]).toContain(res.statusCode);
  });
});
