const request = require('supertest');
const app = require('../src/app');
const { rankCourses, rankQuizzes } = require('../src/lib/recommend');

const NOW = new Date('2026-11-07T12:00:00Z').getTime();
const course = (id, matiere_id, matiere, nb_inscrits, jours = 60) => ({
  id, titre: `Cours ${id}`, matiere_id, matiere, nb_inscrits,
  created_at: new Date(NOW - jours * 86400000).toISOString(),
});

describe('Recommandation de cours', () => {
  test('une matière déjà suivie, un besoin et des élèves communs remontent un cours', () => {
    const ranked = rankCourses({
      candidates: [course(1, 1, 'Mathématiques', 2), course(2, 2, 'Sciences physiques', 2), course(3, 3, 'SVT', 5)],
      enrolledByMatiere: new Map([[1, 2]]),
      rateByMatiere: new Map([[2, 0.3]]),
      coEnrolled: new Map([[3, 4]]),
      now: NOW,
    });
    expect(ranked).toHaveLength(3);
    ranked.forEach((c) => expect(c.raisons.length).toBeGreaterThan(0));
    expect(ranked.find((c) => c.id === 1).raisons[0]).toMatch(/Vous suivez déjà 2 cours de Mathématiques/);
    expect(ranked.find((c) => c.id === 2).raisons.join(' ')).toMatch(/30 %/);
    expect(ranked.find((c) => c.id === 3).raisons.join(' ')).toMatch(/4 élèves/);
  });

  test('sans historique, la popularité et la nouveauté décident', () => {
    const ranked = rankCourses({
      candidates: [course(1, 1, 'Mathématiques', 0), course(2, 2, 'Sciences physiques', 6), course(3, 3, 'SVT', 0, 3)],
      enrolledByMatiere: new Map(), rateByMatiere: new Map(), coEnrolled: new Map(), now: NOW,
    });
    expect(ranked[0].id).toBe(2);
    expect(ranked[1].id).toBe(3);
    expect(ranked[1].raisons[0]).toBe('Nouveau cours.');
    expect(ranked[2].raisons[0]).toBe('Cours de votre niveau.');
  });

  test('une matière réussie ne reçoit pas de bonus de besoin', () => {
    const [c] = rankCourses({
      candidates: [course(1, 1, 'Mathématiques', 0)],
      enrolledByMatiere: new Map(), rateByMatiere: new Map([[1, 0.9]]), coEnrolled: new Map(), now: NOW,
    });
    expect(c.score).toBe(0);
  });
});

describe('Recommandation de quiz', () => {
  const quiz = (id, meilleur_taux, tentatives = 1, max_tentatives = 3) => ({ id, titre: `Quiz ${id}`, nb_questions: 10, meilleur_taux, tentatives, max_tentatives });

  test('les quiz faibles passent avant les nouveaux, les réussis sont écartés', () => {
    const ranked = rankQuizzes([quiz(1, null, 0), quiz(2, 0.4), quiz(3, 0.9), quiz(4, 0.2)]);
    expect(ranked.map((q) => q.id)).toEqual([4, 2, 1]);
    expect(ranked[0].raison).toBe('À retravailler : votre meilleur score est 2/10.');
  });

  test('un quiz sans tentative restante n’est pas recommandé', () => {
    expect(rankQuizzes([quiz(1, 0.1, 3, 3)])).toHaveLength(0);
    expect(rankQuizzes([quiz(1, 0.1, 9, 0)])).toHaveLength(1);
  });
});

describe('Route protégée', () => {
  test('GET /api/recommendations sans jeton renvoie 401', async () => {
    const res = await request(app).get('/api/recommendations');
    expect(res.statusCode).toBe(401);
  });
});
