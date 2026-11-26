// Normalise un texte pour comparer des réponses courtes : sans accents, majuscules ni ponctuation.
const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[.,;:!?«»"“”()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// question : { type, bonnes } ; answer : texte (réponse courte), identifiant ou liste d'identifiants
function isCorrect(question, answer) {
  if (question.type === 'short') {
    const given = normalizeText(answer);
    return given !== '' && question.bonnes.some((b) => normalizeText(b) === given);
  }
  const given = (Array.isArray(answer) ? answer : answer == null || answer === '' ? [] : [answer]).map(String).sort();
  const expected = question.bonnes.map(String).sort();
  return given.length === expected.length && given.every((v, i) => v === expected[i]);
}

const text = (value, min, max) => {
  if (typeof value !== 'string') return null;
  const t = value.trim();
  return t.length >= min && t.length <= max ? t : null;
};

const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f'];

// Construit une question valide à partir d'une saisie (enseignant) ou d'une réponse de l'IA.
//   single / multiple : options = ["texte", ...], bonnes = [indices]
//   boolean           : bonnes = [true | false | 'true' | 'false']
//   short             : bonnes = ["réponse acceptée", ...]
// Renvoie { error } ou { type, enonce, options, bonnes, explication }.
function buildQuestion(input) {
  const type = input?.type;
  const enonce = text(input?.enonce, 5, 500);
  if (!enonce) return { error: 'L’énoncé doit contenir entre 5 et 500 caractères.' };
  const explication = input.explication ? text(input.explication, 0, 500) : '';
  if (explication === null) return { error: 'L’explication est limitée à 500 caractères.' };

  if (type === 'single' || type === 'multiple') {
    const labels = (Array.isArray(input.options) ? input.options : []).map((o) => text(o, 1, 200));
    if (labels.length < 2 || labels.length > 6 || labels.includes(null)) {
      return { error: 'Une question à choix doit avoir entre 2 et 6 options non vides (200 caractères maximum).' };
    }
    if (new Set(labels.map(normalizeText)).size !== labels.length) return { error: 'Les options doivent être différentes.' };

    const indexes = [...new Set((Array.isArray(input.bonnes) ? input.bonnes : []).map(Number))];
    if (!indexes.every((i) => Number.isInteger(i) && i >= 0 && i < labels.length)) return { error: 'Bonne réponse invalide.' };
    if (type === 'single' && indexes.length !== 1) return { error: 'Choisissez exactement une bonne réponse.' };
    if (type === 'multiple' && indexes.length < 1) return { error: 'Choisissez au moins une bonne réponse.' };

    return {
      type, enonce, explication,
      options: labels.map((label, i) => ({ id: LETTERS[i], label })),
      bonnes: indexes.map((i) => LETTERS[i]),
    };
  }

  if (type === 'boolean') {
    const value = String(input.bonnes?.[0]);
    if (value !== 'true' && value !== 'false') return { error: 'Indiquez si l’affirmation est vraie ou fausse.' };
    return {
      type, enonce, explication,
      options: [{ id: 'true', label: 'Vrai' }, { id: 'false', label: 'Faux' }],
      bonnes: [value],
    };
  }

  if (type === 'short') {
    const accepted = [];
    (Array.isArray(input.bonnes) ? input.bonnes : []).forEach((b) => {
      const t = text(b, 1, 100);
      if (t && !accepted.some((a) => normalizeText(a) === normalizeText(t))) accepted.push(t);
    });
    if (accepted.length < 1 || accepted.length > 5) return { error: 'Indiquez entre 1 et 5 réponses acceptées.' };
    return { type, enonce, explication, options: null, bonnes: accepted };
  }

  return { error: 'Type de question invalide.' };
}

module.exports = { normalizeText, isCorrect, buildQuestion };
