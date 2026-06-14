// Contrôleur de jeu pour la version distante de Songho (Ajax + PHP)
// Ce script gère les interactions réseau en temps réel, l'état de la salle d'attente (lobby),
// l'envoi et la réception des coups via l'API PHP, ainsi que le rendu visuel animé.

let gameId = '';
let myRole = 'spectator'; // Rôle du joueur actuel : 'sud', 'nord' ou 'spectator'
let playerId = ''; // Jeton unique identifiant cette session de navigateur
let myUsername = '';
let pollInterval = null; // Identifiant de l'intervalle pour l'interrogation périodique (polling)
let lastServerState = null; // Stocke le dernier état du jeu reçu du serveur
let isAnimating = false; // Indicateur booléen verrouillant les mises à jour d'état durant une animation

// Contexte audio Web Audio API pour la synthèse locale d'effets sonores
let audioCtx = null;
let mainGainNode = null;
let isMuted = false;

// --- Initialisation ---
// S'exécute automatiquement après le chargement complet de la page DOM
document.addEventListener('DOMContentLoaded', () => {
  // Récupère ou génère un identifiant unique de joueur pour la session actuelle
  if (!sessionStorage.getItem('songho_player_id')) {
    sessionStorage.setItem('songho_player_id', 'p_' + Math.random().toString(36).substr(2, 9));
  }
  playerId = sessionStorage.getItem('songho_player_id');

  // Récupère ou génère un pseudonyme aléatoire pour le joueur
  let savedUsername = localStorage.getItem('songho_username');
  if (!savedUsername) {
    savedUsername = 'Joueur_' + Math.random().toString(36).substring(2, 6).toUpperCase();
    localStorage.setItem('songho_username', savedUsername);
  }
  myUsername = savedUsername;

  initBoardUI();
  setupLobbyEvents();
  setupGameEvents();
  updateMuteIcon();

  // Bouton Mute
  const btnMute = document.getElementById('btn-mute-toggle');
  if (btnMute) {
    btnMute.addEventListener('click', toggleMute);
  }

  // Démarre l'envoi périodique des battements de cœur (Wifi Matchmaking)
  sendHeartbeat();
  setInterval(sendHeartbeat, 3000);
});

// Initialise le contexte audio lors de la première interaction (contrainte navigateur)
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

// Produit un son synthétique de clic de bois lorsqu'une graine est déposée dans une fosse
function playSeedSound() {
  initAudio(); // Assure la réactivation du contexte si nécessaire
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(mainGainNode);

  // Configuration des paramètres du son (simule la résonance chaleureuse du bois)
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(450, audioCtx.currentTime); // Fréquence de départ légèrement plus grave (450 Hz)
  osc.frequency.exponentialRampToValueAtTime(120, audioCtx.currentTime + 0.05); // Descente rapide
  
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(400, audioCtx.currentTime);
  filter.Q.setValueAtTime(1.5, audioCtx.currentTime);
  
  // Enveloppe d'amplitude réduite à 0.35 pour un rendu beaucoup plus doux et professionnel
  gain.gain.setValueAtTime(0.35, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.005, audioCtx.currentTime + 0.06);

  osc.start();
  osc.stop(audioCtx.currentTime + 0.06);
}

// Produit un son mélodieux lors de la capture de graines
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

// Génération dynamique des fosses (trous) dans le document HTML (DOM)
function initBoardUI() {
  const rowNorth = document.getElementById('row-north');
  const rowSouth = document.getElementById('row-south');

  rowNorth.innerHTML = '';
  rowSouth.innerHTML = '';

  // Rangée Nord : indices 7 à 13 (générés de gauche à droite visuellement, étiquetés N1 à N7)
  for (let i = 7; i <= 13; i++) {
    rowNorth.appendChild(createPitDOM(i));
  }

  // Rangée Sud : indices 6 à 0 (générés visuellement de droite à gauche, étiquetés S7 à S1)
  for (let i = 6; i >= 0; i--) {
    rowSouth.appendChild(createPitDOM(i));
  }
}

// Crée l'élément DOM d'une fosse avec son badge numérique et son étiquette textuelle
function createPitDOM(index) {
  const container = document.createElement('div');
  container.className = 'pit-container';
  container.dataset.index = index;

  const pit = document.createElement('div');
  pit.className = 'pit';
  pit.id = `pit-${index}`;
  pit.addEventListener('click', () => handlePitClick(index));

  // Ajoute la classe CSS protégée pour les premières fosses adverses
  if (index === 0 || index === 7) {
    pit.classList.add('protected');
  }

  const badge = document.createElement('div');
  badge.className = 'seed-count-badge';
  badge.id = `badge-${index}`;
  badge.textContent = '0';

  // Crée l'étiquette sous la fosse (ex: N1-N7 pour le Nord, S1-S7 pour le Sud)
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

// --- Échanges Réseau (Battements de cœur) ---
// Signale périodiquement la présence du joueur actif sur le réseau local et récupère la liste des autres joueurs en ligne
async function sendHeartbeat() {
  try {
    const response = await fetch(`api.php?action=heartbeat&player_id=${encodeURIComponent(playerId)}&username=${encodeURIComponent(myUsername)}&game_id=${encodeURIComponent(gameId)}`);
    if (response.ok) {
      const res = await response.json();
      if (res.players) {
        renderOnlinePlayers(res.players);
      }
    }
  } catch (err) {
    console.error("Erreur lors de l'envoi du battement de cœur réseau :", err);
  }
}

// Affiche la liste des autres joueurs connectés au réseau local dans les différents écrans
function renderOnlinePlayers(players) {
  const lobbyBody = document.getElementById('online-list-body');
  const lobbyCount = document.getElementById('online-count');
  const createBody = document.getElementById('online-list-body-create');
  const createCount = document.getElementById('online-count-create');
  const navCount = document.getElementById('nav-online-count');

  // Filtre pour exclure le joueur actuel de la liste affichée
  const others = players.filter(p => p.playerId !== playerId);

  if (lobbyCount) lobbyCount.textContent = others.length;
  if (createCount) createCount.textContent = others.length;
  if (navCount) navCount.textContent = others.length;

  const emptyHTML = `
    <div class="online-list-empty">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
        <circle cx="9" cy="7" r="4"/>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>
      Aucun autre joueur en ligne pour le moment.
    </div>`;

  const buildHTML = (allowJoin) => {
    if (others.length === 0) return emptyHTML;
    return others.map(p => {
      const inGame = !!p.game_id;
      const dotColor = inGame ? 'var(--accent-blue)' : 'var(--green)';
      const status = inGame ? `Salon : ${p.game_id}` : 'En ligne';
      const joinBtn = (allowJoin && inGame)
        ? `<button class="player-row-join" onclick="directJoinRoom('${p.game_id}')">Rejoindre →</button>`
        : '';
      return `
        <div class="player-row">
          <div class="player-row-dot" style="background:${dotColor};"></div>
          <span class="player-row-name">${p.username}</span>
          <span class="player-row-status">${status}</span>
          ${joinBtn}
        </div>`;
    }).join('');
  };

  if (lobbyBody) lobbyBody.innerHTML = buildHTML(true);
  if (createBody) createBody.innerHTML = buildHTML(false);
}

// Raccourci pour rejoindre directement une partie depuis la liste des joueurs
window.directJoinRoom = async (code) => {
  gameId = code;
  initAudio();
  sendHeartbeat();
  // On essaie d'enregistrer le joueur en tant que joueur Sud
  const ok = await registerRole('sud');
  if (ok) {
    enterGameArena('sud');
  } else {
    // Si la place de joueur actif est déjà occupée, on se connecte comme simple spectateur
    myRole = 'spectator';
    enterGameArena('spectator');
  }
};

// --- Logique du Salon de Matchmaking (Lobby) ---
function setupLobbyEvents() {
  // Création d'une nouvelle salle d'attente (le créateur devient automatiquement joueur Nord)
  document.getElementById('btn-create-room').addEventListener('click', async () => {
    initAudio();
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    gameId = code;
    document.getElementById('generated-code').textContent = code;
    setLobbyStatus('wait');
    window.showScreen('create');
    sendHeartbeat();
    const ok = await registerRole('nord');
    if (!ok) { window.showScreen('lobby'); return; }
    if (pollInterval) clearInterval(pollInterval);
    pollInterval = setInterval(pollLobby, 1500); // Interrogation régulière pour détecter l'arrivée du deuxième joueur
  });

  // Liaison pour l'affichage de l'écran de saisie de code
  document.getElementById('btn-join-room').addEventListener('click', () => {
    initAudio();
    window.showScreen('join');
  });

  // Validation de la tentative de connexion par code (le rejoignant devient joueur Sud)
  document.getElementById('btn-confirm-join').addEventListener('click', async () => {
    const code = document.getElementById('join-code').value.trim().toUpperCase();
    if (!code) return;
    gameId = code;
    initAudio();
    sendHeartbeat();
    const ok = await registerRole('sud');
    if (ok) enterGameArena('sud');
  });

  document.getElementById('back-from-create').addEventListener('click', e => {
    e.preventDefault(); quitRoom();
  });
  document.getElementById('back-from-join').addEventListener('click', e => {
    e.preventDefault(); window.showScreen('lobby');
  });
}

// Modifie l'indicateur textuel et de couleur concernant l'attente d'adversaire dans le salon
function setLobbyStatus(mode, name) {
  const dot = document.getElementById('lobby-status-dot');
  const text = document.getElementById('lobby-status-text');
  if (!dot || !text) return;
  if (mode === 'wait') {
    dot.style.background = 'var(--accent-blue)';
    text.textContent = "En attente d'un adversaire...";
  } else if (mode === 'found') {
    dot.style.background = 'var(--green)';
    text.textContent = (name || 'Un adversaire') + ' a rejoint — démarrage...';
  }
}

// Fonction d'attente active du salon : redirige automatiquement vers l'arène dès que 2 joueurs sont prêts
function pollLobby() {
  fetchState().then(state => {
    if (!state) return;
    if (state.players.sud && state.players.nord) {
      clearInterval(pollInterval);
      const opp = myRole === 'nord' ? 'sud' : 'nord';
      const oppName = state.player_names && state.player_names[opp] ? state.player_names[opp] : null;
      setLobbyStatus('found', oppName);
      setTimeout(() => enterGameArena(myRole), 600);
    }
  });
}

// Lie les boutons d'action au sein de l'arène de jeu
function setupGameEvents() {
  document.getElementById('btn-quit').addEventListener('click', quitRoom);
  document.getElementById('btn-restart').addEventListener('click', () => {
    if (confirm('Voulez-vous vraiment réinitialiser la partie pour tous les joueurs ?')) {
      sendRestartRequest();
    }
  });
}

// Enregistre et affiche des messages système ou de jeu dans la console virtuelle
function logMessage(msg, type = 'default') {
  const consoleEl = document.getElementById('log-console');
  if (!consoleEl) return;
  const entry = document.createElement('div');
  entry.className = `log-entry ${type}`;
  entry.textContent = msg;
  consoleEl.appendChild(entry);
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

// --- Requêtes AJAX (Communications Serveur PHP) ---

// Récupère l'état complet du jeu depuis le serveur PHP
async function fetchState() {
  try {
    const response = await fetch(`api.php?action=get_state&game_id=${encodeURIComponent(gameId)}`);
    if (!response.ok) throw new Error("Erreur serveur");
    return await response.json();
  } catch (err) {
    console.error(err);
    logMessage("Erreur de connexion au serveur PHP.", "warning");
    return null;
  }
}

// Tente de réserver un rôle actif (Nord ou Sud) dans la partie sur le serveur
async function registerRole(role) {
  try {
    const response = await fetch(`api.php?action=register_player&game_id=${encodeURIComponent(gameId)}&role=${role}&player_id=${playerId}&username=${encodeURIComponent(myUsername)}`);
    const res = await response.json();
    if (res.success) {
      myRole = role;
      return true;
    } else {
      alert('Impossible de rejoindre : ' + (res.error || 'Rôle déjà pris.'));
      return false;
    }
  } catch (err) {
    console.error(err);
    alert("Erreur de connexion au serveur.");
    return false;
  }
}

// Libère le rôle actuellement occupé par l'utilisateur lors d'un départ ou d'une déconnexion
async function releaseCurrentRole() {
  if (myRole === 'spectator') return;
  try {
    const response = await fetch(`api.php?action=leave_role&game_id=${encodeURIComponent(gameId)}&role=${myRole}&player_id=${playerId}`);
    const res = await response.json();
    if (res.success) {
      myRole = 'spectator';
      fetchState().then(state => {
        if (state) updateLobbyStatus(state);
      });
    }
  } catch (err) {
    console.error("Erreur lors de la libération du rôle :", err);
  }
}

// Configure l'affichage du rôle de l'utilisateur et bascule vers l'arène de jeu active
function enterGameArena(role) {
  myRole = role;
  const el = document.getElementById('my-role-display');
  if (el) el.textContent = role === 'sud' ? 'Joueur Sud' : role === 'nord' ? 'Joueur Nord' : 'Spectateur';
  window.showScreen('game');
  logMessage(`Entrée dans l'arène en tant que : ${myRole.toUpperCase()}`, 'system');
  if (pollInterval) clearInterval(pollInterval);
  pollInterval = setInterval(pollGameRoom, 500); // Démarre l'interrogation rapide en jeu
  pollGameRoom();
}

// Quitte la salle actuelle et réinitialise l'interface vers l'écran d'accueil
async function quitRoom() {
  if (myRole !== 'spectator') await releaseCurrentRole();
  if (pollInterval) clearInterval(pollInterval);
  gameId = '';
  myRole = 'spectator';
  lastServerState = null;
  window.showScreen('lobby');
  const c = document.getElementById('log-console');
  if (c) c.innerHTML = '<div class="log-entry system">Déconnecté.</div>';
}

// Envoie une commande de réinitialisation complète de la partie au serveur
async function sendRestartRequest() {
  try {
    const response = await fetch(`api.php?action=restart&game_id=${encodeURIComponent(gameId)}`);
    const state = await response.json();
    logMessage("Partie réinitialisée par le serveur.", "system");
    syncWithServerState(state);
  } catch (err) {
    console.error(err);
  }
}

// Interroge périodiquement le serveur pour maintenir le plateau synchronisé entre les joueurs
async function pollGameRoom() {
  if (isAnimating) return; // Interdiction d'écraser l'état pendant le déroulement d'une animation

  const state = await fetchState();
  if (!state) return;

  // Premier chargement de l'état de la partie
  if (!lastServerState) {
    syncWithServerState(state);
    return;
  }

  // Analyse si un nouveau mouvement a été enregistré côté serveur
  const serverLastMove = state.lastMove;
  const clientLastMove = lastServerState.lastMove;

  const hasNewMove = serverLastMove &&
    (!clientLastMove ||
      clientLastMove.player !== serverLastMove.player ||
      clientLastMove.pit !== serverLastMove.pit);

  if (hasNewMove) {
    isAnimating = true;

    // Rétablit le plateau à l'état précédant immédiatement le coup pour que l'animation démarre correctement
    syncUI(lastServerState);

    // Lance l'animation de déplacement
    await executeMoveAnimation(serverLastMove.pit, serverLastMove.player);

    isAnimating = false;
  }

  // Synchronise définitivement l'état local avec l'état serveur
  syncWithServerState(state);
}

// Gère la synchronisation de l'état global et l'affichage des informations de fin de partie
function syncWithServerState(state) {
  lastServerState = state;
  syncUI(state);

  // Traitement spécifique de l'affichage de fin de partie
  if (state.gameOver) {
    const winnerNameEl = document.getElementById('winner-name');
    const labelEl = document.getElementById('game-over-label');
    const trophyEl = document.getElementById('game-over-trophy');
    const reasonEl = document.getElementById('end-reason');

    const isAbandon = state.endReason && state.endReason.toLowerCase().includes('abandon');
    const isDraw = state.winner === 'draw' || !state.winner;

    // Adapte le titre et les couleurs de la modale en fonction du résultat
    if (isAbandon) {
      labelEl.textContent = 'Abandon';
      labelEl.className = 'game-over-label abandon';
      trophyEl.className = 'game-over-trophy abandon';
    } else if (isDraw) {
      labelEl.textContent = 'Match Nul';
      labelEl.className = 'game-over-label draw';
      trophyEl.className = 'game-over-trophy draw';
    } else {
      if (myRole === 'sud' || myRole === 'nord') {
        if (state.winner === myRole) {
          labelEl.textContent = 'Victoire';
          labelEl.className = 'game-over-label';
          trophyEl.className = 'game-over-trophy';
        } else {
          labelEl.textContent = 'Défaite';
          labelEl.className = 'game-over-label defeat';
          trophyEl.className = 'game-over-trophy defeat';
        }
      } else {
        labelEl.textContent = 'Fin de partie';
        labelEl.className = 'game-over-label';
        trophyEl.className = 'game-over-trophy';
      }
    }

    // Adapte l'affichage textuel du vainqueur
    if (state.winner && state.winner !== 'draw') {
      if (state.winner === myRole) {
        winnerNameEl.textContent = isAbandon
          ? "Victoire par abandon"
          : "Vous avez gagné !";
      } else {
        const displayName = state.winner === 'sud' ? 'Joueur Sud' : 'Joueur Nord';
        if (myRole === 'sud' || myRole === 'nord') {
          winnerNameEl.textContent = isAbandon
            ? `${displayName} gagne par abandon`
            : `${displayName} gagne !`;
        } else {
          winnerNameEl.textContent = isAbandon
            ? `${displayName} remporte la partie`
            : `${displayName} gagne !`;
        }
      }
    } else {
      winnerNameEl.textContent = "Match Nul";
    }

    // Affiche la raison textuelle sous le titre
    if (reasonEl) {
      if (isAbandon) {
        if (myRole === 'sud' || myRole === 'nord') {
          if (state.winner === myRole) {
            reasonEl.textContent = "Votre adversaire a abandonné la partie";
          } else {
            reasonEl.textContent = "Vous avez abandonné la partie";
          }
        } else {
          const loserName = state.winner === 'sud' ? 'Joueur Nord' : 'Joueur Sud';
          reasonEl.textContent = `${loserName} a abandonné la partie`;
        }
      } else {
        reasonEl.textContent = state.endReason || '';
      }
    }

    document.getElementById('final-score-nord').textContent = state.scores.nord;
    document.getElementById('final-score-sud').textContent = state.scores.sud;

    document.getElementById('game-over-modal').classList.add('open');
  }
}

// Met à jour tous les éléments graphiques de l'UI avec l'état fourni
function syncUI(state) {
  // Affiche les étiquettes de rôle en précisant le camp occupé localement
  const nordLabel = myRole === 'nord' ? 'Nord (Moi)' : 'Nord';
  const sudLabel = myRole === 'sud' ? 'Sud (Moi)' : 'Sud';
  document.getElementById('name-nord').textContent = nordLabel;
  document.getElementById('name-sud').textContent = sudLabel;

  // Affiche le joueur dont c'est le tour
  const turnEl = document.getElementById('turn-player-name');
  if (turnEl) turnEl.textContent = state.currentPlayer === 'nord' ? 'Nord' : 'Sud';

  // Surbrillance du panneau de score actif
  document.getElementById('panel-sud').className = `score-player right ${state.currentPlayer === 'sud' ? 'active' : ''}`;
  document.getElementById('panel-nord').className = `score-player left  ${state.currentPlayer === 'nord' ? 'active' : ''}`;

  // Renseignement visuel des scores dans les indicateurs circulaires
  document.getElementById('circle-nord').textContent = state.scores.nord;
  document.getElementById('circle-sud').textContent = state.scores.sud;

  const legalMoves = getLegalMoves(state.board, state.currentPlayer);

  // Rendu graphique et configuration de chaque fosse
  for (let i = 0; i < 14; i++) {
    const pitEl = document.getElementById(`pit-${i}`);
    const badgeEl = document.getElementById(`badge-${i}`);
    const count = state.board[i];

    badgeEl.textContent = count;

    const isMyCamp = (myRole === 'sud' && i >= 0 && i <= 6) ||
      (myRole === 'nord' && i >= 7 && i <= 13);
    const isCurrentTurn = (state.currentPlayer === myRole);
    const isPlayable = isMyCamp && isCurrentTurn && count > 0 && legalMoves.includes(i) && !state.gameOver;

    pitEl.className = 'pit';
    if (isPlayable) pitEl.classList.add('playable');
    else pitEl.classList.add('disabled');

    if (count > 13) pitEl.classList.add('grenier');
    if (i === 0 || i === 7) pitEl.classList.add('protected');

    renderSeeds(pitEl, count);
  }

  // Rendu graphique des graines capturées dans les espaces centraux
  renderStore('groove-left', state.scores.nord);
  renderStore('groove-right', state.scores.sud);

  // Exécution du hook de mise à jour de l'historique des coups
  if (typeof window.onMovesUpdated === 'function' && state.moves) {
    window.onMovesUpdated(state.moves);
  }
}

// Rendu des graines gagnées (scores) dans les réceptacles centraux (grooves)
function renderStore(grooveId, score) {
  const grooveEl = document.getElementById(grooveId);
  if (!grooveEl) return;

  grooveEl.innerHTML = '';

  if (score > 0) {
    const badge = document.createElement('div');
    badge.className = 'store-badge';
    badge.textContent = score;
    grooveEl.appendChild(badge);

    const maxSeeds = Math.min(score, 8);
    for (let i = 0; i < maxSeeds; i++) {
      const seed = document.createElement('div');
      seed.className = 'seed';

      const isLeft = i % 2 === 0;
      const xOffset = isLeft ? -20 - (Math.floor(i / 2) * 8) : 20 + (Math.floor(i / 2) * 8);
      const yOffset = (Math.random() - 0.5) * 8;

      seed.style.left = `calc(50% - 6px + ${xOffset}px)`;
      seed.style.top = `calc(50% - 6px + ${yOffset}px)`;
      seed.style.transform = `rotate(${Math.random() * 360}deg)`;

      grooveEl.appendChild(seed);
    }
  }
}

// Dessine géométriquement les graines sous forme de grappes au sein des fosses
function renderSeeds(pitEl, count) {
  const existingSeeds = pitEl.querySelectorAll('.seed');
  existingSeeds.forEach(s => s.remove());

  const maxSeedsToRender = Math.min(count, 15);
  for (let i = 0; i < maxSeedsToRender; i++) {
    const seed = document.createElement('div');
    seed.className = 'seed';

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

// --- Calcul local des coups légaux pour la mise en valeur de l'UI ---
function getLegalMoves(board, player) {
  const startIdx = (player === 'sud') ? 0 : 7;
  const endIdx = (player === 'sud') ? 6 : 13;
  const oppStartIdx = (player === 'sud') ? 7 : 0;
  const oppEndIdx = (player === 'sud') ? 13 : 6;

  let playablePits = [];
  for (let i = startIdx; i <= endIdx; i++) {
    if (board[i] > 0) playablePits.push(i);
  }

  let oppEmpty = true;
  for (let i = oppStartIdx; i <= oppEndIdx; i++) {
    if (board[i] > 0) {
      oppEmpty = false;
      break;
    }
  }

  if (!oppEmpty) return playablePits;

  // Solidarité : simulation pour repérer les coups qui nourrissent l'adversaire
  let movesFeedingOpp = [];
  for (let pit of playablePits) {
    const simBoard = simulateMove(board, player, pit);
    let oppSeeds = 0;
    for (let i = oppStartIdx; i <= oppEndIdx; i++) {
      oppSeeds += simBoard[i];
    }
    movesFeedingOpp.push({ pit: pit, seedsGiven: oppSeeds });
  }

  let priority = movesFeedingOpp.filter(m => m.seedsGiven >= 7);
  if (priority.length > 0) return priority.map(m => m.pit);

  let maxGiven = -1;
  movesFeedingOpp.forEach(m => {
    if (m.seedsGiven > maxGiven) maxGiven = m.seedsGiven;
  });

  if (maxGiven > 0) {
    return movesFeedingOpp.filter(m => m.seedsGiven === maxGiven).map(m => m.pit);
  }
  return [];
}

// Simule localement le plateau résultant d'un coup
function simulateMove(board, player, startIndex) {
  let simBoard = [...board];
  let numSeeds = simBoard[startIndex];
  simBoard[startIndex] = 0;

  if (numSeeds <= 13) {
    // Sens trigonométrique (anti-horaire) : on ajoute 1 au lieu de soustraire 1
    let curr = startIndex;
    for (let k = 0; k < numSeeds; k++) {
      curr = (curr + 1) % 14;
      simBoard[curr]++;
    }
  } else {
    // Grenier sens trigonométrique : tour complet dans le sens anti-horaire
    for (let k = 1; k <= 13; k++) {
      simBoard[(startIndex + k) % 14]++;
    }
    let rest = numSeeds - 13;
    // Ordre trigonométrique dans le camp adverse (entrée par 7 pour Sud, par 0 pour Nord)
    let oppPits = (player === 'sud') ? [7, 8, 9, 10, 11, 12, 13] : [0, 1, 2, 3, 4, 5, 6];
    for (let k = 0; k < rest; k++) {
      let targetIdx = oppPits[k % 7];
      simBoard[targetIdx]++;
    }
  }
  return simBoard;
}

// --- Interactions de Jeu du Joueur actif ---
async function handlePitClick(index) {
  if (myRole === 'spectator') return;
  if (isAnimating) return;
  if (!lastServerState || lastServerState.gameOver) return;
  if (lastServerState.currentPlayer !== myRole) return;

  const isSouthCamp = (index >= 0 && index <= 6);
  const isNorthCamp = (index >= 7 && index <= 13);
  if (myRole === 'sud' && !isSouthCamp) return;
  if (myRole === 'nord' && !isNorthCamp) return;
  if (lastServerState.board[index] === 0) return;

  const legalMoves = getLegalMoves(lastServerState.board, myRole);
  if (!legalMoves.includes(index)) {
    logMessage("Coup invalide. Respectez la solidarité !", "warning");
    return;
  }

  // Envoie le coup validé au serveur PHP
  sendMoveToServer(index);
}

// Transmet le coup joué au serveur PHP via une requête POST AJAX
async function sendMoveToServer(pitIndex) {
  isAnimating = true;

  // Démarre parallèlement la requête réseau pour réduire la latence ressentie
  const formData = new FormData();
  formData.append('player', myRole);
  formData.append('pit', pitIndex);
  formData.append('player_id', playerId);

  const networkPromise = fetch(`api.php?action=play_move&game_id=${encodeURIComponent(gameId)}`, {
    method: 'POST',
    body: formData
  }).then(res => res.json()).catch(err => {
    console.error(err);
    return { error: 'Erreur de communication réseau' };
  });

  // Mise à jour optimiste immédiate : anime le coup sur l'UI locale
  await executeMoveAnimation(pitIndex, myRole);

  try {
    const newState = await networkPromise;
    if (newState.error) {
      logMessage("Erreur: " + newState.error, "warning");
      const freshState = await fetchState();
      if (freshState) syncWithServerState(freshState);
    } else {
      syncWithServerState(newState);
    }
  } catch (err) {
    console.error(err);
    logMessage("Erreur d'envoi du coup au serveur.", "warning");
  } finally {
    isAnimating = false;
  }
}

// --- Animation Graphique du Coup ---
async function executeMoveAnimation(startIndex, player) {
  let board = [...lastServerState.board];
  let numSeeds = board[startIndex];

  board[startIndex] = 0;
  renderSeeds(document.getElementById(`pit-${startIndex}`), 0);
  document.getElementById(`badge-${startIndex}`).textContent = 0;

  let sowedPositions = [];
  const oppStart = (player === 'sud') ? 7 : 0;
  const oppEnd = (player === 'sud') ? 13 : 6;
  // Sens trigonométrique : la première case adverse rencontrée est 7 (pour Sud) ou 0 (pour Nord)
  const firstOppPit = (player === 'sud') ? 7 : 0;
  let lastIndex = -1;

  logMessage(`${player.toUpperCase()} a joué le trou ${startIndex} (${numSeeds} graines).`);

  if (numSeeds <= 13) {
    // Sens trigonométrique (anti-horaire) : addition au lieu de soustraction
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
    let rest = numSeeds - 13;
    // Ordre trigonométrique : entrée dans le camp adverse depuis 7 (Sud) ou 0 (Nord)
    let oppPits = (player === 'sud') ? [7, 8, 9, 10, 11, 12, 13] : [0, 1, 2, 3, 4, 5, 6];
    for (let k = 0; k < rest; k++) {
      let targetIdx = oppPits[k % 7];
      if (k === rest - 1) {
        if (targetIdx === firstOppPit) {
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

  const sourcePitEl = document.getElementById(`pit-${startIndex}`);
  const sourceRect = sourcePitEl.getBoundingClientRect();
  const sourceX = sourceRect.left + sourceRect.width / 2;
  const sourceY = sourceRect.top + sourceRect.height / 2;

  for (let step of sowedPositions) {
    await animateSeedFlight(sourceX, sourceY, step.index);
    playSeedSound();

    const targetPitEl = document.getElementById(`pit-${step.index}`);
    if (step.type === 'grenier-protected-capture') {
      targetPitEl.classList.add('capturing');
      logMessage(`Graine de fin de grenier capturée seule sur la case protégée ${step.index}!`, "capture");
      playCaptureSound();
      setTimeout(() => targetPitEl.classList.remove('capturing'), 500);
    } else {
      renderSeeds(targetPitEl, step.seedsNow);
      document.getElementById(`badge-${step.index}`).textContent = step.seedsNow;
    }
    // Distribution rapide : 180ms entre chaque graine
    await delay(180);
  }
}

// Fonction utilitaire de pause temporelle
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Anime graphiquement le déplacement d'une graine dans le plateau
function animateSeedFlight(fromX, fromY, toPitIdx) {
  return new Promise(resolve => {
    const targetPitEl = document.getElementById(`pit-${toPitIdx}`);
    if (!targetPitEl) { resolve(); return; }
    const targetRect = targetPitEl.getBoundingClientRect();
    const toX = targetRect.left + targetRect.width / 2;
    const toY = targetRect.top + targetRect.height / 2;

    const flyer = document.createElement('div');
    flyer.className = 'flying-seed';
    flyer.style.left = `${fromX - 7}px`;
    flyer.style.top = `${fromY - 7}px`;
    document.body.appendChild(flyer);

    flyer.offsetWidth; // Force le recalcul du layout initial

    flyer.style.transform = 'scale(1.2)';
    flyer.style.left = `${toX - 7}px`;
    flyer.style.top = `${toY - 7}px`;

    flyer.addEventListener('transitionend', () => {
      flyer.remove();
      resolve();
    });
  });
}

// Transmet une demande de déclaration d'abandon volontaire au serveur PHP
async function sendAbandonRequest() {
  try {
    const formData = new FormData();
    formData.append('player', myRole);
    formData.append('player_id', playerId);

    const response = await fetch(`api.php?action=abandon&game_id=${encodeURIComponent(gameId)}`, {
      method: 'POST',
      body: formData
    });

    const newState = await response.json();
    if (newState.error) {
      logMessage("Erreur d'abandon : " + newState.error, "warning");
    } else {
      syncWithServerState(newState);
    }
  } catch (err) {
    console.error(err);
    logMessage("Erreur lors de la communication de l'abandon au serveur.", "warning");
  }
}
