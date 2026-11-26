// Système de recommandation pour l'élève : cours à suivre et quiz à passer ou retravailler.
// Il combine quatre signaux (tous expliqués à l'élève) :
//   1. affinité   : les matières des cours auxquels il est déjà inscrit
//   2. besoin     : les matières où son taux de réussite aux quiz est faible
//   3. filtrage collaboratif : les autres cours suivis par les élèves de ses propres cours
//   4. popularité et nouveauté du cours

const DAY = 86400000;
const WEAK_RATE = 0.6; // en dessous de 60 % de réussite, une matière est à renforcer

const pl = (n, singular, plural = `${singular}s`) => `${n} ${n > 1 ? plural : singular}`;

// candidates : cours publiés du niveau de l'élève auxquels il n'est pas inscrit
// enrolledByMatiere : Map(matiere_id -> nombre de cours suivis)
// rateByMatiere     : Map(matiere_id -> taux de réussite entre 0 et 1)
// coEnrolled        : Map(course_id -> nombre d'élèves communs)
function rankCourses({ candidates, enrolledByMatiere, rateByMatiere, coEnrolled, now = Date.now() }) {
  const totalEnrolled = [...enrolledByMatiere.values()].reduce((a, b) => a + b, 0);
  const maxCo = Math.max(1, ...coEnrolled.values());
  const maxPopularity = Math.max(1, ...candidates.map((c) => c.nb_inscrits));

  return candidates
    .map((c) => {
      const raisons = [];
      let score = 0;

      const sameMatiere = enrolledByMatiere.get(c.matiere_id) || 0;
      if (sameMatiere > 0 && totalEnrolled > 0) {
        score += 3 * (sameMatiere / totalEnrolled);
        raisons.push(`Vous suivez déjà ${pl(sameMatiere, 'cours', 'cours')} de ${c.matiere}.`);
      }

      const rate = rateByMatiere.get(c.matiere_id);
      if (rate !== undefined && rate < WEAK_RATE) {
        score += 3 * ((WEAK_RATE - rate) / WEAK_RATE);
        raisons.push(`Votre taux de réussite en ${c.matiere} est de ${Math.round(rate * 100)} % : ce cours peut vous aider.`);
      }

      const common = coEnrolled.get(c.id) || 0;
      if (common > 0) {
        score += 2 * (common / maxCo);
        raisons.push(`${pl(common, 'élève')} de vos cours suivent aussi celui-ci.`);
      }

      if (c.nb_inscrits > 0) {
        score += c.nb_inscrits / maxPopularity;
        if (raisons.length === 0) raisons.push(`Populaire auprès des élèves de votre niveau (${pl(c.nb_inscrits, 'inscrit')}).`);
      }

      if ((now - new Date(c.created_at).getTime()) / DAY <= 14) {
        score += 0.5;
        if (raisons.length === 0) raisons.push('Nouveau cours.');
      }

      if (raisons.length === 0) raisons.push('Cours de votre niveau.');
      return { ...c, score: Math.round(score * 100) / 100, raisons };
    })
    .sort((a, b) => b.score - a.score || b.nb_inscrits - a.nb_inscrits || b.id - a.id);
}

// rows : quiz publiés des cours de l'élève, avec son meilleur taux (null s'il ne l'a jamais passé)
function rankQuizzes(rows, limit = 5) {
  return rows
    .filter((r) => r.max_tentatives === 0 || r.tentatives < r.max_tentatives)
    .map((r) => {
      if (r.meilleur_taux === null || r.meilleur_taux === undefined) {
        return { ...r, priorite: 1, taux: 0, raison: 'Nouveau quiz à passer.' };
      }
      if (r.meilleur_taux < WEAK_RATE) {
        const best = Math.round(r.meilleur_taux * r.nb_questions);
        return { ...r, priorite: 0, taux: r.meilleur_taux, raison: `À retravailler : votre meilleur score est ${best}/${r.nb_questions}.` };
      }
      return null;
    })
    .filter(Boolean)
    .sort((a, b) => a.priorite - b.priorite || a.taux - b.taux || a.id - b.id)
    .slice(0, limit);
}

module.exports = { rankCourses, rankQuizzes, WEAK_RATE };
