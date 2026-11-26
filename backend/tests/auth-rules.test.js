const request = require('supertest');
const app = require('../src/app');

const base = { nom: 'Islem Zarrouk', email: 'test@exemple.com' };

describe('Inscription : règles de mot de passe et matière unique', () => {
  test('mot de passe sans caractère spécial refusé', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...base, mot_de_passe: 'Motdepasse12', role: 'etudiant', niveau: 'lycee_bac' });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/spécial/);
  });
  test('mot de passe contenant le nom refusé', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...base, mot_de_passe: 'Zarrouk#2026', role: 'etudiant', niveau: 'lycee_bac' });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/nom ni votre prénom/);
  });
  test('enseignant sans matière refusé', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...base, mot_de_passe: 'Soleil#2026', role: 'enseignant', niveaux: ['lycee_bac'] });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/matière/);
  });
  test('enseignant sans niveau refusé', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...base, mot_de_passe: 'Soleil#2026', role: 'enseignant', matiere_id: 1, niveaux: [] });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/niveau/);
  });
});
