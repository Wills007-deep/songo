# 📡 Comprendre AJAX – Guide Complet avec Exemples

> **Par et pour :** Keubou Fotsa Willy  
> **Contexte :** Utilisé dans le jeu Songho (version distante)

---

## 🤔 C'est quoi AJAX ?

**AJAX** = **A**synchronous **J**avaScript **A**nd **X**ML

C'est une technique qui permet à une page web de **communiquer avec un serveur**
**sans recharger la page**.

### Analogie simple 🍕

Imagine que tu es dans un restaurant :

- **Sans AJAX** → Pour commander, tu dois quitter le restaurant, aller à la cuisine, revenir avec ta pizza. La table est vide pendant ce temps. ❌
- **Avec AJAX** → Tu appelles le serveur (le serveur PHP), il va chercher ta pizza en cuisine, et te la ramène **sans que tu quittes ta table**. La page reste active ! ✅

---

## 🌐 Comment ça marche techniquement ?

```
                    NAVIGATEUR (toi)
                         │
            Tu cliques sur un bouton
                         │
                         ▼
              JavaScript envoie une requête
              en ARRIÈRE-PLAN vers le serveur
                         │
                         ▼
                  SERVEUR PHP (api.php)
                         │
                  Il traite la demande
                  et renvoie une réponse
                         │
                         ▼
              JavaScript reçoit la réponse
              et MET À JOUR la page (sans rechargement)
```

---

## 📨 Les deux types de requêtes AJAX

### 1. Requête GET – "Donne-moi une information"

Tu **demandes** quelque chose au serveur. C'est comme lire une page.

```
URL : api.php?action=get_state&game_id=PPHSHY
```

Les paramètres sont **visibles dans l'URL**.

### 2. Requête POST – "Voici des données, traite-les"

Tu **envoies** des données au serveur (comme remplir un formulaire).  
Les données sont **cachées dans le corps de la requête** (pas dans l'URL).

---

## 🛠️ La méthode moderne : `fetch()`

Avant, on utilisait `XMLHttpRequest` (compliqué). Maintenant on utilise `fetch()` qui est bien plus simple.

### Syntaxe de base GET :

```javascript
fetch('url_du_serveur')
  .then(response => response.json())   // convertir la réponse en objet JS
  .then(data => {
    console.log(data);                 // utiliser les données
  });
```

### Syntaxe avec async/await (plus lisible) :

```javascript
async function maFonction() {
  const response = await fetch('url_du_serveur');
  const data = await response.json();
  console.log(data);
}
```

---

## 🎮 Exemple 1 – Dans le jeu Songho : lire l'état de la partie

Dans notre jeu, chaque client lit l'état du serveur toutes les 500ms.

### Côté JavaScript (game.js) :

```javascript
// Cette fonction lit l'état de la partie depuis le serveur
async function fetchState() {
  // On construit l'URL avec le code du salon
  const url = `api.php?action=get_state&game_id=${gameId}`;
  
  // On envoie la requête GET (fetch sans option = GET par défaut)
  const response = await fetch(url);
  
  // On convertit la réponse JSON en objet JavaScript
  const state = await response.json();
  
  return state;
}

// On appelle cette fonction toutes les 500ms
setInterval(async () => {
  const state = await fetchState();
  // Maintenant on met à jour l'interface avec les nouvelles données
  syncUI(state);
}, 500);
```

### Côté PHP (api.php) – Ce que le serveur fait :

```php
// Le serveur reçoit la requête GET
$action = $_GET['action'];    // = "get_state"
$gameId = $_GET['game_id'];   // = "PPHSHY"

if ($action === 'get_state') {
    // Il lit le fichier JSON de la partie
    $state = loadGameState("games/$gameId.json");
    
    // Il répond avec les données en JSON
    echo json_encode($state);
    exit;
}
```

### Ce que ça donne :

```
Navigateur → GET api.php?action=get_state&game_id=PPHSHY
Serveur    → { "board": [5,5,5,...], "currentPlayer": "sud", ... }
Navigateur → Met à jour l'affichage avec ces données
```

---

## 🎮 Exemple 2 – Dans le jeu Songho : jouer un coup (POST)

Quand un joueur clique sur une case, on envoie un coup au serveur.

### Côté JavaScript (game.js) :

```javascript
async function sendMove(pitIndex) {
  // On prépare les données à envoyer (comme un formulaire)
  const formData = new FormData();
  formData.append('player', myRole);      // 'sud' ou 'nord'
  formData.append('pit', pitIndex);       // numéro de la case cliquée
  formData.append('player_id', playerId); // notre identifiant unique

  // On envoie la requête POST
  const response = await fetch(
    `api.php?action=play_move&game_id=${gameId}`,
    {
      method: 'POST',    // ← C'est un POST (on envoie des données)
      body: formData     // ← Les données sont dans le body
    }
  );

  // On reçoit le nouvel état de la partie
  const newState = await response.json();
  
  // On met à jour l'interface
  syncUI(newState);
}
```

### Côté PHP (api.php) :

```php
if ($action === 'play_move') {
    // Le serveur récupère les données du POST
    $player    = $_POST['player'];     // 'sud'
    $pit       = (int)$_POST['pit'];   // 3
    $player_id = $_POST['player_id'];  // 'p_abc123'
    
    // Il vérifie que c'est bien le tour de ce joueur
    if ($state['currentPlayer'] !== $player) {
        echo json_encode(['error' => "Ce n'est pas ton tour."]);
        exit;
    }
    
    // Il applique le coup (les règles du jeu)
    $state = applyMove($state, $player, $pit);
    
    // Il sauvegarde le nouvel état
    saveGameState($filepath, $state);
    
    // Il répond avec le nouvel état
    echo json_encode($state);
    exit;
}
```

---

## 🫀 Exemple 3 – Heartbeat (signal de présence Wi-Fi)

Pour savoir qui est connecté sur le réseau, chaque navigateur envoie un signal toutes les 3 secondes.

```javascript
async function sendHeartbeat() {
  const url = `api.php?action=heartbeat`
            + `&player_id=${playerId}`
            + `&username=${myUsername}`
            + `&game_id=${gameId}`;

  const response = await fetch(url);
  const data = await response.json();

  // data.players = liste de tous les joueurs actifs
  renderOnlinePlayers(data.players);
}

// Appeler toutes les 3 secondes
setInterval(sendHeartbeat, 3000);
```

---

## ⚠️ La notion IMPORTANTE : Synchrone vs Asynchrone

### Code SYNCHRONE (normal) :
```javascript
console.log("Étape 1");
console.log("Étape 2");
console.log("Étape 3");
// Résultat : Étape 1, Étape 2, Étape 3 (dans l'ordre)
```

### Code ASYNCHRONE (avec fetch) SANS await :
```javascript
console.log("Étape 1");

fetch('api.php')             // ← envoie la requête mais N'ATTEND PAS
  .then(r => r.json())
  .then(data => console.log("Données reçues !"));

console.log("Étape 3");     // ← s'exécute AVANT la réponse du serveur !
// Résultat : Étape 1, Étape 3, Données reçues !
```

### Code ASYNCHRONE avec `await` (correct) :
```javascript
async function exemple() {
  console.log("Étape 1");
  
  const data = await fetch('api.php').then(r => r.json()); // ← ATTEND la réponse
  
  console.log("Données reçues !");
  console.log("Étape 3");
}
// Résultat : Étape 1, Données reçues !, Étape 3  ✅
```

> **⚡ Règle :** Utilise toujours `await` devant `fetch()` et marque la fonction avec `async`.

---

## 🔴 Gestion des erreurs

Il faut toujours prévoir que le serveur peut ne pas répondre (Wi-Fi coupé, serveur éteint).

```javascript
async function fetchStateSafe() {
  try {
    const response = await fetch(`api.php?action=get_state&game_id=${gameId}`);
    
    // Vérifier que le serveur a répondu correctement
    if (!response.ok) {
      throw new Error("Erreur serveur : " + response.status);
    }
    
    const data = await response.json();
    return data;
    
  } catch (error) {
    // Si une erreur survient (réseau coupé, etc.)
    console.error("Erreur de connexion :", error);
    return null; // on retourne null pour indiquer l'échec
  }
}
```

---

## 📋 Résumé des mots-clés

| Mot-clé | Signification |
|---|---|
| `fetch(url)` | Envoyer une requête au serveur |
| `async` | Marquer une fonction comme asynchrone |
| `await` | Attendre la réponse avant de continuer |
| `response.json()` | Convertir la réponse JSON en objet JS |
| `method: 'POST'` | Envoyer des données (pas juste lire) |
| `FormData` | Conteneur pour les données à envoyer en POST |
| `try/catch` | Gérer les erreurs réseau |
| `setInterval` | Répéter une action toutes les X millisecondes |

---

---

# 🏋️ EXERCICES – Pratique AJAX

---

## ✏️ Exercice 1 – Niveau Débutant

**Objectif :** Faire une requête GET simple et afficher le résultat.

Crée un fichier `exercice1.html` avec ce code et complète les `___` :

```html
<!DOCTYPE html>
<html>
<body>
  <button id="btn">Récupérer les données</button>
  <div id="resultat"></div>

  <script>
    document.getElementById('btn').addEventListener('click', async () => {
      
      // 1. Envoie une requête GET à cette URL publique (renvoie du JSON de test)
      const response = await fetch('https://jsonplaceholder.typicode.com/todos/1');
      
      // 2. Convertis la réponse en objet JavaScript
      const data = await response.___(  );    // ← Complète ici
      
      // 3. Affiche le titre dans la div
      document.getElementById('resultat').textContent = data.___;  // ← Complète ici
    });
  </script>
</body>
</html>
```

**Réponse attendue :**  
La div doit afficher : `delectus aut autem`

<details>
<summary>👉 Voir la solution</summary>

```javascript
const data = await response.json();
document.getElementById('resultat').textContent = data.title;
```
</details>

---

## ✏️ Exercice 2 – Niveau Intermédiaire

**Objectif :** Comprendre GET avec des paramètres dans l'URL.

```javascript
// Soit ces variables :
const gameId = "PPHSHY";
const action = "get_state";

// Question : Écris la ligne fetch() correcte qui lit l'état de la partie.
// L'URL doit ressembler à : api.php?action=get_state&game_id=PPHSHY

const response = await fetch( _______ );  // ← Complète ici
```

<details>
<summary>👉 Voir la solution</summary>

```javascript
const response = await fetch(`api.php?action=${action}&game_id=${gameId}`);
// ou directement :
const response = await fetch(`api.php?action=get_state&game_id=${gameId}`);
```
</details>

---

## ✏️ Exercice 3 – Niveau Intermédiaire

**Objectif :** Envoyer un POST avec FormData.

```javascript
// Un joueur clique sur la case numéro 4.
// Complète cette fonction pour envoyer le coup au serveur.

async function jouerCoup(numeroDeLaCase) {
  const formData = new FormData();
  formData.append('player', ___);         // ← mon rôle (variable: myRole)
  formData.append('pit', ___);            // ← le numéro de la case
  formData.append('player_id', ___);      // ← mon identifiant (variable: playerId)

  const response = await fetch(`api.php?action=play_move&game_id=${gameId}`, {
    method: '___',    // ← GET ou POST ?
    body: formData
  });

  const nouvelEtat = await response.json();
  return nouvelEtat;
}
```

<details>
<summary>👉 Voir la solution</summary>

```javascript
async function jouerCoup(numeroDeLaCase) {
  const formData = new FormData();
  formData.append('player', myRole);
  formData.append('pit', numeroDeLaCase);
  formData.append('player_id', playerId);

  const response = await fetch(`api.php?action=play_move&game_id=${gameId}`, {
    method: 'POST',
    body: formData
  });

  const nouvelEtat = await response.json();
  return nouvelEtat;
}
```
</details>

---

## ✏️ Exercice 4 – Niveau Avancé

**Objectif :** Comprendre le polling (synchronisation automatique).

```javascript
// Écris une fonction qui :
// 1. Lit l'état du serveur toutes les 2 secondes
// 2. Met à jour un élément <div id="score"> avec le score du joueur Sud
// 3. Arrête automatiquement si la partie est terminée (state.gameOver === true)

let intervalId = null;

function demarrerPolling() {
  intervalId = setInterval(async () => {
    
    // 1. Lire l'état
    const response = await fetch(`api.php?action=get_state&game_id=${gameId}`);
    const state = await response.json();
    
    // 2. Mettre à jour l'affichage
    document.getElementById('score').textContent = ______;  // ← score de Sud
    
    // 3. Arrêter si la partie est terminée
    if (state.___ === true) {           // ← quelle propriété ?
      clearInterval(___);               // ← quelle variable ?
    }
    
  }, ____);  // ← combien de millisecondes pour 2 secondes ?
}
```

<details>
<summary>👉 Voir la solution</summary>

```javascript
let intervalId = null;

function demarrerPolling() {
  intervalId = setInterval(async () => {
    const response = await fetch(`api.php?action=get_state&game_id=${gameId}`);
    const state = await response.json();
    
    document.getElementById('score').textContent = state.scores.sud;
    
    if (state.gameOver === true) {
      clearInterval(intervalId);
    }
    
  }, 2000);  // 2000ms = 2 secondes
}
```
</details>

---

## ✏️ Exercice 5 – Niveau Avancé (avec gestion d'erreur)

**Objectif :** Réécrire la fonction `fetchState()` du jeu Songho avec une gestion d'erreur complète.

```javascript
// La fonction doit :
// - Envoyer une requête GET à api.php pour lire l'état
// - Si ça réussit → retourner les données
// - Si le serveur répond avec une erreur (4xx, 5xx) → afficher "Erreur serveur" dans la console
// - Si le réseau est coupé → afficher "Connexion impossible" dans la console
// - Dans tous les cas d'erreur → retourner null

async function fetchState() {
  ___  {
    const response = await fetch(`api.php?action=get_state&game_id=${gameId}`);
    
    if (!response.___) {   // ← propriété qui indique si la réponse est OK (200-299)
      throw new Error("Erreur serveur");
    }
    
    return await response.json();
    
  } ___ (error) {
    if (error.message === "Failed to fetch") {
      console.error("Connexion impossible");
    } else {
      console.error("Erreur serveur");
    }
    return ___;  // ← que retourner en cas d'erreur ?
  }
}
```

<details>
<summary>👉 Voir la solution</summary>

```javascript
async function fetchState() {
  try {
    const response = await fetch(`api.php?action=get_state&game_id=${gameId}`);
    
    if (!response.ok) {
      throw new Error("Erreur serveur");
    }
    
    return await response.json();
    
  } catch (error) {
    if (error.message === "Failed to fetch") {
      console.error("Connexion impossible");
    } else {
      console.error("Erreur serveur");
    }
    return null;
  }
}
```
</details>

---

## 🔍 Comparaison : Ancien AJAX (XMLHttpRequest) vs Moderne (fetch)

```javascript
// ❌ Ancien style – XMLHttpRequest (compliqué)
var xhr = new XMLHttpRequest();
xhr.open('GET', 'api.php?action=get_state&game_id=PPHSHY', true);
xhr.onreadystatechange = function() {
  if (xhr.readyState === 4 && xhr.status === 200) {
    var data = JSON.parse(xhr.responseText);
    console.log(data);
  }
};
xhr.send();

// ✅ Style moderne – fetch (simple et lisible)
const response = await fetch('api.php?action=get_state&game_id=PPHSHY');
const data = await response.json();
console.log(data);
```

> Notre jeu Songho utilise le **style moderne avec `fetch()`**.

---

## 🗺️ Schéma complet du flux AJAX dans le jeu Songho

```
JOUEUR NORD (PC 1)                    SERVEUR PHP                JOUEUR SUD (PC 2)
      │                                    │                           │
      │  ① heartbeat (GET) ──────────────► │                           │
      │  ◄────────── liste joueurs ─────── │  ◄── heartbeat (GET) ──── │
      │                                    │                           │
      │  ② Clic sur case 5                 │                           │
      │  POST play_move ────────────────► │                           │
      │  ◄─── nouvel état ──────────────── │                           │
      │  Met à jour l'interface            │                           │
      │                                    │                           │
      │                                    │ ◄── GET get_state (500ms) │
      │                                    │ ──── nouvel état ─────── ►│
      │                                    │                    Met à jour
      │                                    │                    l'interface
      │                                    │                           │
```

---

## 📝 Mini-Projet Final

**Crée une mini-application de chat** avec :
1. Un champ texte + bouton "Envoyer"
2. Un affichage des messages
3. Les messages sont sauvegardés côté serveur (fichier PHP)
4. Actualisation automatique toutes les 2 secondes avec AJAX

> Cet exercice combine tous les concepts : GET (lire messages), POST (envoyer message), polling (actualisation auto), et gestion d'erreur.

---

*Ce guide couvre l'essentiel d'AJAX tel qu'il est utilisé dans le projet Songho. Pratique les exercices dans l'ordre et tu maîtriseras AJAX en moins d'une heure !*
