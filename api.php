<?php
// API PHP pour le jeu de Songho - Version Distante
// Ce script gère les requêtes AJAX provenant des clients pour synchroniser l'état du jeu en réseau local.
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Dossier servant à stocker les fichiers JSON contenant l'état des parties
$storageDir = __DIR__ . '/games';
if (!file_exists($storageDir)) {
    mkdir($storageDir, 0777, true);
}

// Extraction et assainissement des paramètres de la requête HTTP
$action = isset($_GET['action']) ? $_GET['action'] : '';
$gameId = isset($_GET['game_id']) ? preg_replace('/[^a-zA-Z0-9_-]/', '', $_GET['game_id']) : 'default';
$filepath = $storageDir . '/' . $gameId . '.json';

if ($action !== 'heartbeat' && empty($gameId)) {
    echo json_encode(['error' => 'ID de partie manquant ou invalide.']);
    exit;
}

// Fonction utilitaire : charge l'état de la partie à partir du fichier JSON correspondant
function loadGameState($filepath) {
    $default = [
        'board' => array_fill(0, 14, 5), // MODIFIÉ : 5 graines par fosse par défaut
        'scores' => ['sud' => 0, 'nord' => 0],
        'currentPlayer' => 'sud',
        'gameOver' => false,
        'winner' => null,
        'endReason' => '',
        'lastMove' => null, // Stocke les informations du dernier coup { player, pit }
        'moves' => [],      // Historique complet de la liste des coups joués
        'players' => ['sud' => null, 'nord' => null],
        'player_names' => ['sud' => null, 'nord' => null],
        'lastUpdated' => time()
    ];
    if (file_exists($filepath)) {
        $data = json_decode(file_get_contents($filepath), true);
        if ($data) {
            $merged = array_merge($default, $data);
            // S'assure que la liste des coups joués reste toujours un tableau exploitable
            if (!isset($merged['moves']) || !is_array($merged['moves'])) {
                $merged['moves'] = [];
            }
            return $merged;
        }
    }
    return $default;
}

// Fonction utilitaire : enregistre l'état actuel dans le fichier JSON de la partie
function saveGameState($filepath, $state) {
    $state['lastUpdated'] = time();
    file_put_contents($filepath, json_encode($state, JSON_PRETTY_PRINT));
}

// --- Fonctions de Logique de Jeu (équivalent PHP du moteur JS local) ---

// Calcule les coups légaux en respectant la règle de solidarité
function getLegalMoves($board, $player) {
    $startIdx = ($player === 'sud') ? 0 : 7;
    $endIdx = ($player === 'sud') ? 6 : 13;
    $oppStartIdx = ($player === 'sud') ? 7 : 0;
    $oppEndIdx = ($player === 'sud') ? 13 : 6;
    
    // Liste des fosses non vides du joueur
    $playablePits = [];
    for ($i = $startIdx; $i <= $endIdx; $i++) {
        if ($board[$i] > 0) {
            $playablePits[] = $i;
        }
    }
    
    // Vérifie si le camp de l'adversaire est vide de graines
    $oppEmpty = true;
    for ($i = $oppStartIdx; $i <= $oppEndIdx; $i++) {
        if ($board[$i] > 0) {
            $oppEmpty = false;
            break;
        }
    }
    
    if (!$oppEmpty) {
        return $playablePits; // Règle normale : toutes les cases contenant des graines sont jouables
    }
    
    // Règle de solidarité : obligation de nourrir l'adversaire
    $movesFeedingOpp = [];
    foreach ($playablePits as $pit) {
        $sim = simulateMove($board, $player, $pit);
        $oppSeeds = 0;
        for ($i = $oppStartIdx; $i <= $oppEndIdx; $i++) {
            $oppSeeds += $sim['board'][$i];
        }
        $movesFeedingOpp[] = ['pit' => $pit, 'seedsGiven' => $oppSeeds];
    }
    
    // Priorité 1 : Coups envoyant au moins 7 graines à l'adversaire
    $priority = [];
    foreach ($movesFeedingOpp as $m) {
        if ($m['seedsGiven'] >= 7) $priority[] = $m['pit'];
    }
    if (!empty($priority)) return $priority;
    
    // Priorité 2 : Coups envoyant le maximum de graines possible (inférieur à 7)
    $maxGiven = -1;
    foreach ($movesFeedingOpp as $m) {
        if ($m['seedsGiven'] > $maxGiven) $maxGiven = $m['seedsGiven'];
    }
    
    $maxMoves = [];
    if ($maxGiven > 0) {
        foreach ($movesFeedingOpp as $m) {
            if ($m['seedsGiven'] === $maxGiven) $maxMoves[] = $m['pit'];
        }
    }
    return $maxMoves;
}

// Simule un coup pour déterminer son effet sur le plateau et les scores
function simulateMove($board, $player, $startIndex) {
    $simBoard = $board;
    $simScores = ['sud' => 0, 'nord' => 0]; // Scores factices uniquement pour les besoins de la simulation
    
    $numSeeds = $simBoard[$startIndex];
    $simBoard[$startIndex] = 0;
    
    $oppStart = ($player === 'sud') ? 7 : 0;
    $oppEnd = ($player === 'sud') ? 13 : 6;
    // Sens trigonométrique : première case adverse rencontrée = 7 (Sud) ou 0 (Nord)
    $firstOppPit = ($player === 'sud') ? 7 : 0;
    
    $lastIndex = -1;
    
    if ($numSeeds <= 13) {
        // Sens trigonométrique (anti-horaire) : addition au lieu de soustraction
        $curr = $startIndex;
        for ($k = 0; $k < $numSeeds; $k++) {
            $curr = ($curr + 1) % 14;
            $simBoard[$curr]++;
        }
        $lastIndex = $curr;
        applyCaptures($simBoard, $simScores, $player, $lastIndex, $firstOppPit, $oppStart, $oppEnd);
    } else {
        // Grenier sens trigonométrique
        for ($k = 1; $k <= 13; $k++) {
            $simBoard[($startIndex + $k) % 14]++;
        }
        $rest = $numSeeds - 13;
        // Ordre trigonométrique : entrée par 7 pour Sud, par 0 pour Nord
        $oppPits = ($player === 'sud') ? [7, 8, 9, 10, 11, 12, 13] : [0, 1, 2, 3, 4, 5, 6];
        
        for ($k = 0; $k < $rest; $k++) {
            $targetIdx = $oppPits[$k % 7];
            if ($k === $rest - 1) {
                if ($targetIdx === $firstOppPit) {
                    // Graine de fin de grenier capturée seule sur la case protégée
                    $simScores[$player]++;
                } else {
                    $simBoard[$targetIdx]++;
                    $lastIndex = $targetIdx;
                }
            } else {
                $simBoard[$targetIdx]++;
            }
        }
        if ($lastIndex !== -1) {
            applyCaptures($simBoard, $simScores, $player, $lastIndex, $firstOppPit, $oppStart, $oppEnd);
        }
    }
    return ['board' => $simBoard, 'scores' => $simScores];
}

// Applique la logique de capture normale, des captures en chaîne et la règle de Famine
function applyCaptures(&$board, &$scores, $player, $lastIndex, $firstOppPit, $oppStart, $oppEnd) {
    if ($lastIndex < $oppStart || $lastIndex > $oppEnd) return;
    if ($lastIndex === $firstOppPit) return;
    if ($board[$lastIndex] < 2 || $board[$lastIndex] > 4) return;
    
    // Sens trigonométrique : la chaîne de capture remonte dans le sens opposé (vers $oppStart, donc curr--)
    $candidates = [];
    $curr = $lastIndex;
    while ($curr >= $oppStart) {
        if ($board[$curr] >= 2 && $board[$curr] <= 4) {
            $candidates[] = $curr;
            $curr--;
        } else {
            break;
        }
    }
    
    $candidateSum = 0;
    foreach ($candidates as $idx) {
        $candidateSum += $board[$idx];
    }
    
    $oppCampSum = 0;
    for ($i = $oppStart; $i <= $oppEnd; $i++) {
        $oppCampSum += $board[$i];
    }
    
    // Règle anti-famine : interdiction de vider complètement le camp de l'adversaire
    if ($candidateSum === $oppCampSum) {
        return;
    }
    
    $scores[$player] += $candidateSum;
    foreach ($candidates as $idx) {
        $board[$idx] = 0;
    }
}

// Exécute le coup réel sur le plateau et applique les mutations d'état correspondantes
function makeMove(&$state, $startIndex) {
  $player = $state['currentPlayer'];
  $board = &$state['board'];
  
  $numSeeds = $board[$startIndex];
  $board[$startIndex] = 0;
  
  $oppStart = ($player === 'sud') ? 7 : 0;
  $oppEnd = ($player === 'sud') ? 13 : 6;
  // Sens trigonométrique : première case adverse = 7 (Sud) ou 0 (Nord)
  $firstOppPit = ($player === 'sud') ? 7 : 0;
  
  $lastIndex = -1;
  
  if ($numSeeds <= 13) {
      // Sens trigonométrique (anti-horaire) : addition
      $curr = $startIndex;
      for ($k = 0; $k < $numSeeds; $k++) {
          $curr = ($curr + 1) % 14;
          $board[$curr]++;
      }
      $lastIndex = $curr;
      applyCaptures($board, $state['scores'], $player, $lastIndex, $firstOppPit, $oppStart, $oppEnd);
  } else {
      // Grenier sens trigonométrique
      for ($k = 1; $k <= 13; $k++) {
          $board[($startIndex + $k) % 14]++;
      }
      $rest = $numSeeds - 13;
      // Ordre trigonométrique : entrée par 7 (Sud) ou 0 (Nord)
      $oppPits = ($player === 'sud') ? [7, 8, 9, 10, 11, 12, 13] : [0, 1, 2, 3, 4, 5, 6];
      
      for ($k = 0; $k < $rest; $k++) {
          $targetIdx = $oppPits[$k % 7];
          if ($k === $rest - 1) {
              if ($targetIdx === $firstOppPit) {
                  $state['scores'][$player]++; // Graine capturée seule
              } else {
                  $board[$targetIdx]++;
                  $lastIndex = $targetIdx;
              }
          } else {
              $board[$targetIdx]++;
          }
      }
      if ($lastIndex !== -1) {
          applyCaptures($board, $state['scores'], $player, $lastIndex, $firstOppPit, $oppStart, $oppEnd);
      }
  }
  
  // Enregistre le dernier coup et l'ajoute à l'historique complet
  $moveLabel = ($startIndex >= 7) ? 'N' . ($startIndex - 6) : 'S' . ($startIndex + 1);
  $state['lastMove'] = ['player' => $player, 'pit' => $startIndex, 'label' => $moveLabel];
  if (!isset($state['moves']) || !is_array($state['moves'])) {
      $state['moves'] = [];
  }
  $state['moves'][] = ['player' => $player, 'pit' => $startIndex, 'label' => $moveLabel];
  
  // Vérifie si les conditions de victoire ou de fin de partie sont atteintes
  checkEndGameRules($state);
  
  if (!$state['gameOver']) {
      $nextPlayer = ($player === 'sud') ? 'nord' : 'sud';
      $state['currentPlayer'] = $nextPlayer;
      
      // Si le joueur suivant n'a plus de coup légal, fin de partie directe
      $nextMoves = getLegalMoves($state['board'], $nextPlayer);
      if (empty($nextMoves)) {
          performEndGameRamassage($state, "L'adversaire n'a plus aucun coup légal.");
      }
  }
}

// Vérifie si un joueur a atteint 40 graines ou s'il reste moins de 10 graines sur le plateau
function checkEndGameRules(&$state) {
    if ($state['scores']['sud'] >= 40) {
        $state['gameOver'] = true;
        $state['winner'] = 'sud';
        $state['endReason'] = "Un joueur a capturé au moins 40 graines !";
        return;
    }
    if ($state['scores']['nord'] >= 40) {
        $state['gameOver'] = true;
        $state['winner'] = 'nord';
        $state['endReason'] = "Un joueur a capturé au moins 40 graines !";
        return;
    }
    
    $totalSeeds = array_sum($state['board']);
    if ($totalSeeds < 10) {
        performEndGameRamassage($state, "Moins de 10 graines restent sur le plateau.");
    }
}

// Effectue le ramassage final des graines pour chaque joueur et détermine le vainqueur
function performEndGameRamassage(&$state, $reason) {
    $state['gameOver'] = true;
    $state['endReason'] = $reason;
    
    $sudRem = 0;
    for ($i = 0; $i <= 6; $i++) {
        $sudRem += $state['board'][$i];
        $state['board'][$i] = 0;
    }
    
    $nordRem = 0;
    for ($i = 7; $i <= 13; $i++) {
        $nordRem += $state['board'][$i];
        $state['board'][$i] = 0;
    }
    
    $state['scores']['sud'] += $sudRem;
    $state['scores']['nord'] += $nordRem;
    
    if ($state['scores']['sud'] > $state['scores']['nord']) {
        $state['winner'] = 'sud';
    } elseif ($state['scores']['nord'] > $state['scores']['sud']) {
        $state['winner'] = 'nord';
    } else {
        $state['winner'] = 'draw';
    }
}

// --- Routeur d'API ---

if ($action !== 'heartbeat') {
    $state = loadGameState($filepath);
}

// Action : renvoie l'état de jeu actuel au format JSON
if ($action === 'get_state') {
    echo json_encode($state);
    exit;
}

// Action : signale la présence en ligne d'un joueur et nettoie les sessions expirées
if ($action === 'heartbeat') {
    $playerId = isset($_GET['player_id']) ? $_GET['player_id'] : '';
    $username = isset($_GET['username']) ? trim($_GET['username']) : '';
    $currentGameId = isset($_GET['game_id']) ? $_GET['game_id'] : '';

    if (!empty($playerId)) {
        $playersFile = $storageDir . '/active_players.json';
        $activePlayers = [];
        if (file_exists($playersFile)) {
            $activePlayers = json_decode(file_get_contents($playersFile), true);
            if (!$activePlayers) $activePlayers = [];
        }

        $now = time();
        // Nettoyage des joueurs inactifs (n'ayant pas émis de battement de cœur depuis plus de 8 secondes)
        foreach ($activePlayers as $id => $p) {
            if (!isset($p['last_seen']) || $now - $p['last_seen'] > 8) {
                unset($activePlayers[$id]);
            }
        }

        // Ajout ou mise à jour du joueur actuel
        $activePlayers[$playerId] = [
            'playerId' => $playerId,
            'username' => !empty($username) ? $username : 'Joueur_' . substr($playerId, -4),
            'last_seen' => $now,
            'game_id' => $currentGameId
        ];

        file_put_contents($playersFile, json_encode($activePlayers, JSON_PRETTY_PRINT));
        echo json_encode(['success' => true, 'players' => array_values($activePlayers)]);
        exit;
    }
    echo json_encode(['error' => 'ID joueur manquant.']);
    exit;
}

// Action : affecte un rôle actif (Nord ou Sud) à un joueur si disponible
if ($action === 'register_player') {
    $role = isset($_GET['role']) ? $_GET['role'] : '';
    $playerId = isset($_GET['player_id']) ? $_GET['player_id'] : '';
    $username = isset($_GET['username']) ? $_GET['username'] : '';
    
    if ($role === 'sud' || $role === 'nord') {
        if ($state['players'][$role] === null || $state['players'][$role] === $playerId) {
            $state['players'][$role] = $playerId;
            $state['player_names'][$role] = !empty($username) ? $username : 'Joueur_' . substr($playerId, -4);
            saveGameState($filepath, $state);
            echo json_encode(['success' => true, 'role' => $role, 'state' => $state]);
        } else {
            echo json_encode(['success' => false, 'error' => 'Rôle déjà occupé par un autre joueur.']);
        }
    } else {
        echo json_encode(['success' => false, 'error' => 'Rôle invalide.']);
    }
    exit;
}

// Action : libère le rôle occupé par un joueur (lorsqu'il quitte le salon)
if ($action === 'leave_role') {
    $role = isset($_GET['role']) ? $_GET['role'] : '';
    $playerId = isset($_GET['player_id']) ? $_GET['player_id'] : '';
    
    if (($role === 'sud' || $role === 'nord') && $state['players'][$role] === $playerId) {
        $state['players'][$role] = null;
        $state['player_names'][$role] = null;
        saveGameState($filepath, $state);
        echo json_encode(['success' => true, 'state' => $state]);
    } else {
        echo json_encode(['success' => false, 'error' => 'Impossible de libérer le rôle.']);
    }
    exit;
}

// Action : applique le mouvement soumis par le joueur actif
if ($action === 'play_move') {
    $player = isset($_POST['player']) ? $_POST['player'] : '';
    $pit = isset($_POST['pit']) ? intval($_POST['pit']) : -1;
    $playerId = isset($_POST['player_id']) ? $_POST['player_id'] : '';
    
    if ($state['gameOver']) {
        echo json_encode(['error' => 'La partie est déjà terminée.']);
        exit;
    }
    if ($state['currentPlayer'] !== $player) {
        echo json_encode(['error' => "Ce n'est pas votre tour de jouer."]);
        exit;
    }
    // Validation d'identité : le joueur effectuant le coup doit être celui enregistré pour ce rôle
    if ($state['players'][$player] !== null && $state['players'][$player] !== $playerId) {
        echo json_encode(['error' => "Action interdite : vous n'êtes pas le joueur enregistré pour ce camp."]);
        exit;
    }
    
    // Vérification de la légalité du coup soumis
    $legalMoves = getLegalMoves($state['board'], $player);
    if (!in_array($pit, $legalMoves)) {
        echo json_encode(['error' => 'Coup invalide ou ne respectant pas la solidarité.']);
        exit;
    }
    
    // Application du coup et enregistrement
    makeMove($state, $pit);
    saveGameState($filepath, $state);
    echo json_encode($state);
    exit;
}

// Action : permet à un joueur d'abandonner la partie active
if ($action === 'abandon') {
    $player = isset($_POST['player']) ? $_POST['player'] : '';
    $playerId = isset($_POST['player_id']) ? $_POST['player_id'] : '';
    
    if ($state['gameOver']) {
        echo json_encode(['error' => 'La partie est déjà terminée.']);
        exit;
    }
    // Validation d'identité pour l'abandon
    if ($state['players'][$player] !== null && $state['players'][$player] !== $playerId) {
        echo json_encode(['error' => "Action interdite : vous n'êtes pas le joueur enregistré pour ce camp."]);
        exit;
    }
    
    $state['gameOver'] = true;
    $state['winner'] = ($player === 'sud') ? 'nord' : 'sud';
    $state['endReason'] = "Abandon";
    saveGameState($filepath, $state);
    echo json_encode($state);
    exit;
}

// Action : réinitialise complètement l'état de la salle de jeu
if ($action === 'restart') {
    $state = [
        'board' => array_fill(0, 14, 5), // MODIFIÉ : 5 graines par fosse au lieu de 4
        'scores' => ['sud' => 0, 'nord' => 0],
        'currentPlayer' => 'sud',
        'gameOver' => false,
        'winner' => null,
        'endReason' => '',
        'lastMove' => null,
        'players' => ['sud' => null, 'nord' => null],
        'lastUpdated' => time()
    ];
    saveGameState($filepath, $state);
    echo json_encode($state);
    exit;
}

// Action inconnue ou non prise en charge
echo json_encode(['error' => 'Action inconnue ou non autorisée.']);
?>
