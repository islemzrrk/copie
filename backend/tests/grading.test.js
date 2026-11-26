const { isCorrect, buildQuestion, normalizeText } = require('../src/lib/grading');
const { generateLocal, parseAiQuestions } = require('../src/lib/generator');

describe('Correction automatique', () => {
  test('réponse courte : accents, majuscules et espaces ignorés', () => {
    expect(normalizeText('  Été, « Énergie » !')).toBe('ete energie');
    expect(isCorrect({ type: 'short', bonnes: ['JWT', 'JSON Web Token'] }, ' jwt ')).toBe(true);
    expect(isCorrect({ type: 'short', bonnes: ['JWT'] }, '')).toBe(false);
  });
  test('choix unique, multiple et vrai ou faux', () => {
    expect(isCorrect({ type: 'single', bonnes: ['b'] }, 'b')).toBe(true);
    expect(isCorrect({ type: 'single', bonnes: ['b'] }, 'a')).toBe(false);
    expect(isCorrect({ type: 'multiple', bonnes: ['a', 'c'] }, ['c', 'a'])).toBe(true);
    expect(isCorrect({ type: 'multiple', bonnes: ['a', 'c'] }, ['a'])).toBe(false);
    expect(isCorrect({ type: 'boolean', bonnes: ['false'] }, 'false')).toBe(true);
  });
});

describe('Validation et génération', () => {
  test('buildQuestion refuse les questions invalides', () => {
    expect(buildQuestion({ type: 'single', enonce: 'Question valide ?', options: ['A', 'B'], bonnes: [0, 1] }).error).toBeTruthy();
    expect(buildQuestion({ type: 'single', enonce: 'Question valide ?', options: ['A', 'A'], bonnes: [0] }).error).toBeTruthy();
    expect(buildQuestion({ type: 'single', enonce: 'Question valide ?', options: ['A', 'B'], bonnes: [1] }).bonnes).toEqual(['b']);
  });
  test('la réponse de l’IA est lue même avec du texte autour', () => {
    const output = 'Voici :\n```json\n{"questions":[{"type":"boolean","enonce":"Le soleil est une étoile.","bonnes":[true]},{"type":"single","enonce":"Cassée","options":["A"],"bonnes":[0]}]}\n```';
    expect(parseAiQuestions(output)).toHaveLength(1);
    expect(() => parseAiQuestions('pas de json')).toThrow();
  });
  test('le générateur local produit des questions valides', () => {
    const cours = 'La photosynthèse est le processus par lequel les plantes vertes produisent de la matière organique à partir de la lumière. '.repeat(1) +
      'La chlorophylle est le pigment vert qui absorbe l\'énergie lumineuse dans les chloroplastes des cellules végétales. ' +
      'Les chloroplastes contiennent la chlorophylle et se trouvent principalement dans les feuilles des plantes vertes. ' +
      'Le glucose produit par la photosynthèse est utilisé par la plante pour sa croissance et il est stocké sous forme d\'amidon. ' +
      'L\'oxygène libéré pendant la photosynthèse est indispensable à la respiration des êtres vivants sur la planète entière. ' +
      'La lumière fournit l\'énergie nécessaire à la transformation du dioxyde de carbone et de l\'eau en glucose et en oxygène.';
    const questions = generateLocal(cours, 5);
    expect(questions.length).toBeGreaterThanOrEqual(3);
    questions.forEach((q) => expect(['single', 'multiple', 'boolean', 'short']).toContain(q.type));
  });
});
