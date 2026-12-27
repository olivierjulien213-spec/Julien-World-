# Julien World

## Essayer sur un ordinateur (Node.js 20.12 ou plus)
1. Copier `reglages.txt` vers `.env` et le remplir.
2. Lancer `node --env-file=.env server.js`.
3. Site : http://localhost:3000 ; activation : http://localhost:3000/admin

## Mettre en ligne
- Choisir un hébergeur Node.js avec HTTPS et un **disque persistant** (sinon les passes sont perdus). Mettre `DATA_FILE` sur ce disque.
- Saisir les variables de `.env` chez l'hébergeur. Ne jamais publier les clés.

## Avant de vendre
- Vérifier que le numéro est bien le vôtre.
- Vérifier que le fournisseur d'IA accepte votre pays et lire ses règles sur les services destinés aux mineurs.
- Ajouter des conditions de vente, une politique de confidentialité et un contact.
- Faire relire la sécurité par un développeur. Ajouter une limite de demandes par adresse.
- Sauvegarder `data.json`.
