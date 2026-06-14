# Songho - Version Distante (Réseau Multijoueur)

Ce dépôt contient la **Version Distante (Réseau)** du jeu de société traditionnel africain **Songho**. Cette version repose sur une architecture client-serveur permettant à deux joueurs de s'affronter en temps réel depuis deux ordinateurs différents connectés au même réseau Wi-Fi local (ou hébergés sur un serveur).

---

## 1. Règles du Jeu Songho

Le plateau de jeu est composé de **14 puits** répartis en deux rangées de 7 cases :
- La rangée du **bas** appartient au joueur **Sud** (cases indexées de `0` à `6` dans le code, notées de `S1` à `S7`).
- La rangée du **haut** appartient au joueur **Nord** (cases indexées de `7` à `13` dans le code, notées de `N1` à `N7`).

Chaque case commence avec **5 graines**, pour un total de **70 graines** en jeu.

### 1.2 Déroulement d'un tour
À son tour, le joueur actif choisit une case non vide de son camp. Il en prend toutes les graines et les distribue une par une dans les cases suivantes en tournant dans le **sens anti-horaire** (S1 → S2 ... → S7 → N1 → N2 ... → N7 → S1).

### 1.3 Règle du Grenier (Semis de plus de 13 graines)
Si la case de départ contient **14 graines ou plus** (soit plus que le nombre de cases restantes sur le plateau) :
1. On effectue un **tour complet** du plateau (13 cases) en sautant la case de départ (qui reste vide). Chaque case reçoit 1 graine.
2. Le reste des graines est distribué **uniquement dans le camp adverse**, en commençant par la première case d'entrée adverse.

### 1.4 Règles de Capture (Prises)
Une capture est réalisée si la **dernière graine** d'une semaille tombe dans le **camp adverse** et remplit les conditions suivantes :
- La case d'arrivée contient désormais **2, 3 ou 4 graines**.
- Cette case d'arrivée n'est **pas la première case d'entrée** du camp adverse (qui est une case protégée : `S1` pour le camp Sud, `N1` pour le camp Nord).

**Prises en chaîne** : Si la case d'arrivée est capturée, on regarde la case précédente (dans le sens inverse des aiguilles d'une montre). Si elle remplit également les conditions (camp adverse, entre 2 et 4 graines, non protégée), elle est capturée. On répète l'opération jusqu'à rencontrer une case ne remplissant pas les critères.

### 1.5 Règle de Solidarité (Nourrir l'adversaire)
Si le camp adverse est **totalement vide** (affamé), le joueur actif est **obligé** de jouer un coup qui apporte au moins une graine dans le camp adverse.
- **Priorité 1** : Si possible, le joueur doit choisir un coup qui donne **7 graines ou plus** à l'adversaire.
- **Priorité 2** : Si aucun coup ne donne $\ge 7$ graines, le joueur doit choisir un coup qui donne le **maximum de graines** possible ($> 0$).
- Si aucun coup ne peut nourrir l'adversaire, la partie s'arrête immédiatement et le joueur actif ramasse le reste des graines de son propre camp.

### 1.6 Fin de partie
La partie se termine lorsque :
1. Un joueur capture **40 graines ou plus** (victoire immédiate).
2. Il reste **moins de 10 graines** sur le plateau. Les graines restantes sont ramassées par leurs camps respectifs, et le joueur ayant le score le plus élevé gagne.
3. Un joueur est affamé et ne peut plus être nourri.

---

## 2. Exemples Concrets de Jeu

### Exemple 1 : Semaille simple et sans prise
*   Le joueur **Sud** choisit la case **S1** (index `0`) qui contient **5 graines**.
*   Le trou `S1` est vidé.
*   Les 5 graines sont semées une par une :
    *   1 graine dans `S2` (index `1`)
    *   1 graine dans `S3` (index `2`)
    *   1 graine dans `S4` (index `3`)
    *   1 graine dans `S5` (index `4`)
    *   1 graine dans `S6` (index `5`)
*   La dernière graine tombe dans `S6` (camp Sud). Aucun calcul de capture n'est fait car la dernière graine n'a pas atterri dans le camp adverse. Le tour passe à Nord.

### Exemple 2 : Règle du Grenier
*   Le joueur **Sud** choisit la case **S7** (index `6`) qui contient **15 graines**.
*   Puisqu'il y a plus de 13 graines, c'est un **Grenier** :
    *   La case de départ `S7` est vidée.
    *   On effectue un tour complet (13 cases) : toutes les cases de `N1` à `N7` et de `S1` à `S6` reçoivent **1 graine**. (13 graines semées).
    *   Il reste $15 - 13 = 2$ graines à semer.
    *   Ces 2 graines restantes sont distribuées **uniquement dans le camp Nord** en commençant par l'entrée `N1` (index `7`) :
        *   1 graine dans `N1` (index `7`)
        *   1 graine dans `N2` (index `8`)
    *   Le tour se termine.

### Exemple 3 : Capture simple et en chaîne
*   **Configuration du plateau** :
    *   Nord : `N1: 3`, `N2: 1`, `N3: 2`, `N4: 1`, `N5: 5`, `N6: 5`, `N7: 5`
    *   Sud : `S1: 5`, `S2: 5`, `S3: 5`, `S4: 5`, `S5: 5`, `S6: 5`, `S7: 2`
*   Le joueur **Sud** joue depuis **S7** (index `6`) contenant 2 graines :
    *   1 graine tombe dans `N1` (index `7`) $\rightarrow$ nouveau total = `4` graines.
    *   1 graine tombe dans `N2` (index `8`) $\rightarrow$ nouveau total = `2` graines (dernière graine).
*   **Calcul des prises** :
    *   La case d'arrivée `N2` est dans le camp adverse (Nord), contient **2 graines** (valeur $\in [2, 4]$) et n'est pas l'entrée protégée (`N1`). **Prise validée !** Sud capture les 2 graines de `N2`.
    *   On passe à la case précédente : `N1` (index `7`). Elle contient **4 graines** (valeur $\in [2, 4]$). Cependant, `N1` est l'entrée protégée du camp Nord. La capture en chaîne s'arrête donc immédiatement.
*   Sud marque **2 points** et les cases correspondantes sont mises à jour.

---

## 3. Architecture Client-Serveur & Synchronisation Réseau

La version distante fonctionne en mode déconnecté / asynchrone via un serveur web centralisé qui gère l'état de la partie pour assurer la tricherie impossible et la cohérence absolue des coups.

```
Navigateur Joueur 1 (Nord) ───[ Requêtes AJAX / fetch ]───► ┌──────────────────────────┐
                                                            │     Serveur PHP (api.php) │
                                                            │  Stockage : Fichiers JSON │
Navigateur Joueur 2 (Sud)  ───[ Requêtes AJAX / fetch ]───► └──────────────────────────┘
```

### 3.1 Découverte Réseau : Le Heartbeat (Battement de cœur)
Pour afficher dynamiquement les joueurs disponibles sur le réseau local Wi-Fi, chaque ordinateur connecté au lobby envoie un signal de vie (Heartbeat) toutes les 3 secondes vers le serveur :

```javascript
// Côté Client (game.js)
setInterval(() => {
    fetch(`api.php?action=heartbeat&player_id=${playerId}&username=${myUsername}&game_id=${gameId}`)
        .then(r => r.json())
        .then(data => {
            // Met à jour la liste des joueurs connectés en ligne sur le réseau
            updateOnlinePlayersUI(data.players);
        });
}, 3000);
```

Le serveur PHP enregistre ces signaux dans un fichier centralisé `games/active_players.json` et supprime automatiquement tout joueur n'ayant pas donné de signe de vie depuis plus de 8 secondes (déconnexion ou fermeture d'onglet).

### 3.2 Matchmaking & Salons de Jeu
- **Création de partie** : Un joueur clique sur "Créer une partie". Le client génère un code alphanumérique unique de 6 caractères (ex: `PPJXHS`) et envoie une requête d'inscription au serveur avec le rôle `nord`. Il attend ensuite l'adversaire.
- **Rejoindre une partie** : L'adversaire détecte le créateur dans sa liste réseau ou saisit le code de salon. Il envoie une requête d'inscription avec le rôle `sud`.
- **Démarrage automatique** : Dès que les rôles `nord` et `sud` sont attribués, les deux clients détectent la présence mutuelle via un cycle de requêtes régulières (polling de salon à 1.5s) et entrent automatiquement dans l'arène de jeu.

### 3.3 Synchronisation Réseau en Jeu (Polling à 500ms)
Pendant la partie, chaque client interroge le serveur toutes les **500ms** pour récupérer l'état actuel (`api.php?action=get_state&game_id=...`).
- Si l'état renvoyé par le serveur contient un nouveau coup joué par l'adversaire, le client déclenche localement l'animation de semailles sur son écran pour simuler le coup joué à distance.
- L'affichage (graines, scores, indicateur de tour) est ensuite synchronisé avec l'état exact du serveur.
- Si le serveur indique `gameOver: true`, le jeu s'arrête et affiche le résultat correspondant au rôle du joueur (Victoire, Défaite, Égalité).

---

## 4. Logique du Moteur de Jeu PHP (api.php)

Toutes les règles du jeu (distribution, grenier, captures, solidarité) sont codées en PHP. Le serveur reçoit les coups via une requête HTTP POST, valide l'identité du joueur, applique le coup, puis réécrit le nouvel état de la partie dans un fichier JSON individuel dans le dossier `games/`.

### Structure d'une Route d'Action PHP (`play_move`)
Lorsqu'un joueur effectue un coup dans son navigateur, le serveur traite la requête ainsi :

```php
if ($action === 'play_move') {
    $player = $_POST['player']; // 'sud' ou 'nord'
    $pit = intval($_POST['pit']);
    $playerId = $_POST['player_id'];
    
    $state = loadGameState($filepath);
    
    // 1. Validation de sécurité
    if ($state['gameOver']) {
        echo json_encode(['error' => 'La partie est terminée.']);
        exit;
    }
    if ($state['currentPlayer'] !== $player) {
        echo json_encode(['error' => 'Ce n\'est pas votre tour.']);
        exit;
    }
    if ($state['players'][$player] !== $playerId) {
        echo json_encode(['error' => 'Action non autorisée.']);
        exit;
    }
    
    // 2. Validation de la règle de solidarité
    $legalMoves = getLegalMoves($state['board'], $player);
    if (!in_array($pit, $legalMoves)) {
        echo json_encode(['error' => 'Coup illégal (règle de solidarité non respectée).']);
        exit;
    }
    
    // 3. Application du coup et des captures
    makeMove($state, $pit);
    
    // 4. Enregistrement dans le fichier JSON
    saveGameState($filepath, $state);
    
    echo json_encode($state);
    exit;
}
```

---

## 5. Guide de Déploiement Local (avec XAMPP)

Pour jouer à deux sur un réseau local Wi-Fi :

1.  **Copier les fichiers** du dossier `distant/` dans le répertoire des documents d'Apache :
    *   **Linux (LAMPP)** : `/opt/lampp/htdocs/songho/`
    *   **Windows (XAMPP)** : `C:\xampp\htdocs\songho\`
2.  **Créer le dossier de persistance** et lui donner les droits en écriture pour que PHP puisse y créer les fichiers JSON de partie :
    ```bash
    sudo mkdir -p /opt/lampp/htdocs/songho/games
    sudo chmod -R 777 /opt/lampp/htdocs/songho/games
    ```
3.  **Démarrer le serveur Apache** depuis votre panneau XAMPP.
4.  **Connexion** :
    *   Le **Joueur 1** ouvre : `http://localhost/songho/`
    *   Le **Joueur 2** récupère l'adresse IP locale du serveur (ex: `192.168.1.5`) et ouvre : `http://192.168.1.5/songho/` depuis son ordinateur connecté au même réseau.
