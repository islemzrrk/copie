const request = require('supertest');
const app = require('../src/app');
const stats = require('../src/lib/stats');

const attempt = (quiz_id, user_id, score, total = 10, fin = '2026-11-05T10:00:00Z', reponses = {}) => ({ quiz_id, user_id, score, total, fin, reponses });

describe('Statistiques', () => {
  test('moyenne et taux de réussite', () => {
    const list = [attempt(1, 1, 10), attempt(1, 2, 5), attempt(1, 3, 0)];
    expect(stats.meanPct(list)).toBe(50);
    expect(stats.successPct(list)).toBe(67);
    expect(stats.meanPct([])).toBeNull();
  });

  test('répartition des notes en 5 tranches', () => {
    const d = stats.distribution([attempt(1, 1, 0), attempt(1, 2, 10), attempt(1, 3, 5), attempt(1, 4, 9)]);
    expect(d.map((x) => x.value)).toEqual([1, 0, 1, 0, 2]);
  });

  test('activité des 14 derniers jours, jours vides inclus', () => {
    const now = new Date('2026-11-07T12:00:00Z');
    const days = stats.lastDays(['2026-11-07T08:00:00Z', '2026-11-07T09:00:00Z', '2026-11-01T09:00:00Z'], 14, now);
    expect(days).toHaveLength(14);
    expect(days[13]).toMatchObject({ label: '07/11', value: 2 });
    expect(days.find((d) => d.label === '01/11').value).toBe(1);
  });

  test('questions les plus difficiles', () => {
    const questions = [
      { id: 1, quiz_id: 1, quiz: 'Quiz A', enonce: 'Facile ?', type: 'single', bonnes: ['a'] },
      { id: 2, quiz_id: 1, quiz: 'Quiz A', enonce: 'Difficile ?', type: 'single', bonnes: ['b'] },
    ];
    const attempts = [
      attempt(1, 1, 1, 2, undefined, { 1: 'a', 2: 'a' }),
      attempt(1, 2, 1, 2, undefined, { 1: 'a', 2: 'c' }),
      attempt(1, 3, 2, 2, undefined, { 1: 'a', 2: 'b' }),
    ];
    const hard = stats.hardQuestions(questions, attempts);
    expect(hard[0]).toMatchObject({ enonce: 'Difficile ?', taux_reussite_pct: 33, reponses: 3 });
    expect(hard[1].taux_reussite_pct).toBe(100);
  });

  test('une ligne par quiz et moyenne par matière', () => {
    const rows = stats.perQuiz([{ id: 1, titre: 'A', cours: 'C' }, { id: 2, titre: 'B', cours: 'C' }], [attempt(1, 1, 8), attempt(1, 1, 4)]);
    expect(rows[0]).toMatchObject({ id: 1, tentatives: 2, eleves: 1, moyenne_pct: 60, taux_reussite_pct: 100 });
    expect(rows[1]).toMatchObject({ id: 2, tentatives: 0, moyenne_pct: null });
    const m = stats.byMatiere([{ matiere: 'Maths', score: 3, total: 10 }, { matiere: 'SVT', score: 9, total: 10 }]);
    expect(m[0].matiere).toBe('Maths');
  });

  test('GET /api/stats/me sans jeton renvoie 401', async () => {
    expect((await request(app).get('/api/stats/me')).statusCode).toBe(401);
  });
});
