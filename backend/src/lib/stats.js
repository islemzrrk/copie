// Calculs statistiques (fonctions pures, testées sans base de données).
const { isCorrect } = require('./grading');

const SUCCESS_RATE = 0.5; // une tentative est « réussie » à partir de 50 %
const BINS = ['0-20 %', '20-40 %', '40-60 %', '60-80 %', '80-100 %'];

const rate = (a) => (a.total > 0 ? a.score / a.total : 0);
const pct = (value) => Math.round(value * 100);
const mean = (list) => (list.length ? list.reduce((s, v) => s + v, 0) / list.length : null);
const meanPct = (attempts) => (attempts.length ? pct(mean(attempts.map(rate))) : null);
const successPct = (attempts) => (attempts.length ? pct(attempts.filter((a) => rate(a) >= SUCCESS_RATE).length / attempts.length) : null);
const dayKey = (date) => new Date(date).toISOString().slice(0, 10);
const shortDay = (key) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;

// Nombre d'évènements par jour sur les N derniers jours (jours vides inclus)
function lastDays(dates, days = 14, now = new Date()) {
  const counts = new Map();
  dates.forEach((d) => counts.set(dayKey(d), (counts.get(dayKey(d)) || 0) + 1));
  return Array.from({ length: days }, (_, i) => {
    const key = dayKey(new Date(now.getTime() - (days - 1 - i) * 86400000));
    return { jour: key, label: shortDay(key), value: counts.get(key) || 0 };
  });
}

// Répartition des notes en 5 tranches
function distribution(attempts) {
  const counts = BINS.map(() => 0);
  attempts.forEach((a) => { counts[Math.min(BINS.length - 1, Math.floor(rate(a) * BINS.length))] += 1; });
  return BINS.map((label, i) => ({ label, value: counts[i] }));
}

// Une ligne par quiz : tentatives, élèves, moyenne et taux de réussite
function perQuiz(quizzes, attempts) {
  return quizzes
    .map((q) => {
      const list = attempts.filter((a) => a.quiz_id === q.id);
      return {
        id: q.id, titre: q.titre, cours: q.cours,
        tentatives: list.length,
        eleves: new Set(list.map((a) => a.user_id)).size,
        moyenne_pct: meanPct(list),
        taux_reussite_pct: successPct(list),
      };
    })
    .sort((a, b) => b.tentatives - a.tentatives || a.id - b.id);
}

// Questions les moins bien réussies (toutes tentatives confondues)
function hardQuestions(questions, attempts, limit = 5) {
  return questions
    .map((q) => {
      const list = attempts.filter((a) => a.quiz_id === q.quiz_id);
      if (list.length === 0) return null;
      const right = list.filter((a) => isCorrect(q, (a.reponses || {})[q.id])).length;
      return { id: q.id, enonce: q.enonce, quiz: q.quiz, reponses: list.length, taux_reussite_pct: pct(right / list.length) };
    })
    .filter(Boolean)
    .sort((a, b) => a.taux_reussite_pct - b.taux_reussite_pct || b.reponses - a.reponses)
    .slice(0, limit);
}

// Moyenne par matière (élève)
function byMatiere(attempts) {
  const groups = new Map();
  attempts.forEach((a) => groups.set(a.matiere, [...(groups.get(a.matiere) || []), a]));
  return [...groups.entries()]
    .map(([matiere, list]) => ({ matiere, moyenne_pct: meanPct(list), tentatives: list.length }))
    .sort((a, b) => a.moyenne_pct - b.moyenne_pct);
}

// Courbe d'évolution des notes (20 dernières tentatives, de la plus ancienne à la plus récente)
function evolution(attempts, limit = 20) {
  return attempts.slice(-limit).map((a) => ({ label: shortDay(dayKey(a.fin)), value: pct(rate(a)), quiz: a.quiz }));
}

module.exports = { distribution, perQuiz, hardQuestions, byMatiere, evolution, lastDays, meanPct, successPct, SUCCESS_RATE };
