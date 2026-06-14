// Moteur de jeu et contrôleur d'interface utilisateur (UI) pour la version locale de Songho
// Ce script gère l'état du jeu, la logique des règles traditionnelles, les animations d'égrainage et le rendu visuel.

// --- État du Jeu ---
// Structure stockant toutes les informations dynamiques de la partie en cours
let gameState = {
  board: Array(14).fill(5), // Représentation des 14 cases du plateau : indices 0-6 pour le camp Sud (en bas), 7-13 pour le camp Nord (en haut). Chaque case commence avec 5 graines.
  scores: {
    sud: 0,
    nord: 0
  },
  currentPlayer: 'sud', // Indique le joueur actif ('sud' ou 'nord'). Le joueur Nord joue en premier.
  gameOver: false,      // Indicateur booléen de fin de partie
  winner: null,         // Identifiant du vainqueur ('sud', 'nord') ou null en cas de match nul
  endReason: '',        // Chaîne décrivant la raison de la fin de partie (ex: capture de 40 graines, famine)
  moves: []             // Historique de tous les coups joués au cours de la partie
};

// Historique pour les fonctionnalités d'annulation (Undo) et de rétablissement (Redo)
let historyList = [];
let historyIndex = -1;

// Contexte audio Web Audio API pour générer synthétiquement les effets sonores sans dépendances de fichiers externes
let audioCtx = null;
let mainGainNode = null;
let isMuted = false;

// --- Initialisation du Jeu ---
// S'exécute automatiquement lorsque le document DOM est complètement chargé
document.addEventListener('DOMContentLoaded', () => {
  initBoardUI();
  saveStateToHistory();
  updateUI();
  setupEventListeners();
  updateMuteIcon();
});

// Initialise le contexte audio lors de la première interaction de l'utilisateur (requis par la politique de sécurité des navigateurs)
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    mainGainNode = audioCtx.createGain();
    mainGainNode.connect(audioCtx.destination);
    
    // Charger le statut muet sauvegardé
    isMuted = localStorage.getItem('songho-muted') === 'true';
    mainGainNode.gain.setValueAtTime(isMuted ? 0 : 1, audioCtx.currentTime);
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  // Déverrouillage spécifique pour Safari iOS en jouant un son silencieux éphémère
  if (audioCtx && audioCtx.state === 'running') {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(mainGainNode);
    gain.gain.setValueAtTime(0, audioCtx.currentTime); // Silence
    osc.start(0);
    osc.stop(0.001);
  }
}

// Déverrouille et réactive le contexte audio sur les interactions utilisateur (clic, tactile, clavier)
['click', 'touchend', 'keydown'].forEach(eventType => {
  window.addEventListener(eventType, initAudio, { passive: true });
});

// Gère le mode muet (Mute)
function toggleMute() {
  initAudio();
  isMuted = !isMuted;
  localStorage.setItem('songho-muted', isMuted ? 'true' : 'false');
  if (mainGainNode) {
    mainGainNode.gain.setValueAtTime(isMuted ? 0 : 1, audioCtx.currentTime);
  }
  updateMuteIcon();
}

function updateMuteIcon() {
  const muted = localStorage.getItem('songho-muted') === 'true';
  const iconOn = document.getElementById('icon-sound-on');
  const iconOff = document.getElementById('icon-sound-off');
  if (iconOn && iconOff) {
    if (muted) {
      iconOn.style.display = 'none';
      iconOff.style.display = 'block';
    } else {
      iconOn.style.display = 'block';
      iconOff.style.display = 'none';
    }
  }
}

// Produit un clic sonore synthétique pour simuler le bruit d'une graine de bois tombant dans une fosse
function playSeedSound() {
  initAudio(); // Assure la réactivation du contexte si nécessaire
  if (!audioCtx) return;
  
  // Création des nœuds audio pour sculpter le son
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(mainGainNode);
  
  // Configuration des paramètres du son (simule la résonance chaleureuse du bois)
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(450, audioCtx.currentTime); // Fréquence de départ légèrement plus grave (450 Hz) pour plus de chaleur
  osc.frequency.exponentialRampToValueAtTime(120, audioCtx.currentTime + 0.05); // Descente rapide
  
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(400, audioCtx.currentTime);
  filter.Q.setValueAtTime(1.5, audioCtx.currentTime);
  
  // Enveloppe d'amplitude réduite à 0.35 pour un rendu beaucoup plus doux et professionnel
  gain.gain.setValueAtTime(0.35, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.005, audioCtx.currentTime + 0.06);
  
  // Démarrage et arrêt programmé de l'oscillateur
  osc.start();
  osc.stop(audioCtx.currentTime + 0.06);
}

// Produit un effet sonore mélodieux lors d'une capture de graines
function playCaptureSound() {
  initAudio(); // Assure la réactivation du contexte si nécessaire
  if (!audioCtx) return;
  
  const now = audioCtx.currentTime;
  
  // Génère un accord parfait majeur doux et mélodieux (C4, E4, G4, C5)
  [261.63, 329.63, 392.00, 523.25].forEach((freq, index) => {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filter = audioCtx.createBiquadFilter();
    
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(mainGainNode);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + index * 0.06);
    
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(800, now + index * 0.06);
    
    // Gain individuel réduit à 0.15 pour un fondu sonore agréable qui n'agresse pas l'oreille
    gain.gain.setValueAtTime(0.15, now + index * 0.06);
    gain.gain.exponentialRampToValueAtTime(0.005, now + index * 0.06 + 0.18);
    
    osc.start(now + index * 0.06);
    osc.stop(now + index * 0.06 + 0.18);
  });
}

// Génération dynamique des trous (fosses) dans le document HTML (DOM)
function initBoardUI() {
  const rowNorth = document.getElementById('row-north');
  const rowSouth = document.getElementById('row-south');
  
  rowNorth.innerHTML = '';
  rowSouth.innerHTML = '';
  
  // Rangée Nord : indices 7 à 13 (générés visuellement de gauche à droite, correspondant aux cases N1 à N7)
  for (let i = 7; i <= 13; i++) {
    rowNorth.appendChild(createPitDOM(i));
  }
  
  // Rangée Sud : indices 6 à 0 (générés de droite à gauche visuellement pour respecter le sens de rotation anti-horaire, étiquetés S7 à S1)
  for (let i = 6; i >= 0; i--) {
    rowSouth.appendChild(createPitDOM(i));
  }
}

// Crée l'élément HTML complet représentant une fosse avec son badge et son étiquette
function createPitDOM(index) {
  const container = document.createElement('div');
  container.className = 'pit-container';
  container.dataset.index = index;
  
  const pit = document.createElement('div');
  pit.className = 'pit';
  pit.id = `pit-${index}`;
  pit.addEventListener('click', () => handlePitClick(index));
  
  // Ajoute une classe spéciale aux cases de départ protégées de chaque camp (0 pour le Nord, 7 pour le Sud)
  if (index === 0 || index === 7) {
    pit.classList.add('protected');
  }
  
  const badge = document.createElement('div');
  badge.className = 'seed-count-badge';
  badge.id = `badge-${index}`;
  badge.textContent = '0';
  
  // Création de l'étiquette sous la fosse (ex: N1-N7 pour le Nord, S1-S7 pour le Sud)
  const label = document.createElement('div');
  label.className = 'pit-label';
  if (index >= 7 && index <= 13) {
    label.textContent = `N${index - 6}`;
  } else {
    label.textContent = `S${index + 1}`;
  }
  
  container.appendChild(pit);
  container.appendChild(badge);
  container.appendChild(label);
  return container;
}

// Attache les écouteurs d'événements aux boutons de commande de l'interface
function setupEventListeners() {
  const btnMute = document.getElementById('btn-mute-toggle');
  if (btnMute) {
    btnMute.addEventListener('click', toggleMute);
  }

  document.getElementById('btn-restart').addEventListener('click', () => {
    initAudio();
    restartGame();
  });
  
  document.getElementById('btn-play-again').addEventListener('click', () => {
    document.getElementById('game-over-modal').classList.remove('open');
    restartGame();
  });
  
  document.getElementById('btn-undo').addEventListener('click', () => {
    initAudio();
    undo();
  });
  
  document.getElementById('btn-redo').addEventListener('click', () => {
    initAudio();
    redo();
  });

  // Liaison des boutons d'action du menu latéral (drawer)
  const btnUndoDrawer = document.getElementById('btn-undo-drawer');
  if (btnUndoDrawer) {
    btnUndoDrawer.addEventListener('click', () => {
      initAudio();
      undo();
    });
  }
  const btnRedoDrawer = document.getElementById('btn-redo-drawer');
  if (btnRedoDrawer) {
    btnRedoDrawer.addEventListener('click', () => {
      initAudio();
      redo();
    });
  }
  const btnRestartDrawer = document.getElementById('btn-restart-drawer');
  if (btnRestartDrawer) {
    btnRestartDrawer.addEventListener('click', () => {
      initAudio();
      restartGame();
    });
  }
  
  // Contrôle de l'affichage de la modale des règles du jeu
  const btnRules = document.getElementById('btn-rules');
  const rulesModal = document.getElementById('rules-modal');
  const modalClose = document.getElementById('modal-close');
  
  btnRules.addEventListener('click', () => {
    rulesModal.classList.add('open');
  });
  
  modalClose.addEventListener('click', () => {
    rulesModal.classList.remove('open');
  });
  
  rulesModal.addEventListener('click', (e) => {
    if (e.target === rulesModal) {
      rulesModal.classList.remove('open');
    }
  });
}

// Enregistre et affiche des messages système ou de jeu dans les consoles virtuelles de l'UI
window.unseenLogCount = 0;
function logMessage(msg, type = 'default') {
  const consoleEl = document.getElementById('log-console');
  const drawerConsoleEl = document.getElementById('log-console-drawer');
  
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.textContent = msg;
  
  if (consoleEl) {
    consoleEl.appendChild(entry.cloneNode(true));
    consoleEl.scrollTop = consoleEl.scrollHeight;
  }
  if (drawerConsoleEl) {
    drawerConsoleEl.appendChild(entry);
    drawerConsoleEl.scrollTop = drawerConsoleEl.scrollHeight;
  }

  // Incrémentation et affichage du badge si le menu latéral est fermé
  const drawer = document.getElementById('side-menu-drawer');
  if (drawer && !drawer.classList.contains('open')) {
    window.unseenLogCount++;
    const badge = document.getElementById('menu-badge');
    if (badge) {
      badge.textContent = window.unseenLogCount;
      badge.style.display = 'flex';
    }
  }
}

// --- Logique de l'Historique ---
// Enregistre l'état actuel dans la pile d'historique pour permettre l'annulation/rétablissement
function saveStateToHistory() {
  // Tronque les états futurs si nous avons effectué une annulation (Undo) puis rejoué
  historyList = historyList.slice(0, historyIndex + 1);
  historyList.push(JSON.parse(JSON.stringify(gameState)));
  historyIndex++;
  updateHistoryButtons();
}

// Met à jour l'état d'activation (disabled) des boutons Undo/Redo dans l'UI
function updateHistoryButtons() {
  const undoDisabled = (historyIndex <= 0);
  const redoDisabled = (historyIndex >= historyList.length - 1);
  
  document.getElementById('btn-undo').disabled = undoDisabled;
  document.getElementById('btn-redo').disabled = redoDisabled;

  const btnUndoDrawer = document.getElementById('btn-undo-drawer');
  if (btnUndoDrawer) btnUndoDrawer.disabled = undoDisabled;
  const btnRedoDrawer = document.getElementById('btn-redo-drawer');
  if (btnRedoDrawer) btnRedoDrawer.disabled = redoDisabled;
}

// Annule le dernier coup joué en restaurant l'état précédent
function undo() {
  if (historyIndex > 0) {
    historyIndex--;
    gameState = JSON.parse(JSON.stringify(historyList[historyIndex]));
    updateUI();
    updateHistoryButtons();
    logMessage("Coup annulé.", "system");
  }
}

// Rétablit le coup précédemment annulé
function redo() {
  if (historyIndex < historyList.length - 1) {
    historyIndex++;
    gameState = JSON.parse(JSON.stringify(historyList[historyIndex]));
    updateUI();
    updateHistoryButtons();
    logMessage("Coup rétabli.", "system");
  }
}

// Réinitialise complètement la partie avec l'état de départ par défaut
function restartGame() {
  gameState = {
    board: Array(14).fill(5),
    scores: {
      sud: 0,
      nord: 0
    },
    currentPlayer: 'sud',
    gameOver: false,
    winner: null,
    endReason: '',
    moves: []
  };
  historyList = [];
  historyIndex = -1;
  saveStateToHistory();
  
  const consoleEl = document.getElementById('log-console');
  if (consoleEl) consoleEl.innerHTML = '';
  const drawerConsoleEl = document.getElementById('log-console-drawer');
  if (drawerConsoleEl) drawerConsoleEl.innerHTML = '';
  
  logMessage("Nouvelle partie démarrée. C'est au Joueur Nord de jouer.", "system");
  
  updateUI();
  document.getElementById('game-over-modal').classList.remove('open');
}

// Récupère le nom d'affichage français du joueur en fonction de sa clé d'état
function getPlayerDisplayName(playerKey) {
  if (playerKey === 'sud') return 'Nord';
  if (playerKey === 'nord') return 'Sud';
  return playerKey;
}

// --- Mise à jour Globale de l'Interface (UI) ---
function updateUI() {
  const legalMoves = getLegalMoves(gameState.currentPlayer);
  
  // Met en valeur visuellement le panneau du joueur actif
  document.getElementById('panel-sud').className = `score-player left ${gameState.currentPlayer === 'sud' ? 'active' : ''}`;
  document.getElementById('panel-nord').className = `score-player right ${gameState.currentPlayer === 'nord' ? 'active' : ''}`;
  
  // Met à jour l'étiquette textuelle du tour actuel
  const turnPlayerNameEl = document.getElementById('turn-player-name');
  if (turnPlayerNameEl) {
    turnPlayerNameEl.textContent = getPlayerDisplayName(gameState.currentPlayer);
  }
  
  // Met à jour l'affichage numérique des scores
  document.getElementById('score-sud').textContent = gameState.scores.sud;
  document.getElementById('score-nord').textContent = gameState.scores.nord;
  
  // Rendu visuel de chaque fosse et de ses graines
  for (let i = 0; i < 14; i++) {
    const pitEl = document.getElementById(`pit-${i}`);
    const badgeEl = document.getElementById(`badge-${i}`);
    const count = gameState.board[i];
    
    // Renseigne le badge numérique indicateur du nombre de graines
    badgeEl.textContent = count;
    
    // Détermine si le trou appartient au joueur actif et s'il est jouable
    const isPlayerCamp = (gameState.currentPlayer === 'sud' && i >= 0 && i <= 6) ||
                         (gameState.currentPlayer === 'nord' && i >= 7 && i <= 13);
    const isPlayable = isPlayerCamp && count > 0 && legalMoves.includes(i) && !gameState.gameOver;
    
    pitEl.className = 'pit';
    if (isPlayable) pitEl.classList.add('playable');
    else pitEl.classList.add('disabled');
    
    // Applique un style spécial aux cases qualifiées de "Grenier" (> 13 graines)
    if (count > 13) {
      pitEl.classList.add('grenier');
    }
    
    // Repère graphiquement les fosses de départ protégées
    if (i === 0 || i === 7) {
      pitEl.classList.add('protected');
    }
    
    // Génère et positionne physiquement les graines dans le trou
    renderSeeds(pitEl, count);
  }

  // Rendu graphique des graines capturées dans les réceptacles centraux (grooves/stores)
  renderStore('groove-left', gameState.scores.nord);
  renderStore('groove-right', gameState.scores.sud);

  // Déclenche la mise à jour dynamique du journal des coups si le hook est enregistré
  if (typeof window.onMovesUpdated === 'function') {
    window.onMovesUpdated(gameState.moves || []);
  }
}

// Génère visuellement le stockage des graines capturées dans les réceptacles
function renderStore(grooveId, score) {
  const grooveEl = document.getElementById(grooveId);
  if (!grooveEl) return;
  
  // Vide le réceptacle des anciens éléments de graine
  grooveEl.innerHTML = '';
  
  if (score > 0) {
    // Affiche le badge de score central
    const badge = document.createElement('div');
    badge.className = 'store-badge';
    badge.textContent = score;
    grooveEl.appendChild(badge);
    
    // Affiche un groupe esthétique de graines (limité à 8 pour des raisons d'affichage)
    const maxSeeds = Math.min(score, 8);
    for (let i = 0; i < maxSeeds; i++) {
      const seed = document.createElement('div');
      seed.className = 'seed';
      
      // Calcule une dispersion équilibrée de part et d'autre du badge de score central
      const isLeft = i % 2 === 0;
      const xOffset = isLeft ? -20 - (Math.floor(i / 2) * 8) : 20 + (Math.floor(i / 2) * 8);
      const yOffset = (Math.random() - 0.5) * 8; // Légère variation verticale pour un effet naturel
      
      seed.style.left = `calc(50% - 6px + ${xOffset}px)`;
      seed.style.top = `calc(50% - 6px + ${yOffset}px)`;
      seed.style.transform = `rotate(${Math.random() * 360}deg)`; // Angle de rotation aléatoire
      
      grooveEl.appendChild(seed);
    }
  }
}

// Positionne géométriquement les graines sous forme de grappes au sein d'un trou circulaire
function renderSeeds(pitEl, count) {
  // Supprime toutes les graines existantes pour réinitialiser
  const existingSeeds = pitEl.querySelectorAll('.seed');
  existingSeeds.forEach(s => s.remove());
  
  // Limite le nombre physique de graines à dessiner pour éviter la surcharge visuelle (l'information exacte reste donnée par le badge)
  const maxSeedsToRender = Math.min(count, 15);
  for (let i = 0; i < maxSeedsToRender; i++) {
    const seed = document.createElement('div');
    seed.className = 'seed';
    
    // Calcule la position en coordonnées polaires pour simuler une distribution physique naturelle
    let angle, distance;
    if (i === 0) {
      angle = 0;
      distance = 0;
    } else {
      angle = (i * 0.9) + (Math.random() * 0.4);
      distance = Math.min(10 + (Math.floor(i / 5) * 6), 25);
    }
    
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    
    seed.style.left = `calc(50% - 7px + ${x}px)`;
    seed.style.top = `calc(50% - 7px + ${y}px)`;
    seed.style.transform = `rotate(${Math.random() * 360}deg)`;
    
    pitEl.appendChild(seed);
  }
}

// --- Moteur de Logique de Jeu ---

// Détermine l'ensemble des coups légaux pour un joueur donné, en appliquant les contraintes de solidarité
function getLegalMoves(player) {
  const startIdx = (player === 'sud') ? 0 : 7;
  const endIdx = (player === 'sud') ? 6 : 13;
  const oppStartIdx = (player === 'sud') ? 7 : 0;
  const oppEndIdx = (player === 'sud') ? 13 : 6;
  
  // Liste toutes les fosses non vides dans le camp du joueur
  let playablePits = [];
  for (let i = startIdx; i <= endIdx; i++) {
    if (gameState.board[i] > 0) {
      playablePits.push(i);
    }
  }
  
  // Vérifie si le camp adverse est totalement vide de graines
  let oppEmpty = true;
  for (let i = oppStartIdx; i <= oppEndIdx; i++) {
    if (gameState.board[i] > 0) {
      oppEmpty = false;
      break;
    }
  }
  
  if (!oppEmpty) {
    return playablePits; // Règle normale : toutes les cases contenant des graines sont jouables
  }
  
  // Le camp adverse est vide : la RÈGLE DE SOLIDARITÉ s'applique. Nous devons obligatoirement le nourrir.
  // Nous simulons chaque coup pour quand même envoyer des graines chez l'adversaire.
  let movesFeedingOpponent = [];
  
  for (let pit of playablePits) {
    const simulation = simulateMove(pit);
    
    // Calcul de la somme des graines déposées dans le camp adverse suite à la simulation
    let oppSeeds = 0;
    for (let i = oppStartIdx; i <= oppEndIdx; i++) {
      oppSeeds += simulation.board[i];
    }
    
    movesFeedingOpponent.push({ pit: pit, seedsGiven: oppSeeds });
  }
  
  // Priorité 1 : Les coups permettant d'envoyer au moins 7 graines à l'adversaire
  let priorityMoves = movesFeedingOpponent.filter(m => m.seedsGiven >= 7);
  if (priorityMoves.length > 0) {
    return priorityMoves.map(m => m.pit);
  }
  
  // Priorité 2 : Les coups apportant le maximum possible de graines (quand aucune combinaison ne donne >= 7)
  let maxGiven = -1;
  movesFeedingOpponent.forEach(m => {
    if (m.seedsGiven > maxGiven) {
      maxGiven = m.seedsGiven;
    }
  });
  
  if (maxGiven > 0) {
    return movesFeedingOpponent.filter(m => m.seedsGiven === maxGiven).map(m => m.pit);
  }
  
  // Priorité 3 : Aucun coup ne permet d'alimenter l'adversaire (conduira à la fin de la partie)
  return [];
}

// Simule un mouvement à partir d'un trou de départ et renvoie le plateau et les scores résultants
function simulateMove(startIndex) {
  // Duplication profonde de l'état actuel pour la simulation
  let simBoard = [...gameState.board];
  let simScores = { ...gameState.scores };
  let player = gameState.currentPlayer;
  
  let numSeeds = simBoard[startIndex];
  simBoard[startIndex] = 0;
  
  const oppStart = (player === 'sud') ? 7 : 0;
  const oppEnd = (player === 'sud') ? 13 : 6;
  // Sens trigonométrique : première case adverse rencontrée = 7 (Sud) ou 0 (Nord)
  const firstOppPit = (player === 'sud') ? 7 : 0;
  
  let lastIndex = -1;
  
  if (numSeeds <= 13) {
    // Sens trigonométrique (anti-horaire) : addition
    let curr = startIndex;
    for (let k = 0; k < numSeeds; k++) {
      curr = (curr + 1) % 14;
      simBoard[curr]++;
    }
    lastIndex = curr;
    
    // Vérification des conditions de capture normale
    applyCaptures(simBoard, simScores, player, lastIndex, firstOppPit, oppStart, oppEnd);
  } else {
    // Grenier sens trigonométrique
    for (let k = 1; k <= 13; k++) {
      simBoard[(startIndex + k) % 14]++;
    }
    
    // Reste distribué uniquement dans le camp adverse dans l'ordre trigonométrique
    let rest = numSeeds - 13;
    let oppPits = (player === 'sud') ? [7, 8, 9, 10, 11, 12, 13] : [0, 1, 2, 3, 4, 5, 6];
    
    for (let k = 0; k < rest; k++) {
      let targetIdx = oppPits[k % 7];
      
      // Traitement de la dernière graine du reste
      if (k === rest - 1) {
        if (targetIdx === firstOppPit) {
          // Si la dernière graine échoue dans la première case adverse (protégée), elle est capturée seule
          simScores[player]++;
        } else {
          simBoard[targetIdx]++;
          lastIndex = targetIdx;
        }
      } else {
        simBoard[targetIdx]++;
      }
    }
    
    // Vérification des captures si la dernière graine a atterri sur une case non protégée
    if (lastIndex !== -1) {
      applyCaptures(simBoard, simScores, player, lastIndex, firstOppPit, oppStart, oppEnd);
    }
  }
  
  return { board: simBoard, scores: simScores };
}

// Applique la logique de capture de graines sur le plateau en vérifiant la règle de Famine
function applyCaptures(board, scores, player, lastIndex, firstOppPit, oppStart, oppEnd) {
  // La capture n'est possible que si la dernière case d'égrainage est située dans le camp adverse
  if (lastIndex < oppStart || lastIndex > oppEnd) return;
  
  // On ne peut pas déclencher de capture standard sur la première case protégée adverse
  if (lastIndex === firstOppPit) return;
  
  // Condition de capture : la fosse d'arrivée doit contenir 2, 3 ou 4 graines
  if (board[lastIndex] < 2 || board[lastIndex] > 4) return;
  
  // Sens trigonométrique : la chaîne de capture remonte dans le sens opposé (vers oppStart, donc curr--)
  let candidates = [];
  let curr = lastIndex;
  
  while (curr >= oppStart) {
    if (board[curr] >= 2 && board[curr] <= 4) {
      candidates.push(curr);
      curr--;
    } else {
      break;
    }
  }
  
  // Cumul des graines qui seraient capturées par ce coup
  let candidateSum = 0;
  candidates.forEach(idx => {
    candidateSum += board[idx];
  });
  
  // Cumul des graines totales présentes dans le camp adverse
  let oppCampSum = 0;
  for (let i = oppStart; i <= oppEnd; i++) {
    oppCampSum += board[i];
  }
  
  // RÈGLE DE FAMINE : Il est formellement interdit de vider tout le camp adverse. Si c'est le cas, la capture est annulée.
  if (candidateSum === oppCampSum) {
    return;
  }
  
  // Validation définitive de la capture
  scores[player] += candidateSum;
  candidates.forEach(idx => {
    board[idx] = 0;
  });
}

// --- Interactions de Jeu actives et exécution des coups ---
function handlePitClick(index) {
  initAudio();
  if (gameState.gameOver) return;
  
  const player = gameState.currentPlayer;
  const isSouthCamp = (index >= 0 && index <= 6);
  const isNorthCamp = (index >= 7 && index <= 13);
  
  // Valide que la case sélectionnée appartient au camp du joueur actif
  if (player === 'sud' && !isSouthCamp) return;
  if (player === 'nord' && !isNorthCamp) return;
  if (gameState.board[index] === 0) return;
  
  // Valide le respect de la règle de solidarité
  const legalMoves = getLegalMoves(player);
  if (!legalMoves.includes(index)) {
    logMessage("Coup invalide ! Vous devez respecter la solidarité et nourrir l'adversaire.", "warning");
    return;
  }
  
  // Démarre l'exécution animée du coup
  executeMoveWithAnimation(index);
}

// Gère l'animation de vol des graines et la mise à jour progressive du plateau
async function executeMoveWithAnimation(startIndex) {
  gameState.gameOver = true; // Verrouille temporairement le jeu pendant le déroulement de l'animation
  updateUI();
  
  let board = [...gameState.board];
  let player = gameState.currentPlayer;
  let numSeeds = board[startIndex];
  
  // Réinitialise la fosse de départ
  board[startIndex] = 0;
  renderSeeds(document.getElementById(`pit-${startIndex}`), 0);
  document.getElementById(`badge-${startIndex}`).textContent = 0;
  
  const oppStart = (player === 'sud') ? 7 : 0;
  const oppEnd = (player === 'sud') ? 13 : 6;
  // Sens trigonométrique : première case adverse = 7 (Sud) ou 0 (Nord)
  const firstOppPit = (player === 'sud') ? 7 : 0;
  
  let lastIndex = -1;
  let sowedPositions = []; // Liste chronologique des fosses égrainées pour l'animation
  
  logMessage(`${getPlayerDisplayName(player)} a joué le trou ${startIndex} (${numSeeds} graines).`);
  
  const moveLabel = (startIndex >= 7) ? `N${startIndex - 6}` : `S${startIndex + 1}`;
  if (!gameState.moves) gameState.moves = [];
  gameState.moves.push({
    player: player,
    label: moveLabel
  });
  
  if (numSeeds <= 13) {
    // Sens trigonométrique (anti-horaire) : addition
    let curr = startIndex;
    for (let k = 0; k < numSeeds; k++) {
      curr = (curr + 1) % 14;
      board[curr]++;
      sowedPositions.push({ index: curr, seedsNow: board[curr], type: 'normal' });
    }
    lastIndex = curr;
  } else {
    // Grenier sens trigonométrique
    for (let k = 1; k <= 13; k++) {
      let targetIdx = (startIndex + k) % 14;
      board[targetIdx]++;
      sowedPositions.push({ index: targetIdx, seedsNow: board[targetIdx], type: 'grenier-loop' });
    }
    
    // Reste distribué uniquement chez l'adversaire dans le sens trigonométrique
    let rest = numSeeds - 13;
    let oppPits = (player === 'sud') ? [7, 8, 9, 10, 11, 12, 13] : [0, 1, 2, 3, 4, 5, 6];
    
    for (let k = 0; k < rest; k++) {
      let targetIdx = oppPits[k % 7];
      if (k === rest - 1) {
        if (targetIdx === firstOppPit) {
          // Cas de la dernière graine capturée sur la case protégée
          sowedPositions.push({ index: targetIdx, seedsNow: board[targetIdx], type: 'grenier-protected-capture' });
        } else {
          board[targetIdx]++;
          sowedPositions.push({ index: targetIdx, seedsNow: board[targetIdx], type: 'grenier-rest' });
          lastIndex = targetIdx;
        }
      } else {
        board[targetIdx]++;
        sowedPositions.push({ index: targetIdx, seedsNow: board[targetIdx], type: 'grenier-rest' });
      }
    }
  }
  
  // Animation séquentielle du voyage de chaque graine
  const sourcePitEl = document.getElementById(`pit-${startIndex}`);
  const sourceRect = sourcePitEl.getBoundingClientRect();
  const sourceX = sourceRect.left + sourceRect.width / 2;
  const sourceY = sourceRect.top + sourceRect.height / 2;
  
  for (let step of sowedPositions) {
    await animateSeedFlight(sourceX, sourceY, step.index);
    playSeedSound();
    
    const targetPitEl = document.getElementById(`pit-${step.index}`);
    if (step.type === 'grenier-protected-capture') {
      // Animation visuelle de flash pour la capture de la case protégée
      targetPitEl.classList.add('capturing');
      gameState.scores[player]++;
      document.getElementById(`score-${player}`).textContent = gameState.scores[player];
      logMessage(`Graine de fin de grenier capturée seule sur la case protégée ${step.index}!`, "capture");
      playCaptureSound();
      
      setTimeout(() => {
        targetPitEl.classList.remove('capturing');
      }, 500);
    } else {
      renderSeeds(targetPitEl, step.seedsNow);
      document.getElementById(`badge-${step.index}`).textContent = step.seedsNow;
    }
    
    // Distribution rapide : 180ms d'attente
    await delay(180);
  }
  
  // Validation finale de l'état du plateau en mémoire
  gameState.board = board;
  
  // Calcul et application des captures normales (recherche en sens trigonométrique, donc curr--)
  let captureDone = false;
  if (lastIndex !== -1 && lastIndex >= oppStart && lastIndex <= oppEnd && lastIndex !== firstOppPit) {
    if (gameState.board[lastIndex] >= 2 && gameState.board[lastIndex] <= 4) {
      let candidates = [];
      let curr = lastIndex;
      while (curr >= oppStart) {
        if (gameState.board[curr] >= 2 && gameState.board[curr] <= 4) {
          candidates.push(curr);
          curr--;
        } else {
          break;
        }
      }
      
      let candidateSum = 0;
      candidates.forEach(idx => {
        candidateSum += gameState.board[idx];
      });
      
      let oppCampSum = 0;
      for (let i = oppStart; i <= oppEnd; i++) {
        oppCampSum += gameState.board[i];
      }
      
      // Règle anti-famine
      if (candidateSum === oppCampSum) {
        logMessage("Prise annulée : Il est interdit d'affamer l'adversaire (videz son camp).", "warning");
      } else {
        captureDone = true;
        logMessage(`${getPlayerDisplayName(player)} capture les cases [${candidates.join(', ')}] pour un total de ${candidateSum} graines !`, "capture");
        playCaptureSound();
        
        // Déclenche l'animation de flash de capture sur les fosses cibles
        candidates.forEach(idx => {
          document.getElementById(`pit-${idx}`).classList.add('capturing');
        });
        
        await delay(600);
        
        // Retire définitivement les graines capturées du plateau et met à jour le score
        gameState.scores[player] += candidateSum;
        candidates.forEach(idx => {
          gameState.board[idx] = 0;
          renderSeeds(document.getElementById(`pit-${idx}`), 0);
          document.getElementById(`badge-${idx}`).textContent = 0;
          document.getElementById(`pit-${idx}`).classList.remove('capturing');
        });
      }
    }
  }
  
  // Transition vers le joueur suivant ou fin de partie
  gameState.gameOver = false;
  checkEndGame();
  
  if (!gameState.gameOver) {
    gameState.currentPlayer = (gameState.currentPlayer === 'sud') ? 'nord' : 'sud';
    
    // Si le joueur suivant ne possède plus aucun coup légal, la partie s'achève
    const nextPlayerMoves = getLegalMoves(gameState.currentPlayer);
    if (nextPlayerMoves.length === 0) {
      logMessage(`Le joueur ${getPlayerDisplayName(gameState.currentPlayer)} ne peut effectuer aucun coup légal.`);
      endGameByNoMoves();
    }
  }
  
  saveStateToHistory();
  updateUI();
}

// Fonction utilitaire asynchrone de temporisation
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Anime graphiquement le trajet d'une graine de la case de départ vers le centre de la case d'arrivée
function animateSeedFlight(fromX, fromY, toPitIdx) {
  return new Promise(resolve => {
    const targetPitEl = document.getElementById(`pit-${toPitIdx}`);
    const targetRect = targetPitEl.getBoundingClientRect();
    const toX = targetRect.left + targetRect.width / 2;
    const toY = targetRect.top + targetRect.height / 2;
    
    const flyer = document.createElement('div');
    flyer.className = 'flying-seed';
    flyer.style.left = `${fromX - 7}px`;
    flyer.style.top = `${fromY - 7}px`;
    document.body.appendChild(flyer);
    
    // Force la prise en compte du layout initial avant l'application de la transition
    flyer.offsetWidth;
    
    // Coordonnées d'arrivée et grossissement temporaire
    flyer.style.transform = 'scale(1.2)';
    flyer.style.left = `${toX - 7}px`;
    flyer.style.top = `${toY - 7}px`;
    
    flyer.addEventListener('transitionend', () => {
      flyer.remove();
      resolve();
    });
  });
}

// --- Évaluation des conditions de Fin de Partie ---
function checkEndGame() {
  // 1. Un joueur a-t-il atteint ou dépassé le seuil de victoire de 40 graines ?
  if (gameState.scores.sud >= 40) {
    declareWinner('sud', "Un joueur a capturé au moins 40 graines !");
    return;
  }
  if (gameState.scores.nord >= 40) {
    declareWinner('nord', "Un joueur a capturé au moins 40 graines !");
    return;
  }
  
  // 2. Reste-t-il moins de 10 graines au total sur le plateau ? (Déclenche le ramassage)
  let totalSeedsOnBoard = gameState.board.reduce((a, b) => a + b, 0);
  if (totalSeedsOnBoard < 10) {
    performRamassage("Moins de 10 graines restent sur le plateau.");
    return;
  }
}

// Fin de partie par absence de coups légaux (impossibilité de nourrir)
function endGameByNoMoves() {
  performRamassage("Un joueur n'a plus de coup jouable ou ne peut plus nourrir l'adversaire.");
}

// Récupère toutes les graines restantes dans chaque camp à la fin de la partie
function performRamassage(reason) {
  let sudRemaining = 0;
  for (let i = 0; i <= 6; i++) {
    sudRemaining += gameState.board[i];
    gameState.board[i] = 0;
  }
  
  let nordRemaining = 0;
  for (let i = 7; i <= 13; i++) {
    nordRemaining += gameState.board[i];
    gameState.board[i] = 0;
  }
  
  gameState.scores.sud += sudRemaining;
  gameState.scores.nord += nordRemaining;
  
  logMessage(`Ramassage final : Nord récupère ${sudRemaining} graines, Sud récupère ${nordRemaining} graines.`, "system");
  
  let winner = null;
  if (gameState.scores.sud > gameState.scores.nord) winner = 'sud';
  else if (gameState.scores.nord > gameState.scores.sud) winner = 'nord';
  
  declareWinner(winner, reason);
}

// Affiche l'écran de fin de partie et configure le titre de la modale en fonction du scénario (Victoire, Match Nul, Abandon)
function declareWinner(winner, reason) {
  gameState.gameOver = true;
  gameState.winner = winner;
  gameState.endReason = reason;

  const winnerNameEl  = document.getElementById('winner-name');
  const labelEl       = document.getElementById('game-over-label');
  const trophyEl      = document.getElementById('game-over-trophy');
  const reasonEl      = document.getElementById('end-reason');

  const isAbandon = reason && reason.toLowerCase().includes('abandon');
  const isDraw    = !winner;

  // Personnalisation du style et du texte du titre de la modale
  if (isAbandon) {
    labelEl.textContent = 'Abandon';
    labelEl.className   = 'game-over-label abandon';
    trophyEl.className  = 'game-over-trophy abandon';
  } else if (isDraw) {
    labelEl.textContent = 'Match Nul';
    labelEl.className   = 'game-over-label draw';
    trophyEl.className  = 'game-over-trophy draw';
  } else {
    labelEl.textContent = 'Victoire';
    labelEl.className   = 'game-over-label';
    trophyEl.className  = 'game-over-trophy';
  }

  // Affichage du nom du gagnant
  if (winner) {
    const displayName = getPlayerDisplayName(winner);
    winnerNameEl.textContent = isAbandon
      ? `${displayName} remporte la partie`
      : `${displayName} gagne !`;
    logMessage(`PARTIE TERMINÉE : Victoire de ${displayName} !`, "system");
  } else {
    winnerNameEl.textContent = "Match Nul";
    logMessage("PARTIE TERMINÉE : Match nul !", "system");
  }

  // Détail de la raison affichée sous le titre principal
  if (reasonEl) {
    if (isAbandon) {
      const loserName = getPlayerDisplayName(winner === 'sud' ? 'nord' : 'sud');
      reasonEl.textContent = `${loserName} a abandonné la partie`;
    } else {
      reasonEl.textContent = reason || '';
    }
  }

  // Renseignement des scores finaux de la modale
  document.getElementById('final-score-sud').textContent  = gameState.scores.sud;
  document.getElementById('final-score-nord').textContent = gameState.scores.nord;

  // Ouverture différée de la modale pour laisser l'animation de capture se terminer
  setTimeout(() => {
    document.getElementById('game-over-modal').classList.add('open');
  }, 600);
}
