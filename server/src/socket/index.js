import { createFreshShuffledDeck, dealCards } from '../utils/deck.js';

// rooms: { [roomId]: { players: [], gameState: {}, deck: [] } }
const rooms = new Map();

function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

export function setupSocket(io) {
  io.on('connection', (socket) => {
    console.log(`[+] Connected: ${socket.id}`);

    // ─── Room Management ──────────────────────────────────────────────

    socket.on('room:create', ({ playerName }, callback) => {
      const roomId = generateRoomId();
      const player = { id: socket.id, name: playerName, hand: [], isHost: true };
      rooms.set(roomId, {
        id: roomId,
        players: [player],
        deck: [],
        gameState: { status: 'waiting', currentGame: null, currentTurn: null },
      });
      socket.join(roomId);
      socket.data.roomId = roomId;
      socket.data.playerName = playerName;
      console.log(`[Room] Created ${roomId} by ${playerName}`);
      callback({ success: true, roomId, player });
    });

    socket.on('room:join', ({ roomId, playerName }, callback) => {
      const room = rooms.get(roomId);
      if (!room) return callback({ success: false, error: 'Room not found' });
      if (room.gameState.status !== 'waiting') return callback({ success: false, error: 'Game already in progress' });

      const player = { id: socket.id, name: playerName, hand: [], isHost: false };
      room.players.push(player);
      socket.join(roomId);
      socket.data.roomId = roomId;
      socket.data.playerName = playerName;

      // Notify others
      socket.to(roomId).emit('room:playerJoined', { player });
      callback({ success: true, roomId, player, players: room.players });
      console.log(`[Room] ${playerName} joined ${roomId}`);
    });

    socket.on('room:leave', () => {
      handleLeave(socket, io);
    });

    socket.on('room:getState', ({ roomId }, callback) => {
      const room = rooms.get(roomId);
      if (!room) return callback({ success: false, error: 'Room not found' });
      callback({ success: true, room: sanitizeRoom(room) });
    });

    // ─── WebRTC Signaling ─────────────────────────────────────────────

    socket.on('webrtc:offer', ({ to, offer }) => {
      io.to(to).emit('webrtc:offer', { from: socket.id, offer });
    });

    socket.on('webrtc:answer', ({ to, answer }) => {
      io.to(to).emit('webrtc:answer', { from: socket.id, answer });
    });

    socket.on('webrtc:ice-candidate', ({ to, candidate }) => {
      io.to(to).emit('webrtc:ice-candidate', { from: socket.id, candidate });
    });

    // ─── Game Control ─────────────────────────────────────────────────

    socket.on('game:setGame', ({ gameName }) => {
      const room = getRoomForSocket(socket);
      if (!room) return;
      const player = room.players.find(p => p.id === socket.id);
      if (!player?.isHost) return;
      room.gameState.currentGame = gameName;
      io.to(room.id).emit('game:updated', { gameState: room.gameState });
    });

    socket.on('game:start', ({ cardsPerPlayer = 7 }) => {
      const room = getRoomForSocket(socket);
      if (!room) return;
      const player = room.players.find(p => p.id === socket.id);
      if (!player?.isHost) return;
      if (room.players.length < 2) return;

      room.deck = createFreshShuffledDeck();
      // Deal cards to each player
      for (const p of room.players) {
        const { hand, remaining } = dealCards(room.deck, cardsPerPlayer);
        p.hand = hand;
        room.deck = remaining;
      }
      room.gameState.status = 'playing';
      room.gameState.currentTurn = room.players[0].id;

      // Send each player their own hand privately
      for (const p of room.players) {
        io.to(p.id).emit('game:dealt', { hand: p.hand });
      }

      // Broadcast public game state (no hands)
      io.to(room.id).emit('game:started', {
        gameState: room.gameState,
        players: room.players.map(p => ({ id: p.id, name: p.name, cardCount: p.hand.length })),
        deckCount: room.deck.length,
      });
    });

    socket.on('game:drawCard', (_, callback) => {
      const room = getRoomForSocket(socket);
      if (!room || room.gameState.status !== 'playing') return;
      if (room.deck.length === 0) return callback?.({ success: false, error: 'Deck empty' });

      const player = room.players.find(p => p.id === socket.id);
      const [card, ...rest] = room.deck;
      room.deck = rest;
      player.hand.push(card);

      socket.emit('game:cardDrawn', { card });
      io.to(room.id).emit('game:deckUpdated', {
        deckCount: room.deck.length,
        playerId: socket.id,
        playerCardCount: player.hand.length,
      });
      callback?.({ success: true, card });
    });

    socket.on('game:playCard', ({ cardId }, callback) => {
      const room = getRoomForSocket(socket);
      if (!room || room.gameState.status !== 'playing') return;

      const player = room.players.find(p => p.id === socket.id);
      const cardIndex = player.hand.findIndex(c => c.id === cardId);
      if (cardIndex === -1) return callback?.({ success: false, error: 'Card not in hand' });

      const [card] = player.hand.splice(cardIndex, 1);

      io.to(room.id).emit('game:cardPlayed', {
        playerId: socket.id,
        playerName: player.name,
        card,
        playerCardCount: player.hand.length,
      });
      callback?.({ success: true, card });
    });

    socket.on('game:nextTurn', () => {
      const room = getRoomForSocket(socket);
      if (!room || room.gameState.status !== 'playing') return;
      const idx = room.players.findIndex(p => p.id === room.gameState.currentTurn);
      room.gameState.currentTurn = room.players[(idx + 1) % room.players.length].id;
      io.to(room.id).emit('game:turnChanged', { currentTurn: room.gameState.currentTurn });
    });

    socket.on('game:end', () => {
      const room = getRoomForSocket(socket);
      if (!room) return;
      const player = room.players.find(p => p.id === socket.id);
      if (!player?.isHost) return;
      room.gameState.status = 'waiting';
      room.deck = [];
      room.players.forEach(p => (p.hand = []));
      io.to(room.id).emit('game:ended', { gameState: room.gameState });
    });

    // ─── Chat ─────────────────────────────────────────────────────────

    socket.on('chat:message', ({ message }) => {
      const room = getRoomForSocket(socket);
      if (!room) return;
      io.to(room.id).emit('chat:message', {
        from: socket.data.playerName,
        message,
        timestamp: Date.now(),
      });
    });

    // ─── Custom Game Events (pass-through for game-specific logic) ────

    socket.on('game:action', ({ action, payload }) => {
      const room = getRoomForSocket(socket);
      if (!room) return;
      io.to(room.id).emit('game:action', {
        from: socket.id,
        playerName: socket.data.playerName,
        action,
        payload,
      });
    });

    // ─── Disconnect ───────────────────────────────────────────────────

    socket.on('disconnect', () => {
      console.log(`[-] Disconnected: ${socket.id}`);
      handleLeave(socket, io);
    });
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getRoomForSocket(socket) {
  const roomId = socket.data.roomId;
  return roomId ? rooms.get(roomId) : null;
}

function handleLeave(socket, io) {
  const room = getRoomForSocket(socket);
  if (!room) return;

  const playerIndex = room.players.findIndex(p => p.id === socket.id);
  if (playerIndex === -1) return;

  const [leaving] = room.players.splice(playerIndex, 1);
  socket.leave(room.id);
  socket.data.roomId = null;

  if (room.players.length === 0) {
    rooms.delete(room.id);
    console.log(`[Room] ${room.id} deleted (empty)`);
    return;
  }

  // Transfer host if needed
  if (leaving.isHost && room.players.length > 0) {
    room.players[0].isHost = true;
    io.to(room.players[0].id).emit('room:becameHost');
  }

  io.to(room.id).emit('room:playerLeft', {
    playerId: leaving.id,
    playerName: leaving.name,
    players: room.players.map(p => ({ id: p.id, name: p.name, isHost: p.isHost })),
  });
}

function sanitizeRoom(room) {
  return {
    id: room.id,
    players: room.players.map(p => ({ id: p.id, name: p.name, isHost: p.isHost, cardCount: p.hand.length })),
    deckCount: room.deck.length,
    gameState: room.gameState,
  };
}
