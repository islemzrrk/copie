// Règles de mot de passe : 8 caractères, une majuscule, une minuscule, un caractère spécial,
// et ni le nom ni le prénom de l'utilisateur.

const normalize = (value) =>
  String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Morceaux du nom complet (3 lettres ou plus) : « Islem Zarrouk » -> ["islem", "zarrouk"]
function nameParts(fullName) {
  return [...new Set(normalize(fullName).split(/[^a-z0-9]+/).filter((part) => part.length >= 3))];
}

function checkPassword(password, fullName) {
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

const MESSAGES = {
  longueur: 'Le mot de passe doit contenir au moins 8 caractères.',
  majuscule: 'Le mot de passe doit contenir au moins une lettre majuscule.',
  minuscule: 'Le mot de passe doit contenir au moins une lettre minuscule.',
  special: 'Le mot de passe doit contenir au moins un caractère spécial (par exemple ! ? @ # $ %).',
  sansNom: 'Le mot de passe ne doit contenir ni votre nom ni votre prénom.',
};

// Renvoie le message de la première règle non respectée, ou null si le mot de passe est valide.
function validatePassword(password, fullName) {
  const checks = checkPassword(password, fullName);
  const failed = Object.keys(checks).find((key) => !checks[key]);
  return failed ? MESSAGES[failed] : null;
}

module.exports = { checkPassword, validatePassword, nameParts };
