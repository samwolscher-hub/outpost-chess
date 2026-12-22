// Lesson steps. Every step has text (t) and a position (fen, or pgn moves to reach it).
//   line: moves in SAN, the learner plays the 1st, 3rd, 5th…   alt: other accepted first moves
//   stars: squares the lone piece must visit    any: 'mate' | 'castle', whichever legal move does it
//   ask: [options, index of the right one]      play: 'win' | 'draw', played out against Stockfish
//   theme: puzzle theme to practise afterwards
// Checked by chess-tools/check-content.mjs.
export const TRACKS = [
{ id: 'basics', name: 'How the pieces move', about: 'Start here if chess is new to you.', lessons: [
  { id: 'rook', name: 'The rook', steps: [
    { t: 'Rooks move in straight lines, as far as the way is clear. Visit every marked square.', fen: '8/8/8/8/8/8/8/R7 w - - 0 1', stars: ['a5', 'f5', 'f2'], done: 'A rook in the open reaches 14 squares from anywhere on the board. It is worth about 5 pawns.' },
    { t: 'Pieces capture by moving onto an enemy piece. They cannot jump over anything. Take all three pawns.', fen: '8/8/2p2p2/8/8/8/2R4p/8 w - - 0 1', stars: ['c6', 'f6', 'h2'], done: 'Straight lines, and it stops where it captures.' }] },
  { id: 'bishop', name: 'The bishop', steps: [
    { t: 'Bishops move diagonally. A bishop that starts on a dark square stays on dark squares for the whole game.', fen: '8/8/8/8/8/8/8/2B5 w - - 0 1', stars: ['g5', 'd8', 'a5'], done: 'You begin with two bishops, one for each colour of square. Each is worth about 3 pawns.' }] },
  { id: 'queen', name: 'The queen', steps: [
    { t: 'The queen moves like a rook and a bishop combined. Collect the marks.', fen: '8/8/8/8/8/8/8/3Q4 w - - 0 1', stars: ['h5', 'e8', 'a4'], done: 'She is worth about 9 pawns, so do not trade her for less without a good reason.' }] },
  { id: 'knight', name: 'The knight', steps: [
    { t: 'Knights move in an L: two squares one way, one square to the side. They are the only piece that jumps over others.', fen: '8/8/8/8/8/8/8/6N1 w - - 0 1', stars: ['e5', 'c4', 'd6'], done: 'Notice that a knight lands on the opposite colour every time it moves. It is worth about 3 pawns.' },
    { t: 'Jump over the wall of pawns to reach the target.', fen: '8/8/8/8/8/3p4/2ppp3/3N4 w - - 0 1', stars: ['c3', 'e4'], done: 'Nothing blocks a knight. That makes it strong in crowded positions.' }] },
  { id: 'king', name: 'The king', steps: [
    { t: 'The king moves one square in any direction. Walk him to the marks.', fen: '8/8/8/8/8/8/8/4K3 w - - 0 1', stars: ['e3', 'f4'], done: 'He is slow, and losing him loses the game. Keep him sheltered until most of the pieces are gone.' }] },
  { id: 'pawn', name: 'The pawn', steps: [
    { t: 'Pawns move forward one square, or two from their starting square. They capture diagonally. Go to e4, then take on d5.', fen: '8/8/8/3p4/8/8/4P3/8 w - - 0 1', stars: ['e4', 'd5'], done: 'Pawns never move backwards, so think before you push one.' },
    { t: 'A pawn that reaches the far end becomes a queen, rook, bishop or knight. Promote it.', fen: '8/2P5/8/8/8/8/8/8 w - - 0 1', stars: ['c8'], done: 'Almost always choose a queen. This is why one extra pawn can win an endgame.' }] },
  { id: 'special', name: 'Castling and en passant', steps: [
    { t: 'Castling moves king and rook together: the king goes two squares towards the rook. It needs an empty path, neither piece having moved, and no attacked square for the king to start on, cross or land on. Castle on either side.', fen: 'r3k2r/pppq1ppp/2npbn2/2b1p3/2B1P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 0 1', any: 'castle', done: 'Castle early in most games. Your king gets safer and your rook joins in.' },
    { t: 'Black has just moved the pawn from d7 to d5, passing your e5 pawn. For one move only, you may take it as if it had moved a single square. This is en passant.', fen: '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', line: 'exd6', done: 'The chance disappears if you play something else first.' }] },
  { id: 'check', name: 'Getting out of check', steps: [
    { t: 'The rook gives check. There are three ways out: capture, block or move away. First, capture the rook.', fen: '4k3/8/8/8/4r3/8/5N2/3BK3 w - - 0 1', line: 'Nxe4', done: 'Capturing the attacker is often best, so look for it first.' },
    { t: 'Same position. This time block the check with your bishop.', fen: '4k3/8/8/8/4r3/8/5N2/3BK3 w - - 0 1', line: 'Be2', done: 'Blocking works against queens, rooks and bishops, but never against a knight.' },
    { t: 'Now step out of the rook’s line with your king.', fen: '4k3/8/8/8/4r3/8/5N2/3BK3 w - - 0 1', line: 'Kd2', alt: ['Kf1'], done: 'If none of the three is possible, it is checkmate.' }] },
  { id: 'mate', name: 'Checkmate in one', theme: 'mateIn1', steps: [
    { t: 'The black king is stuck behind his own pawns. Give checkmate.', fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', any: 'mate', done: 'This is the back-rank mate. It decides more beginner games than any other.' },
    { t: 'The knight guards h7. Use it to support your queen.', fen: '5rk1/5ppp/8/6N1/8/3Q4/5PPP/6K1 w - - 0 1', any: 'mate', done: 'A queen next to the king, protected by a friend, is the most common mate of all.' },
    { t: 'One rook holds the 7th rank. The other finishes the job.', fen: 'k7/7R/6R1/8/8/8/8/4K3 w - - 0 1', any: 'mate', done: 'Two rooks mate like the rungs of a ladder.' }] },
  { id: 'stalemate', name: 'Stalemate', steps: [
    { t: 'Black is to move and has no legal move. The king is not in check. What is the result?', fen: '7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', ask: [['White wins', 'A draw', 'Black must pass'], 1], done: 'This is stalemate, and it is a draw even though White is a queen up.' },
    { t: 'You are winning here. Finish with checkmate, and leave Qc7 alone: that would be stalemate.', fen: 'k7/4Q3/1K6/8/8/8/8/8 w - - 0 1', any: 'mate', done: 'When you are far ahead, check that your opponent will have a legal move unless you are giving mate.' }] }] },

{ id: 'tactics', name: 'Tactics', about: 'Short forcing sequences that win pieces. Most games below expert level turn on these.', lessons: [
  { id: 'loose', name: 'Loose pieces', theme: 'hangingPiece', steps: [
    { t: 'A piece with no defender is loose. Before every move, ask what is loose on both sides. Find Black’s loose piece.', fen: '6k1/pp3ppp/8/3n4/8/8/PP3PPP/3R2K1 w - - 0 1', line: 'Rxd5', done: 'Free pieces do turn up. Checking for them every move is the quickest way to improve.' },
    { t: 'Two of your pieces attack the d5 pawn, and one pawn defends it. Should you play Nxd5?', fen: '4k3/8/2p5/3p4/8/2N5/8/3RK3 w - - 0 1', ask: [['Yes, two attackers beat one defender', 'No, it costs more than it wins'], 1], done: 'Nxd5 cxd5 Rxd5 wins two pawns and loses a knight: 2 points for 3. Count values, not only attackers.' }] },
  { id: 'fork', name: 'The fork', theme: 'fork', steps: [
    { t: 'A fork attacks two things at once. Find the square where your knight hits the king and the rook.', fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', line: 'Nc7+ Kd7 Nxa8', done: 'The king must move, so the rook falls. Knights are the best forkers because nothing they attack this way can take them back.' },
    { t: 'Pawns fork too, and pieces hate being attacked by pawns. Find it.', fen: '6k1/5ppp/8/2n1r3/8/2P4P/3P1PP1/5K2 w - - 0 1', line: 'd4', done: 'Rook and knight are both attacked. Whichever moves, you take the other.' }] },
  { id: 'pin', name: 'The pin', theme: 'pin', steps: [
    { t: 'A pinned piece cannot move without exposing something more valuable behind it. Pin the knight to the king.', fen: '4k3/pp3ppp/2n5/8/3P4/8/PP3PPP/4KB2 w - - 0 1', line: 'Bb5', done: 'The knight may not legally move, because that would put its own king in check.' },
    { t: 'A pinned piece is a sitting target. Attack it with something cheap.', fen: '4k3/pp3ppp/2n5/1B6/3P4/8/PP3PPP/4K3 w - - 0 1', line: 'd5 a6 dxc6', done: 'Pin first, then pile on. Pawns do it best.' }] },
  { id: 'skewer', name: 'The skewer', theme: 'skewer', steps: [
    { t: 'A skewer is a pin in reverse: the valuable piece stands in front and must move, leaving the one behind. Win the queen.', fen: '4q3/8/8/4k3/8/8/6K1/R7 w - - 0 1', line: 'Re1+ Kd6 Rxe8', done: 'Kings and queens lined up on one file, rank or diagonal should catch your eye.' },
    { t: 'Now with the bishop.', fen: '7r/8/5k2/8/8/8/8/2B3K1 w - - 0 1', line: 'Bb2+ Kg6 Bxh8', done: 'Long diagonals are good hunting ground for bishops.' }] },
  { id: 'discover', name: 'Discovered and double check', theme: 'discoveredAttack', steps: [
    { t: 'Moving one piece can open a line for another. Your knight stands between your rook and the black king. Move it where it does the most harm.', fen: 'rq2k3/pp3ppp/8/4N3/8/8/PP3PPP/4R1K1 w - - 0 1', line: 'Nc6+ Kf8 Nxb8', done: 'The rook gives check, so Black has no time to save the queen.' },
    { t: 'Réti against Tartakower, Vienna 1910. White gives up the queen to set up a double check, where two pieces check at once and only a king move helps.', pgn: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4', line: 'Qd8+ Kxd8 Bg5+ Kc7 Bd8#', done: 'Rook and bishop checked together. Against double check you cannot capture or block, only run.' }] },
  { id: 'defender', name: 'Removing the defender', theme: 'capturingDefender', steps: [
    { t: 'Your rook would like to take on d5, but the f6 knight protects the bishop. Deal with the knight.', fen: '6k1/5ppp/5n2/3b2B1/8/8/5PPP/3R2K1 w - - 0 1', line: 'Bxf6 gxf6 Rxd5', done: 'When something is protected once, ask whether you can take, chase or distract the protector.' }] },
  { id: 'backrank', name: 'The back rank', theme: 'backRankMate', steps: [
    { t: 'Black’s king has no way out, and only the rooks guard the back rank. Overload them.', fen: '1r1r2k1/5ppp/8/8/8/3Q4/5PPP/3R2K1 w - - 0 1', line: 'Qxd8+ Rxd8 Rxd8#', done: 'Two attackers against one real defender. The queen was worth giving up.' },
    { t: 'How do you prevent this happening to you?', fen: '6k1/5ppp/8/8/8/8/5PPP/6K1 w - - 0 1', ask: [['Push a pawn such as h3 to give the king an exit', 'Keep the king in the corner', 'Never move your rooks'], 0], done: 'One quiet pawn move, made when nothing urgent is happening, removes the danger.' }] },
  { id: 'smother', name: 'Smothered mate', theme: 'smotheredMate', steps: [
    { t: 'The black king is nearly walled in by his own pieces. Give up the queen to finish the wall.', fen: 'r4r1k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1', line: 'Qg8+ Rxg8 Nf7#', done: 'The rook is forced to block its own king’s last square.' }] }] },

{ id: 'opening', name: 'Opening play', about: 'Principles that work whatever your opponent does.', lessons: [
  { id: 'principles', name: 'Centre, pieces, king', steps: [
    { t: 'Three jobs in the first ten moves: take space in the centre, bring out knights and bishops, castle. Start with your king’s pawn.', pgn: '', line: 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', done: 'A pawn in the centre, two pieces out and a safe king in four moves. Each move did a new job.' },
    { t: 'Which of these is usually a waste of time in the opening?', pgn: 'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6', ask: [['Developing the queen’s knight', 'Moving the same piece twice for no reason', 'Supporting the centre with a pawn'], 1], done: 'Every repeated move is one piece still asleep at home.' }] },
  { id: 'scholar', name: 'Stopping Scholar’s mate', steps: [
    { t: 'White threatens Qxf7 mate. Stop it while attacking the queen, then block again when she comes back.', pgn: 'e4 e5 Bc4 Nc6 Qh5', line: 'g6 Qf3 Nf6', done: 'You have developed a piece and White’s queen is awkwardly placed. Early queen raids fail to calm defence.' }] },
  { id: 'gambit', name: 'Punishing a slow opponent', steps: [
    { t: 'Paul Morphy, Paris 1858. Every white piece is in play and Black’s are asleep. Find the finish.', fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16', line: 'Qb8+ Nxb8 Rd8#', done: 'When you are ahead in development, open lines and attack before the opponent catches up.' }] }] },

{ id: 'plans', name: 'Planning', about: 'What to do when there is nothing to take.', lessons: [
  { id: 'files', name: 'Rooks need open files', steps: [
    { t: 'A file with no pawns is open. Put a rook on one.', fen: 'r4rk1/pp3ppp/8/8/8/8/PP3PPP/R4RK1 w - - 0 1', line: 'Rfd1', alt: ['Rad1', 'Rac1', 'Rfc1', 'Rae1', 'Rfe1'], done: 'From an open file the rook can enter the enemy position.' },
    { t: 'The seventh rank is the prize: enemy pawns still on their starting squares are all in range. Go there.', fen: '3r2k1/pp3pp1/7p/8/8/7P/PP3PP1/2R3K1 w - - 0 1', line: 'Rc7', done: 'The rook attacks b7 and holds the king back at the same time.' }] },
  { id: 'outpost', name: 'Outposts', steps: [
    { t: 'No black pawn can ever attack d5: the c and e pawns have already passed it. That makes it an outpost. Occupy it.', fen: 'r4rk1/pp3ppp/3p4/2p1p3/4P3/2NP4/PPP2PPP/R4RK1 w - - 0 1', line: 'Nd5', done: 'A knight on a protected outpost can be worth as much as a rook.' }] },
  { id: 'bishops', name: 'Good and bad bishops', steps: [
    { t: 'Both sides have a light-squared bishop. Compare the pawns. Which bishop is better?', fen: '6k1/5pp1/2b1p2p/p2pP3/P2P4/3B4/5PPP/6K1 w - - 0 1', ask: [['White’s, on d3', 'Black’s, on c6', 'They are equal'], 0], done: 'Black’s centre pawns stand on light squares and block their own bishop. Put pawns on the opposite colour to your bishop.' }] },
  { id: 'trade', name: 'When to trade', steps: [
    { t: 'You are a bishop ahead. Simplify.', fen: '6k1/3r1pp1/5n1p/8/8/4BN1P/5PP1/3R2K1 w - - 0 1', line: 'Rxd7', done: 'Ahead in pieces, trade pieces. Behind, trade pawns: fewer pawns leave your opponent less to win with.' }] }] },

{ id: 'endgame', name: 'Endgames', about: 'Learn the technique, then prove it against Stockfish.', lessons: [
  { id: 'ladder', name: 'Two rooks', steps: [
    { t: 'Checkmate with two rooks. One rook fences the king in, the other checks him back a rank, and they take turns. If he attacks a rook, slide it to the far side.', fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1', play: 'win', done: 'That is the ladder. You will use it often.' }] },
  { id: 'kqk', name: 'King and queen', steps: [
    { t: 'Checkmate with the queen. Shrink the king’s box by keeping your queen a knight’s move away from him. Once he is on the edge, bring your own king. Watch for stalemate.', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', play: 'win', done: 'You can now win any game where you promote a pawn.' }] },
  { id: 'krk', name: 'King and rook', steps: [
    { t: 'Harder: king and rook. Cut the king off with the rook, face him with your king, and check when the two kings stand opposite each other. You need at most 16 good moves.', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', play: 'win', done: 'Every serious player knows this one. Repeat it until it feels automatic.' }] },
  { id: 'opposition', name: 'The opposition', theme: 'pawnEndgame', steps: [
    { t: 'With two kings and a pawn, whoever does not have to move has the advantage. When kings face each other with one square between, that is the opposition. Find the waiting move that hands the turn to Black.', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', line: 'e3 Kd6 Kf5', done: 'Black had to step aside, so your king goes forward. King first, pawn after.' },
    { t: 'Now win it. Keep your king in front of the pawn.', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', play: 'win', done: 'The king escorts, the pawn follows.' },
    { t: 'The other side. You are Black, and this is a draw. Stay in front of the pawn, and when you must step back, step straight back.', fen: '8/8/8/4k3/4P3/4K3/8/8 b - - 0 1', play: 'draw', done: 'This saves half a point more often than any other endgame.' }] },
  { id: 'square', name: 'The square of the pawn', steps: [
    { t: 'Draw a square from the pawn to its promotion rank. If the king can step inside, he catches it. Black is to move. Can he catch the a-pawn?', fen: '8/8/8/8/P6k/8/8/K7 b - - 0 1', ask: [['Yes', 'No'], 1], done: 'The square runs from a4 to e8. From h4 the king reaches only the g-file, so the pawn queens.' },
    { t: 'Use it. Run.', fen: '8/5pk1/8/8/1P6/8/5PK1/8 w - - 0 1', line: 'b5', done: 'The king on g7 is one step short. No calculation needed.' }] },
  { id: 'lucena', name: 'Rook endings: building a bridge', steps: [
    { t: 'The Lucena position, the key win in rook endings. Your king is stuck in front of the pawn. Bring the rook to the fourth rank first: it will block the checks later.', fen: '6K1/4k1P1/8/8/8/8/7r/5R2 w - - 0 1', line: 'Rf4 Rh1 Re4+ Kd7 Kf7 Rf1+ Kg6 Rg1+ Kf6 Rf1+ Kg5 Rg1+ Rg4', done: 'The rook is the bridge. The checks end and the pawn queens.' }] },
  { id: 'philidor', name: 'Rook endings: holding the draw', theme: 'rookEndgame', steps: [
    { t: 'Philidor’s defence. You are Black, a pawn down. Put your rook on the sixth rank so the white king cannot advance. When the pawn moves up, drop back and check from behind.', fen: '4k3/7R/8/3KP3/8/8/8/r7 b - - 0 1', line: 'Ra6 e6 Ra1 Kd6 Rd1+', done: 'With the pawn on e6 the white king has no shelter from the checks.' },
    { t: 'Hold it against Stockfish.', fen: '4k3/7R/r7/3KP3/8/8/8/8 w - - 0 1', side: 'b', play: 'draw', done: 'You can now defend the most common rook ending there is.' }] }] }];
