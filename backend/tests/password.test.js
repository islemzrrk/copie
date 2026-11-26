const { validatePassword, checkPassword } = require('../src/lib/password');

describe('Mot de passe sécurisé', () => {
  const nom = 'Islem Zarrouk';

  test('un mot de passe conforme est accepté', () => {
    expect(validatePassword('Soleil#2026', nom)).toBeNull();
  });
  test('chaque règle est vérifiée', () => {
    expect(validatePassword('Ab#1', nom)).toMatch(/8 caractères/);
    expect(validatePassword('motdepasse#1', nom)).toMatch(/majuscule/);
    expect(validatePassword('MOTDEPASSE#1', nom)).toMatch(/minuscule/);
    expect(validatePassword('Motdepasse12', nom)).toMatch(/spécial/);
  });
  test('le nom et le prénom sont refusés, même avec accents ou majuscules', () => {
    expect(validatePassword('Islem#2026ab', nom)).toMatch(/nom ni votre prénom/);
    expect(validatePassword('#ZARROUK-2026a', nom)).toMatch(/nom ni votre prénom/);
    expect(validatePassword('Éléphant#Zarrouk', 'Élie Zarrouk')).toMatch(/nom ni votre prénom/);
  });
  test('les petits morceaux de nom (moins de 3 lettres) sont ignorés', () => {
    expect(checkPassword('Soleil#2026', 'Ali De').sansNom).toBe(true);
  });
});
