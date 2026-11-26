# Mise à jour : recommandations de la professeure

1. Mot de passe sécurisé : 8 caractères, une majuscule, une minuscule, un caractère spécial,
   et ni le nom ni le prénom de l'utilisateur (vérifié par le formulaire en direct ET par le serveur).
2. Un enseignant a UNE seule matière, mais plusieurs niveaux possibles.
3. Système de recommandation pour les élèves (onglet « Pour vous » de la page Cours).

Aucun nouveau package à installer.

## Installation
1. Arrêter les deux serveurs (Ctrl + C).
2. Extraire ce zip dans `plateforme-quiz-sprint1` et accepter le remplacement des fichiers.
3. pgAdmin, base quiz_platform > Query Tool, exécuter avec ▶ :
   - `backend/db/08_une_matiere.sql`  (obligatoire)
   - `backend/db/09_demo_recommandations.sql`  (facultatif : élèves et cours de démonstration)
4. Relancer `npm run dev` dans `backend`, puis dans `frontend`.

## À savoir
- Les règles de mot de passe s'appliquent à l'inscription. Les comptes existants ne sont pas modifiés.
- Un enseignant qui avait plusieurs matières garde celle où il a le plus de cours ; ses autres cours sont dépubliés (rien n'est supprimé).
- Comptes de démonstration : prof.demo@copie.tn (Mathématiques), prof.physique@copie.tn, prof.svt@copie.tn, prof.info@copie.tn
  (mot de passe Prof2026!) ; eleve.demo@copie.tn, amine.demo@copie.tn... (mot de passe Eleve2026!).
- Pour voir des recommandations : connectez-vous avec eleve.demo@copie.tn > Cours > Pour vous.
