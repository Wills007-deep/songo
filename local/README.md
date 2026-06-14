# Songho - Version Locale

Ce dépôt contient la **Version Locale** du jeu de société traditionnel africain **Songho** (aussi apparenté à l'Awalé ou Mancala). Cette version est entièrement autonome, s'exécute directement dans le navigateur et permet à deux joueurs de s'affronter sur le même écran.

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

### Exemple 4 : Solidarité
*   Le camp de **Nord** (index `7` à `13`) est entièrement vide (`0` graine partout).
*   Le joueur **Sud** possède des graines sur ses cases et doit jouer.
*   Il calcule ses coups légaux. Supposons qu'il ait deux options :
    *   Option A : Jouer depuis `S5` (contient 3 graines) $\rightarrow$ sème dans `S6`, `S7`, `N1`. Donne **1 graine** à l'adversaire.
    *   Option B : Jouer depuis `S2` (contient 9 graines) $\rightarrow$ sème dans `S3` à `S7` et `N1` à `N4`. Donne **4 graines** à l'adversaire.
*   Puisqu'aucun coup ne permet de donner $\ge 7$ graines (Priorité 1 non réalisable), on applique la Priorité 2 : Sud doit jouer le coup qui apporte le **maximum** de graines à l'adversaire.
*   L'Option B apportant 4 graines (contre 1 pour l'Option A), le joueur Sud est **forcé** de jouer l'Option B depuis sa case `S2`.

---

## 3. Détails des Algorithmes et Logique de Programmation

### 3.1 Algorithme de calcul des coups légaux (`getLegalMoves`)
Avant chaque tour, le moteur de jeu calcule la liste des coups autorisés pour le joueur actif :

```
Fonction getLegalMoves(plateau, joueurActif):
    mouvementsValides = []
    debutCamp, finCamp = index_limites_du_joueur(joueurActif)
    
    // 1. Récupérer tous les puits non vides du camp
    Pour i allant de debutCamp à finCamp:
        Si plateau[i] > 0:
            mouvementsValides.ajouter(i)
            
    // 2. Vérifier si l'adversaire est affamé
    Si camp_adverse_est_vide(plateau, joueurActif):
        mouvementsNourriciers = []
        Pour chaque coup dans mouvementsValides:
            simulation = simulerCoup(plateau, joueurActif, coup)
            grainesEnvoyees = compterGrainesCampAdverse(simulation.plateau, joueurActif)
            mouvementsNourriciers.ajouter({ coup: coup, graines: grainesEnvoyees })
            
        // Appliquer la priorité de solidarité
        priorite1 = filtrer(mouvementsNourriciers, graines >= 7)
        Si priorite1 non vide:
            Retourner la liste des coups de priorite1
            
        priorite2 = filtrer(mouvementsNourriciers, graines > 0)
        Si priorite2 non vide:
            Trouver le maximum de graines envoyées
            Retourner tous les coups qui atteignent ce maximum
            
        // Si aucun coup ne nourrit l'adversaire, renvoyer une liste vide (fin de partie)
        Retourner []
        
    Retourner mouvementsValides
```

### 3.2 Algorithme de distribution (`applyMove`)
Voici comment les graines sont réparties sur le plateau lors d'un coup :

```
Fonction applyMove(plateau, indexCase, joueurActif):
    nbGraines = plateau[indexCase]
    plateau[indexCase] = 0
    caseCourante = indexCase
    
    Si nbGraines <= 13:
        // Semaille classique
        Répéter nbGraines fois:
            caseCourante = (caseCourante + 1) % 14
            plateau[caseCourante]++
        DerniereCase = caseCourante
    Sinon:
        // Semaille Grenier (plus de 13 graines)
        Répéter 13 fois:
            caseCourante = (caseCourante + 1) % 14
            plateau[caseCourante]++
            
        grainesRestantes = nbGraines - 13
        campAdverse = obtenirIndexCampAdverse(joueurActif) // taille 7
        
        Répéter grainesRestantes fois:
            // Ne distribuer que dans le camp adverse
            IndexCible = campAdverse[compteur % 7]
            plateau[IndexCible]++
            DerniereCase = IndexCible
            
    AppliquerCaptures(plateau, DerniereCase, joueurActif)
```

### 3.3 Algorithme de capture (`applyCaptures`)
Après la semaille, l'algorithme vérifie si des prises sont possibles en remontant le sens de distribution :

```
Fonction AppliquerCaptures(plateau, derniereCase, joueurActif):
    campAdverseDebut, campAdverseFin = index_limites_adversaire(joueurActif)
    premiereCaseEntreeAdverse = obtenirEntreeAdverse(joueurActif) // S1 ou N1
    
    caseCourante = derniereCase
    scoreGagne = 0
    
    Tant que (caseCourante >= campAdverseDebut et caseCourante <= campAdverseFin):
        Si caseCourante == premiereCaseEntreeAdverse:
            Interrompre la boucle // Case protégée
            
        Si plateau[caseCourante] >= 2 et plateau[caseCourante] <= 4:
            scoreGagne += plateau[caseCourante]
            plateau[caseCourante] = 0
            caseCourante = (caseCourante - 1 + 14) % 14 // Remonter en arrière
        Sinon:
            Interrompre la boucle // Condition de capture rompue
            
    Ajouter scoreGagne au score du joueurActif
```

---

## 4. Fonctionnalités de l'Interface Utilisateur (Locale)

- **Annuler / Rétablir (Undo / Redo)** : Un historique complet des états de la partie est enregistré à chaque coup. Les joueurs peuvent naviguer librement en arrière ou en avant dans la partie à l'aide de boutons dédiés.
- **Synthèse Audio Intégrée (Web Audio API)** : Le jeu n'utilise pas de fichiers audio externes. Il synthétise dynamiquement des sons de percussion boisée lors de la distribution des graines et un carillon cristallin lors des captures.
- **Animations fluides** : La semaille est animée graine par graine avec un léger différé physique pour simuler le mouvement réel de la main sur un tablier en bois.
- **Design Réactif & Thème Sombre** : L'interface intègre un magnifique design en bois sculpté avec des motifs d'inspiration traditionnelle africaine (Kente & Adinkra) et supporte un mode sombre/clair.
