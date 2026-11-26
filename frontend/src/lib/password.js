// Mêmes règles que le serveur (backend/src/lib/password.js) : affichage en direct dans le formulaire.

const normalize = (value) =>
  String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function nameParts(fullName) {
  return [...new Set(normalize(fullName).split(/[^a-z0-9]+/).filter((part) => part.length >= 3))];
}

export function checkPassword(password, fullName) {
  const value = String(password ?? '');
  const flat = normalize(value);
  return {
    longueur: value.length >= 8,
    majuscule: /\p{Lu}/u.test(value),
    minuscule: /\p{Ll}/u.test(value),
    special: /[^\p{L}\p{N}\s]/u.test(value),
    sansNom: !nameParts(fullName).some((part) => flat.includes(part)),
  };
}

export const PASSWORD_RULES = [
  ['longueur', '8 caractères minimum'],
  ['majuscule', 'Une lettre majuscule'],
  ['minuscule', 'Une lettre minuscule'],
  ['special', 'Un caractère spécial (! ? @ # $ %…)'],
  ['sansNom', 'Ni votre nom ni votre prénom'],
];
