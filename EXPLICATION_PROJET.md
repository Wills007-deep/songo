# Guide Complet de Développement : Jeu Traditionnel Songho (Local & Distant)

Ce document fournit une explication exhaustive, théorique et technique du projet **Songho**. Il détaille les règles du jeu, la modélisation mathématique du plateau, l'implémentation de la version locale (100% navigateur) et de la version distante (multi-ordinateurs avec backend PHP), les algorithmes clés, ainsi qu'un guide de reconstruction pas à pas pour recréer le projet de zéro.

---

## Sommaire
1. [Règles du Jeu et Logique Générale](#1-règles-du-jeu-et-logique-générale)
2. [Modélisation Mathématique du Plateau](#2-modélisation-mathématique-du-plateau)
3. [Exemples Concrets de Partie](#3-exemples-concrets-de-partie)
4. [La Version Locale (Front-end pur)](#4-la-version-locale-front-end-pur)
5. [La Version Distante (Architecture Client-Serveur)](#5-la-version-distante-architecture-client-serveur)
6. [Algorithmes Détaillés en Pseudo-code](#6-algorithmes-détaillés-en-pseudo-code)
7. [Guide de Reconstruction Étape par Étape](#7-guide-de-reconstruction-étape-par-étape)
8. [Déploiement et Tests](#8-déploiement-et-tests)

---

## 1. Règles du Jeu et Logique Générale

Le **Songho** est un jeu de société combinatoire abstrait pour deux joueurs (Nord et Sud) appartenant à la famille des jeux de mancala (comme l'Awalé). Le but est de capturer un maximum de graines.

### 1.1 Le Plateau
Le plateau est composé de deux rangées de **7 cases** (ou puits) se faisant face :
- La rangée du **bas** appartient au joueur **Sud**.
- La rangée du **haut** appartient au joueur **Nord**.
Chaque case contient initialement **5 graines**, soit **70 graines** en tout.

### 1.2 La Semaille (Le Semis)
À son tour, un joueur choisit une case de sa rangée contenant des graines. Il les prend toutes et les distribue (sème) une à une dans les cases suivantes, dans le **sens inverse des aiguilles d'une montre (anti-horaire)**.

### 1.3 La Règle du Grenier (Semis > 13 graines)
Si le puits choisi contient **plus de 13 graines** (suffisamment pour faire un tour complet et revenir à sa case de départ) :
- La case de départ est sautée (elle reste vide à la fin du coup).
- Les 13 premières graines sont réparties normalement sur toutes les autres cases du plateau (1 par case).
- Le reste des graines (les graines surnuméraires) est distribué **exclusivement dans le camp adverse**, en boucle, à partir de la première case d'entrée adverse.

### 1.4 La Règle des Prises (Captures)
Un joueur effectue une prise lorsque la **dernière graine** de sa semaille tombe dans le camp de l'adversaire et que cette case contient désormais **2, 3 ou 4 graines**.
- **Case protégée (Entrée de camp)** : La toute première case du camp adverse par rapport au sens de circulation (la case la plus à gauche pour Nord, la plus à droite pour Sud) est dite **protégée**. Une capture ne peut jamais commencer sur cette case.
- **Capture en chaîne (Prise rétrograde)** : Si la dernière case est capturée, on vérifie la case précédente (dans le sens inverse du semis). Si elle appartient toujours au camp adverse, contient 2, 3 ou 4 graines et n'est pas l'entrée protégée, elle est également capturée. Le processus se répète jusqu'à ce qu'une condition ne soit plus respectée.

### 1.5 La Règle de Famine (Protection de l'adversaire)
Il est strictement **interdit d'affamer l'adversaire**. Si un coup conduit à la capture de la *totalité* des graines du camp adverse, la capture est annulée et aucune graine n'est prise (le plateau reste tel qu'il était juste après la semaille).

### 1.6 La Règle de Solidarité (Nourrir l'adversaire)
Si le camp adverse est complètement vide au début du tour d'un joueur, ce dernier est **obligé** de jouer un coup qui apporte au moins une graine chez l'adversaire.
- **Priorité 1** : Si possible, jouer un coup qui dépose **7 graines ou plus** chez l'adversaire.
- **Priorité 2** : Si aucun coup ne peut déposer $\ge 7$ graines, jouer le coup qui apporte le **maximum** de graines possible ($> 0$).
- Si aucun coup ne peut apporter de graine à l'adversaire, la partie se termine (le joueur actif récupère alors toutes les graines de son camp).

---

## 2. Modélisation Mathématique du Plateau

Le plateau est modélisé par un tableau (Array) de **14 entiers** indexés de `0` à `13` :

```
       [JOUEUR NORD] (Sens de circulation adverse ←)
   13    12    11    10     9     8     7   ◄── (Entrée protégée de Nord)
┌─────┬─────┬─────┬─────┬─────┬─────┬─────┐
│  5  │  5  │  5  │  5  │  5  │  5  │  5  │
├─────┼─────┼─────┼─────┼─────┼─────┼─────┤
│  5  │  5  │  5  │  5  │  5  │  5  │  5  │
└─────┴─────┴─────┴─────┴─────┴─────┴─────┘
    0     1     2     3     4     5     6   ◄── (Entrée protégée de Sud)
       [JOUEUR SUD] (Sens de circulation propre ─►)
```

- **Camp Sud** : Index `0` à `6`. (La case `0` est la case d'entrée protégée pour le joueur Nord).
- **Camp Nord** : Index `7` à `13`. (La case `7` est la case d'entrée protégée pour le joueur Sud).
- **Sens horaire dans l'indexation** : Pour avancer d'une case dans le sens anti-horaire, on incrémente l'index modulo 14 : `index = (index + 1) % 14`.

---

## 3. Exemples Concrets de Partie

### Exemple 1 : Semaille Normale (Sans Prise)
1. C'est au tour de **Sud**. Il choisit la case `S2` (index `1`) qui contient **5 graines**.
2. Il vide la case `1` (`plateau[1] = 0`).
3. Il sème 5 graines sur les cases suivantes :
   - 1 graine sur la case `2` (index `2`)
   - 1 graine sur la case `3` (index `3`)
   - 1 graine sur la case `4` (index `4`)
   - 1 graine sur la case `5` (index `5`)
   - 1 graine sur la case `6` (index `6`) (dernière graine)
4. La dernière graine est tombée sur la case `6`, qui est dans son propre camp (Sud). Aucune capture n'est possible. Le tour se termine.

### Exemple 2 : Application de la Règle du Grenier
1. **Sud** choisit la case `S7` (index `6`) qui contient **15 graines**.
2. Puisque $15 > 13$, la règle du Grenier s'applique :
   - On vide la case de départ `6` (`plateau[6] = 0`).
   - On fait un tour complet du plateau sur 13 cases (en sautant la case de départ `6`). Toutes les cases de `7` à `13` (Nord) et de `0` à `5` (Sud) reçoivent **1 graine**.
   - Il reste $15 - 13 = 2$ graines à distribuer.
   - Ces 2 graines sont distribuées **uniquement dans le camp adverse (Nord)** en commençant par la première case d'entrée adverse `N1` (index `7`) :
     - 1 graine supplémentaire sur `7` (index `7`)
     - 1 graine supplémentaire sur `8` (index `8`)
3. La dernière graine tombe sur la case `8` (index `8`). Le moteur de jeu procède ensuite aux calculs de capture.

### Exemple 3 : Capture simple et Capture en chaîne
1. Soit l'état du plateau suivant :
   - Nord : `N1: 3`, `N2: 1`, `N3: 2`, `N4: 1`, `N5: 5`, `N6: 5`, `N7: 5` (Index `7` à `13`)
   - Sud : `S1: 5`, `S2: 5`, `S3: 5`, `S4: 5`, `S5: 5`, `S6: 5`, `S7: 2` (Index `0` à `6`)
2. **Sud** choisit de jouer la case `S7` (index `6`) qui contient **2 graines**.
3. Il distribue :
   - 1 graine sur `N1` (index `7`) $\rightarrow$ nouveau contenu = `4` graines.
   - 1 graine sur `N2` (index `8`) $\rightarrow$ nouveau contenu = `2` graines. (Dernière graine déposée).
4. La case finale `N2` (index `8`) appartient à Nord (adverse), contient **2 graines** (valeur comprise entre 2 et 4) et n'est pas la case protégée d'entrée adverse (`N1` à l'index `7`).
   - **Capture de N2** : Sud prend les 2 graines de la case `8`. Elle est vidée (`plateau[8] = 0`).
5. L'algorithme remonte en arrière vers la case précédente : `N1` (index `7`). Elle contient **4 graines** (valeur comprise entre 2 et 4).
   - Cependant, la case `7` est la case d'entrée protégée `N1` du camp Nord.
   - **Fin de la chaîne** : La capture de cette case est interdite. L'algorithme s'arrête.
6. Score final du coup : Sud gagne 2 points.

### Exemple 4 : Choix Forcé par Solidarité
1. Le camp de **Nord** (index `7` à `13`) est entièrement vide (`0` graines partout).
2. C'est au tour de **Sud**. Il doit obligatoirement amener des graines dans le camp Nord. Il analyse ses cases :
   - S'il joue la case `S6` (index `5`, contenant 1 graine) : la graine atterrit sur `S7` (index `6`). **0 graine** envoyée chez Nord. Ce coup est **illégal** car il n'alimente pas l'adversaire.
   - S'il joue la case `S7` (index `6`, contenant 2 graines) : sème sur `N1` (index `7`) et `N2` (index `8`). Donne **2 graines** à Nord. (Légal, Priorité 2).
   - S'il joue la case `S2` (index `1`, contenant 8 graines) : sème sur `S3` à `S7` et `N1` à `N3`. Donne **3 graines** à Nord. (Légal, Priorité 2).
3. Aucun coup ne peut envoyer $\ge 7$ graines (Priorité 1 non applicable).
4. Le moteur calcule le maximum de graines pouvant être envoyées. Le maximum est 3 (obtenu en jouant depuis la case `1`).
5. Le joueur Sud est **obligé** de jouer depuis la case `S2` (index `1`). Tout autre choix provoquera un message d'erreur.

---

## 4. La Version Locale (Front-end pur)

La version locale fonctionne intégralement dans le navigateur de l'utilisateur.

### 4.1 Architecture du Code
- `local/index.html` : Définit la structure (le plateau, le panneau d'affichage des scores, les boutons Annuler/Rétablir et le journal des événements).
- `local/style.css` : Gère le rendu visuel (skeuomorphisme bois, positionnement circulaire des graines dans les puits, gestion des thèmes jour/nuit et transitions d'animations).
- `local/game.js` : Contient l'état global du jeu, les algorithmes de vérification et de déplacement, et le contrôleur de l'interface utilisateur.

### 4.2 Caractéristiques Clés
1. **Gestion de l'historique (Undo / Redo)** :
   A chaque coup joué, une copie profonde de l'état du jeu (`gameState`) est sauvegardée dans une liste `historyList`.
   - `undo()` décrémente un pointeur d'index et restaure l'état précédent.
   - `redo()` incrémente le pointeur d'index pour restaurer un état annulé.
2. **Génération sonore interactive (Web Audio API)** :
   Pour éviter de télécharger de lourds fichiers audio, le son est généré par synthèse de fréquences en temps réel :
   - Son de graine : Une onde sinusoïdale à fréquence décroissante rapide (220 Hz $\rightarrow$ 100 Hz) avec un filtre passe-bande simule le claquement sec d'une graine en bois.
   - Son de capture : Une succession de trois notes triangulaires montantes (330 Hz, 440 Hz, 660 Hz) simule une récompense mélodique.
3. **Animation asynchrone** :
   La fonction de semaille utilise des fonctions asynchrones (`async/await`) et des promesses de temporisation (`setTimeout`) pour déplacer visuellement les graines une par une.

---

## 5. La Version Distante (Architecture Client-Serveur)

La version distante permet à deux joueurs connectés au même réseau local (Wi-Fi) de s'affronter en temps réel.

```
       [Navigateur Client 1 (Sud)]                 [Navigateur Client 2 (Nord)]
         │                                            │
         │ Requêtes AJAX (fetch)                      │ Requêtes AJAX (fetch)
         ▼                                            ▼
┌────────────────────────────────────────────────────────────────────────────────┐
│                           SERVEUR WEB LOCAL (Apache/PHP)                       │
│                                                                                │
│  - api.php (Moteur de jeu + Gestionnaire de requêtes HTTP)                     │
│  - Fichiers JSON de stockage :                                                 │
│       * games/active_players.json  -> Annuaire des joueurs connectés           │
│       * games/{code_salon}.json    -> État complet d'une partie                │
└────────────────────────────────────────────────────────────────────────────────┘
```

### 5.1 La synchronisation par "Polling" (Interrogation cyclique)
Puisque le protocole HTTP standard fonctionne uniquement par requêtes initiées par le client, la synchronisation temps réel est simulée par un mécanisme de **polling** :
- **Heartbeat (Toutes les 3 secondes)** : Chaque navigateur envoie une requête `api.php?action=heartbeat` pour indiquer sa présence en ligne. Le serveur maintient un fichier `active_players.json` contenant la liste des joueurs connectés récemment ($< 8$ secondes).
- **Lobby Polling (Toutes les 1,5 seconde)** : Pendant que le créateur de la partie attend un adversaire dans le salon, son navigateur demande continuellement l'état du salon au serveur. Dès que le champ `players.sud` n'est plus vide (un adversaire a rejoint), l'arène de jeu s'affiche automatiquement.
- **Game Polling (Toutes les 500 millisecondes)** : Pendant la partie, le navigateur demande l'état du jeu au serveur. Si l'état récupéré présente une modification (le joueur adverse a joué), le client applique l'animation du coup joué et rafraîchit l'affichage.

### 5.2 Les Rôles
Lorsqu'un joueur rejoint un salon :
- Le premier joueur est enregistré comme **Sud** (`sud`).
- Le deuxième joueur est enregistré comme **Nord** (`nord`).
- Tout joueur supplémentaire rejoignant le même salon est enregistré comme **Spectateur** (`spectator`). Il peut voir le plateau évoluer en temps réel mais ne peut cliquer sur aucune case.

---

## 6. Algorithmes Détaillés en Pseudo-code

### 6.1 Algorithme principal d'exécution du coup (Moteur de jeu)
Cet algorithme prend l'état courant, l'index de la case jouée et applique l'ensemble des règles.

```text
Algorithme ExecuterCoup(EtatJeu, IndexCaseJouee):
    // 1. Récupération des graines
    NbGraines = EtatJeu.plateau[IndexCaseJouee]
    EtatJeu.plateau[IndexCaseJouee] = 0
    CaseCourante = IndexCaseJouee
    Joueur = EtatJeu.JoueurActif
    
    // Détermination des limites de l'adversaire
    CampAdverseDebut, CampAdverseFin = (Joueur == 'sud') ? (7, 13) : (0, 6)
    PremiereCaseEntreeAdverse = (Joueur == 'sud') ? 7 : 0
    
    IndexDerniereCase = -1
    
    // 2. Semaille
    Si NbGraines <= 13 alors:
        // Distribution standard
        Pour i de 1 à NbGraines:
            CaseCourante = (CaseCourante + 1) % 14
            EtatJeu.plateau[CaseCourante]++
        IndexDerniereCase = CaseCourante
    Sinon:
        // Règle du Grenier
        Pour i de 1 à 13:
            CaseCourante = (CaseCourante + 1) % 14
            EtatJeu.plateau[CaseCourante]++
            
        GrainesRestantes = NbGraines - 13
        PuitsAdverses = (Joueur == 'sud') ? [7, 8, 9, 10, 11, 12, 13] : [0, 1, 2, 3, 4, 5, 6]
        
        Pour i de 0 à GrainesRestantes - 1:
            PuitsCible = PuitsAdverses[i % 7]
            Si i == GrainesRestantes - 1 alors:
                // Dernière graine du grenier
                Si PuitsCible == PremiereCaseEntreeAdverse alors:
                    // Prise seule sur la case d'entrée protégée
                    EtatJeu.scores[Joueur]++
                Sinon:
                    EtatJeu.plateau[PuitsCible]++
                    IndexDerniereCase = PuitsCible
            Sinon:
                EtatJeu.plateau[PuitsCible]++
    
    // 3. Application des captures
    Si IndexDerniereCase != -1 et IndexDerniereCase >= CampAdverseDebut et IndexDerniereCase <= CampAdverseFin alors:
        Si IndexDerniereCase != PremiereCaseEntreeAdverse alors:
            Si EtatJeu.plateau[IndexDerniereCase] >= 2 et EtatJeu.plateau[IndexDerniereCase] <= 4 alors:
                
                // Rassembler les cases capturables en remontant en arrière
                CasesAImaginer = []
                Courant = IndexDerniereCase
                Tant que Courant >= CampAdverseDebut et EtatJeu.plateau[Courant] >= 2 et EtatJeu.plateau[Courant] <= 4:
                    Si Courant == PremiereCaseEntreeAdverse alors:
                        Rompre la boucle // Entrée protégée
                    Ajouter Courant dans CasesAImaginer
                    Courant = Courant - 1
                
                // Calculer la somme potentielle à capturer
                SommeAVisualiser = 0
                Pour chaque case C dans CasesAImaginer:
                    SommeAVisualiser += EtatJeu.plateau[C]
                    
                // Compter les graines totales du camp adverse
                TotalCampAdverse = 0
                Pour j de CampAdverseDebut à CampAdverseFin:
                    TotalCampAdverse += EtatJeu.plateau[j]
                    
                // Règle anti-famine
                Si SommeAVisualiser < TotalCampAdverse alors:
                    // Prise valide, vider les cases et ajouter au score
                    EtatJeu.scores[Joueur] += SommeAVisualiser
                    Pour chaque case C dans CasesAImaginer:
                        EtatJeu.plateau[C] = 0
                        
    // 4. Changement de joueur actif et vérification de la solidarité
    ProchainJoueur = (Joueur == 'sud') ? 'nord' : 'sud'
    EtatJeu.JoueurActif = ProchainJoueur
    
    // Vérifier si le prochain joueur a des coups légaux
    Si getLegalMoves(EtatJeu.plateau, ProchainJoueur) est vide alors:
        TerminerPartieParRamassage(EtatJeu)
```

---

## 7. Guide de Reconstruction Étape par Étape

Pour reconstruire ce projet de zéro, suivez ces 6 étapes méthodiques.

### Étape 1 : Création de la structure de répertoires
Créez la structure suivante dans votre espace de travail :
```text
songho/
│
├── local/
│   ├── index.html
│   ├── style.css
│   └── game.js
│
└── distant/
    ├── index.html
    ├── style.css
    ├── game.js
    ├── api.php
    └── games/          <-- Dossier à créer avec permissions d'écriture
```

### Étape 2 : Implémenter le moteur de jeu logique (Javascript)
Dans `local/game.js`, commencez par définir l'état global et les fonctions pures :
1. Définissez la structure `gameState` (plateau de 14 cases, scores, joueur actif).
2. Codez la fonction `getLegalMoves(player)` contenant la règle de solidarité (priorités 1 et 2).
3. Codez la fonction `simulateMove(index)` qui retourne un clone virtuel du plateau après un coup.
4. Codez la fonction `applyCaptures(...)` avec la validation de la case d'entrée protégée et la protection contre la famine.

### Étape 3 : Concevoir l'interface utilisateur skeuomorphe (HTML/CSS)
1. Dans `index.html`, créez une division conteneur pour le plateau (board).
2. Utilisez CSS Grid ou Flexbox pour concevoir deux rangées superposées (Nord en haut, Sud en bas).
3. Utilisez des styles CSS de relief, d'ombres portées (`box-shadow`) et de textures pour donner un aspect de bois creusé.
4. Écrivez une fonction Javascript `renderSeeds(pitElement, count)` qui génère des petits éléments `div` ronds (les graines) positionnés de manière aléatoire/circulaire à l'intérieur de chaque puits à l'aide de trigonométrie simple :
   $$x = \cos(\theta) \times d, \quad y = \sin(\theta) \times d$$

### Étape 4 : Ajouter les fonctionnalités locales avancées
1. **Historique** : Créez une liste globale `historyList` et sauvegardez-y une copie sérialisée JSON de l'état du jeu après chaque coup. Implémentez les fonctions `undo()` et `redo()`.
2. **Audio** : Utilisez l'API `AudioContext` native du navigateur pour créer des oscillateurs sonores simulant les bruits de bois.

### Étape 5 : Développer le Backend PHP (`api.php`)
1. Écrivez le routeur PHP qui écoute les requêtes HTTP (GET et POST) avec le paramètre `action`.
2. Implémentez les fonctions PHP de chargement et d'écriture de fichiers (`file_get_contents` / `file_put_contents`) pour lire et sauvegarder le fichier JSON de la partie correspondant à l'ID de session.
3. Transcrivez les algorithmes logiques développés à l'Étape 2 de JavaScript vers PHP.

### Étape 6 : Brancher le Client Distant
Dans `distant/game.js` :
1. Remplacez la logique locale de modification d'état par des appels `fetch()` vers `api.php`.
2. Implémentez le système de matchmaking (génération de code de salon à 6 caractères).
3. Mettez en place la boucle `setInterval` de synchronisation (polling) à 500ms pour lire l'état distant et mettre à jour l'écran.

---

## 8. Déploiement et Tests

### 8.1 Déploiement sur XAMPP / LAMPP
1. Déplacez ou copiez votre dossier `songho` dans le dossier public d'Apache (`htdocs`) :
   - Windows : `C:\xampp\htdocs\songho\`
   - Linux : `/opt/lampp/htdocs/songho/`
2. Assurez-vous que le serveur web a le droit d'écrire dans le dossier des parties (indispensable pour le bon fonctionnement de la version distante) :
   ```bash
   sudo chmod -R 777 /opt/lampp/htdocs/songho/distant/games
   ```
3. Démarrez le module Apache dans l'interface de contrôle XAMPP.

### 8.2 Tests Réseau
1. Ouvrez un navigateur sur la machine hébergeant le code et accédez à : `http://localhost/songho/distant/`
2. Cliquez sur "Créer une partie" pour obtenir le code de salon.
3. Sur un deuxième ordinateur ou un smartphone connecté au **même réseau Wi-Fi** :
   - Trouvez l'adresse IP locale de l'ordinateur serveur (ex: `192.168.1.45`).
   - Accédez à : `http://192.168.1.45/songho/distant/`
   - Le salon créé devrait apparaître dans la liste des parties disponibles. Cliquez sur "Rejoindre" pour commencer à jouer.
