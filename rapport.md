# Rapport de Projet – Jeu Traditionnel Songho
**Nom :** Keubou Fotsa Willy  
**Niveau :** Licence 2 Informatique  
**Matière :** Programmation Web / Travaux Pratiques  
**Date :** Juin 2026  

---

## Introduction

Dans le cadre de ce travail pratique, il m'a été demandé de programmer le jeu traditionnel africain **Songho** (également appelé Mancala ou Awalé dans d'autres régions) en deux versions distinctes :

- **Version 1 (Locale)** : deux joueurs sur le même ordinateur, sans serveur.
- **Version 2 (Distante)** : deux joueurs sur deux ordinateurs différents connectés au même réseau Wi-Fi, via une communication client-serveur.

Ce rapport présente, pour chacune des deux versions, le fonctionnement du jeu, son principe de programmation, les algorithmes utilisés et l'organisation du code source.

---

---

# PARTIE 1 – Version Locale

---

## 1. Fonctionnement du Jeu

### 1.1 Description générale

Le Songho est un jeu de stratégie pour deux joueurs. Il se joue sur un tablier de **14 cases** (aussi appelées trous ou puits), organisées en deux rangées de 7 cases :

- La rangée du **haut** appartient au joueur **Nord** (cases 7 à 13 dans le code).
- La rangée du **bas** appartient au joueur **Sud** (cases 0 à 6 dans le code).

Chaque case contient au départ **5 graines**, pour un total de **70 graines** sur le plateau.

### 1.2 Déroulement d'un tour

1. Le joueur actif choisit **une case non vide de son propre camp**.
2. Il ramasse toutes les graines de cette case.
3. Il les distribue **une par une** dans les cases suivantes, en tournant dans le sens **anti-horaire**.

### 1.3 La règle du Grenier

Si la case choisie contient **plus de 13 graines**, la règle du grenier s'applique :
- On effectue un tour complet sur les 13 cases (en sautant la case de départ).
- Le reste des graines est distribué **uniquement dans le camp adverse**, en commençant par la première case adverse dans le sens de circulation.

### 1.4 Les captures (prises)

Une **prise** est effectuée si :
- La **dernière graine** tombe dans le **camp adverse**.
- La case d'arrivée contient désormais **2, 3 ou 4 graines**.
- Ce n'est **pas la première case** d'entrée du camp adverse (case protégée).

La **prise en chaîne** : si la prise est valide, on remonte les cases précédentes dans le sens de retour. Toute case consécutive contenant 2, 3 ou 4 graines est également capturée.

### 1.5 La règle de solidarité (obligation de nourrir)

Si l'adversaire n'a **plus aucune graine** dans son camp, le joueur actif est **obligé** de jouer un coup qui lui apporte au moins 1 graine. Si possible, il doit donner **7 graines ou plus** à l'adversaire. Si aucun coup ne peut le nourrir, la partie s'arrête.

### 1.6 Conditions de fin de partie

La partie se termine si :
- Un joueur atteint ou dépasse **40 graines** capturées → il gagne.
- Il reste **moins de 10 graines** en jeu sur le plateau → égalité ou le joueur qui en a le plus gagne.
- Un joueur est affamé et ne peut pas être nourri → l'adversaire ramasse les graines restantes.

---

## 2. Principe de la Version Locale

La version locale fonctionne **entièrement dans le navigateur web**, sans connexion à un serveur. Tout le code du jeu est en **JavaScript (JS)** et tourne dans la même page HTML.

Les deux joueurs (Nord et Sud) jouent tour à tour sur le même écran. Après chaque clic sur une case, le jeu vérifie si le coup est valide, applique les règles, met à jour l'affichage, et passe le tour à l'autre joueur.

Le programme maintient également un **historique des coups** (fonctions `undo` et `redo`) qui permet d'annuler ou de rejouer un coup.

---

## 3. Algorithmes de la Version Locale

### 3.1 Algorithme principal : exécuter un coup (`applyMove`)

```
FONCTION applyMove(indexCase) :
    numSeeds ← board[indexCase]   // récupère les graines
    board[indexCase] ← 0          // vide la case

    SI numSeeds <= 13 :
        // Distribution normale
        curr ← indexCase
        POUR k de 0 à numSeeds-1 :
            curr ← (curr + 1) % 14   // passe à la case suivante
            board[curr]++             // dépose une graine

    SINON :
        // Règle du Grenier : tour complet
        POUR k de 1 à 13 :
            board[(indexCase + k) % 14]++
        
        // Le reste va uniquement dans le camp adverse
        rest ← numSeeds - 13
        oppPits ← cases du camp adverse (7 à 13 ou 0 à 6)
        POUR k de 0 à rest-1 :
            board[oppPits[k % 7]]++

    // Vérifier captures
    applyCaptures(curr, currentPlayer)
    
    // Passer au joueur suivant
    currentPlayer ← (currentPlayer === 'sud') ? 'nord' : 'sud'
    
    // Vérifier fin de partie
    checkGameOver()
```

### 3.2 Algorithme de capture (`applyCaptures`)

```
FONCTION applyCaptures(lastPit, player) :
    premiereCaseAdverse ← première case d'entrée du camp adverse
    curr ← lastPit
    
    TANT QUE curr est dans le camp adverse 
        ET board[curr] est dans {2, 3, 4} 
        ET curr != premiereCaseAdverse :
        
        scores[player] += board[curr]   // capture les graines
        board[curr] ← 0                 // vide la case
        curr ← case précédente          // remonte en chaîne
```

### 3.3 Algorithme : coups légaux (`getLegalMoves`)

```
FONCTION getLegalMoves(player) :
    mouvements ← []
    
    // Trouver les cases non vides du camp du joueur
    POUR chaque case i du camp du joueur :
        SI board[i] > 0 :
            mouvements.push(i)
    
    // Vérifier si l'adversaire est affamé
    SI camp adverse entièrement vide :
        // Obligation de nourrir
        mouvementsSolides ← []
        POUR chaque mouvement m dans mouvements :
            simul ← simuler le mouvement m
            SI simul donne >= 7 graines à l'adversaire :
                mouvementsSolides.push(m)
        SI mouvementsSolides non vide :
            RETOURNER mouvementsSolides
        SINON :
            RETOURNER mouvement qui donne le maximum
    
    RETOURNER mouvements
```

### 3.4 Algorithme d'animation (`animateSow`)

Pour rendre le jeu plus agréable, j'ai programmé une animation de semaille :

```
FONCTION animateSow(debut, numGraines, joueur) :
    delay ← 0
    curr ← debut

    POUR k de 0 à numGraines-1 :
        curr ← (curr + 1) % 14
        Attendre delay millisecondes
        Ajouter une graine visuellement dans la case curr
        Jouer le son "clic bois"
        delay += 120  // chaque graine avec un léger délai
    
    Après toutes les graines :
        Appliquer l'état final du serveur à l'écran
```

---

## 4. Organisation du Code – Version Locale

| Fichier | Rôle |
|---|---|
| `local/index.html` | Structure HTML de la page : plateau de jeu, panneau de score, modals |
| `local/style.css` | Mise en forme visuelle : texture bois, animations CSS, thème clair/sombre |
| `local/game.js` | Moteur complet du jeu en JavaScript |

### Détail des sections de `local/game.js`

```
game.js
│
├── Variables globales
│   ├── gameState      → état actuel (plateau, scores, tour, fin de partie)
│   ├── historyList    → tableau des états passés (pour Annuler/Rétablir)
│   └── audioCtx       → contexte audio (sons synthétiques)
│
├── Initialisation
│   ├── DOMContentLoaded → initBoardUI(), updateUI(), setupEventListeners()
│   └── initBoardUI()  → génère les 14 cases dans le DOM
│
├── Moteur de jeu
│   ├── getLegalMoves()     → liste des coups valides
│   ├── applyMove()         → exécute un coup complet
│   ├── applyCaptures()     → gère les prises
│   ├── checkGameOver()     → vérifie si la partie est terminée
│   └── simulateMove()      → simule un coup sans modifier l'état réel
│
├── Gestion de l'historique
│   ├── saveStateToHistory()  → sauvegarde l'état courant
│   ├── undo()               → revient en arrière
│   └── redo()               → repart en avant
│
├── Interface utilisateur
│   ├── updateUI()         → met à jour l'affichage complet
│   ├── animateSow()       → animation de semaille des graines
│   └── renderSeeds()      → dessine les graines dans une case
│
└── Audio
    ├── playSeedSound()    → son de chute d'une graine
    └── playCaptureSound() → son de capture
```

---

---

# PARTIE 2 – Version Distante

---

## 5. Fonctionnement du Jeu à Distance

Le fonctionnement des règles du jeu reste **identique** à la version locale. La différence est que les **deux joueurs se trouvent sur deux ordinateurs différents** connectés au même réseau Wi-Fi.

Le jeu se déroule ainsi :

1. Le **Joueur 1** ouvre la page et clique sur « **Créer une partie** ». Un code de salon unique (exemple : `PPHSHY`) est généré automatiquement.
2. Le **Joueur 2** voit le Joueur 1 dans la liste « Joueurs en ligne » et clique sur « **Rejoindre** », ou entre le code manuellement.
3. Dès que les deux joueurs sont connectés, l'interface du jeu s'affiche **automatiquement** des deux côtés.
4. À chaque coup joué, le serveur PHP met à jour l'état de la partie et les deux navigateurs se synchronisent automatiquement.

### Rôles dans la partie distante

- **Nord (Moi)** : affiché sur l'écran du créateur de la partie.
- **Sud (Moi)** : affiché sur l'écran du joueur qui a rejoint.
- **Spectateur** : si un troisième joueur rejoint, il peut observer sans jouer.

---

## 6. Principe de la Version Distante

La version distante repose sur une architecture **Client-Serveur** :

```
Joueur 1 (Navigateur)       Joueur 2 (Navigateur)
         │                           │
         │  Requête AJAX (fetch)      │
         ▼                           ▼
    ┌────────────────────────────────────┐
    │       Serveur PHP (XAMPP)          │
    │  api.php → Moteur du jeu en PHP    │
    │  Stockage de l'état : JSON         │
    └────────────────────────────────────┘
```

- Le **client (navigateur)** envoie des requêtes HTTP au serveur.
- Le **serveur (PHP)** exécute les règles du jeu et sauvegarde l'état dans un fichier `.json`.
- Chaque client lit l'état du serveur toutes les **500ms** (technique de *polling*) pour rester synchronisé.

La persistance des données est assurée par des **fichiers JSON** stockés dans le dossier `games/` sur le serveur. Un fichier par partie, nommé par le code du salon (ex : `games/PPHSHY.json`).

---

## 7. Algorithmes de la Version Distante

### 7.1 Algorithme de heartbeat (présence réseau)

Pour afficher la liste des joueurs connectés sur le même Wi-Fi, chaque client envoie un signal de présence toutes les 3 secondes :

```
TOUTES LES 3 SECONDES :
    Envoyer requête GET vers :
        api.php?action=heartbeat&player_id=...&username=...&game_id=...
    
    Le serveur :
        Lire le fichier active_players.json
        Supprimer les joueurs vus il y a plus de 8 secondes
        Ajouter/mettre à jour le joueur actuel
        Retourner la liste des joueurs actifs

    Le client :
        Afficher la liste dans le panneau "Joueurs en ligne"
        Mettre à jour le compteur dans la barre de navigation
```

### 7.2 Algorithme de création et de rejointe d'une partie

```
─── CRÉER UNE PARTIE ───
code ← générer 6 caractères aléatoires (ex: "PPHSHY")
gameId ← code
Envoyer requête : register_player avec role='nord'
Afficher l'écran d'attente avec le code
Démarrer le polling du salon (toutes les 1,5 secondes)

─── REJOINDRE UNE PARTIE ───
(depuis la liste Wi-Fi ou via code manuel)
gameId ← code saisi ou code du joueur en ligne
Envoyer heartbeat
Envoyer requête : register_player avec role='sud'
SI succès :
    Entrer dans l'arène de jeu comme Joueur Sud
SINON (si partie complète) :
    Entrer comme Spectateur
```

### 7.3 Algorithme de polling du salon (détection de l'adversaire)

```
TOUTES LES 1,5 SECONDES (pendant l'attente) :
    Lire l'état de la partie : api.php?action=get_state&game_id=...
    SI state.players.nord != null ET state.players.sud != null :
        Arrêter le polling du salon
        Afficher "Adversaire trouvé – démarrage..."
        Après 600ms → Entrer dans l'arène de jeu
```

### 7.4 Algorithme de synchronisation en jeu (polling de la partie)

```
TOUTES LES 500ms (pendant la partie) :
    Lire l'état : api.php?action=get_state&game_id=...
    
    SI état différent du dernier état reçu :
        SI c'est un coup adverse (pas mon tour précédemment) :
            Rejouer l'animation du coup adverse
        Appliquer le nouvel état à l'interface
        Mettre à jour les scores et l'indicateur de tour
        
    SI state.gameOver == true :
        Afficher le modal de fin de partie
        Adapter le message selon mon rôle :
            SI j'ai gagné → "Vous avez gagné !"
            SINON        → "Joueur [Nom] gagne !"
```

### 7.5 Algorithme d'envoi d'un coup (AJAX POST)

```
Quand le joueur clique sur une case :
    SI ce n'est pas mon tour OU la case n'est pas jouable :
        Ignorer le clic
    
    SINON :
        Envoyer requête POST vers api.php?action=play_move&game_id=...
            Corps du message : { player: monRole, pit: indexCase, player_id: ... }
        
        Attendre la réponse du serveur
        SI succès :
            Récupérer le nouvel état du serveur
            Appliquer l'animation et l'état final à l'interface
```

---

## 8. Organisation du Code – Version Distante

| Fichier | Rôle |
|---|---|
| `distant/index.html` | Interface HTML : lobby, écrans de création/rejointe, plateau, modals |
| `distant/style.css` | Même charte visuelle que la version locale, adaptée au multijoueur |
| `distant/game.js` | Contrôleur client : lobby, polling, envoi de coups, synchronisation |
| `distant/api.php` | Serveur : moteur de jeu PHP, gestion des salons, persistance JSON |

### Détail des sections de `distant/game.js`

```
game.js (distant)
│
├── Variables globales
│   ├── gameId         → code du salon de la partie en cours
│   ├── myRole         → 'nord', 'sud', ou 'spectator'
│   ├── playerId       → identifiant unique du navigateur (sessionStorage)
│   ├── myUsername     → pseudo du joueur (localStorage)
│   ├── pollInterval   → référence du setInterval actif
│   └── lastServerState→ dernier état reçu du serveur
│
├── Initialisation (DOMContentLoaded)
│   ├── Génération ou récupération de playerId et myUsername
│   ├── initBoardUI()         → construit les cases dans le DOM
│   ├── setupLobbyEvents()    → boutons Créer/Rejoindre
│   ├── setupGameEvents()     → bouton Quitter
│   └── Démarrage heartbeat   → toutes les 3s
│
├── Matchmaking (Lobby)
│   ├── sendHeartbeat()        → signal de présence réseau
│   ├── renderOnlinePlayers()  → affichage de la liste Wi-Fi
│   ├── registerRole()         → s'enregistre comme Nord ou Sud
│   ├── pollLobby()            → attente de l'adversaire
│   └── enterGameArena()       → transition vers l'écran de jeu
│
├── Jeu en cours
│   ├── pollGameRoom()         → polling toutes les 500ms
│   ├── syncWithServerState()  → applique l'état reçu
│   ├── syncUI()               → met à jour l'interface
│   ├── onPitClick()           → gestion du clic sur une case
│   └── animateSow()           → animation de semaille
│
├── Fin de partie
│   ├── Détection dans syncWithServerState()
│   └── Affichage personnalisé selon myRole (victoire / défaite)
│
└── Audio (identique à la version locale)
```

### Détail des sections de `distant/api.php`

```
api.php
│
├── Configuration
│   ├── Headers CORS → autorise les requêtes cross-origin
│   └── Répertoire de stockage : /games/
│
├── Fonctions utilitaires
│   ├── loadGameState()  → lit le fichier JSON de la partie
│   └── saveGameState()  → écrit le fichier JSON de la partie
│
├── Moteur de jeu PHP
│   ├── getLegalMoves()   → coups légaux (avec solidarité)
│   ├── simulateMove()    → simulation sans modification
│   ├── applyMove()       → exécution complète d'un coup
│   ├── applyCaptures()   → prises et prises en chaîne
│   └── checkGameOver()   → détection de fin de partie
│
└── Routeur d'actions
    ├── get_state        → lire l'état d'une partie
    ├── heartbeat        → enregistrer la présence d'un joueur
    ├── register_player  → rejoindre une partie en tant que Nord ou Sud
    ├── leave_role       → quitter son rôle
    ├── play_move        → jouer un coup
    └── restart          → réinitialiser la partie
```

---

## 9. Guide de Déploiement (XAMPP)

Pour tester la version distante sur un réseau local :

1. Copier le dossier `songho` dans le répertoire `htdocs` de XAMPP :
   - **Linux** : `/opt/lampp/htdocs/songho/`
   - **Windows** : `C:\xampp\htdocs\songho\`
2. Créer le sous-dossier `games/` et lui donner les droits d'écriture :
   ```bash
   sudo mkdir -p /opt/lampp/htdocs/songho/games
   sudo chmod 777 /opt/lampp/htdocs/songho/games
   ```
3. Démarrer le service **Apache** depuis XAMPP.
4. Sur la **machine serveur** (créateur de la partie) :  
   → `http://localhost/songho/`
5. Sur la **machine cliente** (qui rejoint) :  
   → `http://[adresse_IP_du_serveur]/songho/`  
   *(ex : `http://192.168.1.5/songho/`)*

---

## Conclusion

Ce projet m'a permis de mettre en pratique plusieurs compétences importantes :

- La **modélisation d'un jeu de stratégie** avec ses règles complexes (captures, solidarité, grenier).
- La programmation **orientée état** avec un objet `gameState` central.
- La **communication client-serveur** avec PHP et AJAX (requêtes `fetch`).
- La **synchronisation en temps réel** par polling entre plusieurs navigateurs.
- La **persistance de données** côté serveur avec des fichiers JSON.
- La **conception d'une interface web** attrayante avec HTML et CSS.

Les deux versions sont fonctionnelles et respectent l'intégralité des règles du jeu Songho telles que définies dans le document fourni.
