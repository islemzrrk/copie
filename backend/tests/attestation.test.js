const request = require('supertest');
const app = require('../src/app');

describe('Attestation de CAPES', () => {
  test('inscription enseignant sans fichier refusée', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ nom: 'Ali Test', email: 'ali@exemple.com', mot_de_passe: 'Soleil#2026', role: 'enseignant', matiere_id: 1, niveaux: ['lycee_bac'] });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/attestation/);
  });

  test.each([
    ['post', '/api/users/me/attestation'],
    ['get', '/api/users/me/attestation'],
    ['get', '/api/admin/users/1/attestation'],
  ])('%s %s sans jeton renvoie 401', async (method, url) => {
    expect((await request(app)[method](url)).statusCode).toBe(401);
  });
});
