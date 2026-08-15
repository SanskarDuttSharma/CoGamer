import { useState, useEffect, useCallback, useRef } from 'react';
import { VideoTile, LocalVideoTile } from '../VideoGrid/VideoGrid.jsx';
import { Chat } from '../Chat/Chat.jsx';
import { Card, DeckPile, DiscardPile, CommunitySlot } from '../Card/Card.jsx';
import { useWebRTC } from '../../hooks/useWebRTC.js';

const TIMER_SECONDS = 15;

export function GameRoom({ socket, roomId, localPlayer: initLocalPlayer, initialPlayers }) {
  const [players, setPlayers] = useState(initialPlayers);
  const [localPlayer, setLocalPlayer] = useState(initLocalPlayer);
  const [gameState, setGameState] = useState({ status: 'waiting', currentGame: null, currentTurn: null });
  const [hand, setHand] = useState([]);
  const [deckCount, setDeckCount] = useState(52);
  const [discardPile, setDiscardPile] = useState([]);
  const [communityCards, setCommunityCards] = useState([]);
  const [selectedCard, setSelectedCard] = useState(null);
  const [log, setLog] = useState([]);
  const [showChat, setShowChat] = useState(false);
  const [timer, setTimer] = useState(null);
  const timerRef = useRef(null);

  const { localStream, remoteStreams, startMedia, connectToPeer } = useWebRTC(socket, roomId, localPlayer.id);

  const addLog = useCallback((msg) => setLog(prev => [...prev.slice(-49), msg]), []);

  const isHost = localPlayer.isHost;
  const isMyTurn = gameState.currentTurn === localPlayer.id;

  const otherPlayers = players.filter(p => p.id !== localPlayer.id);
  // Left: first 4 players, Right: next 3
  const leftPlayers = otherPlayers.slice(0, 4);
  const rightPlayers = otherPlayers.slice(4, 7);

  useEffect(() => { startMedia(); }, [startMedia]);
  useEffect(() => {
    if (!localStream) return;
    players.forEach(p => { if (p.id !== localPlayer.id) connectToPeer(p.id); });
  }, [localStream]); // eslint-disable-line

  // Timer
  const startTimer = useCallback(() => {
    clearInterval(timerRef.current);
    setTimer(TIMER_SECONDS);
    timerRef.current = setInterval(() => {
      setTimer(prev => { if (prev <= 1) { clearInterval(timerRef.current); return 0; } return prev - 1; });
    }, 1000);
  }, []);
  const stopTimer = useCallback(() => { clearInterval(timerRef.current); setTimer(null); }, []);
  useEffect(() => () => clearInterval(timerRef.current), []);

  // ─── Socket Events ────────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;

    const handlers = {
      'room:playerJoined': ({ player }) => {
        setPlayers(prev => [...prev, player]);
        addLog(`${player.name} joined`);
        if (localStream) connectToPeer(player.id);
      },
      'room:playerLeft': ({ playerId, playerName, players: updated }) => {
        setPlayers(updated); addLog(`${playerName} left`);
      },
      'room:becameHost': () => {
        setLocalPlayer(prev => ({ ...prev, isHost: true })); addLog('You are now the host');
      },
      'game:updated': ({ gameState: gs }) => { setGameState(gs); },
      'game:started': ({ gameState: gs, players: updated, deckCount: dc }) => {
        setGameState(gs); setPlayers(updated); setDeckCount(dc);
        setCommunityCards([]); setDiscardPile([]); addLog('Game started!');
        if (gs.currentTurn === localPlayer.id) startTimer();
      },
      'game:dealt': ({ hand: h }) => { setHand(h); addLog(`Dealt ${h.length} cards`); },
      'game:cardDrawn': ({ card }) => { setHand(prev => [...prev, card]); },
      'game:deckUpdated': ({ deckCount: dc, playerId, playerCardCount }) => {
        setDeckCount(dc);
        if (playerId !== localPlayer.id)
          setPlayers(prev => prev.map(p => p.id === playerId ? { ...p, cardCount: playerCardCount } : p));
      },
      'game:cardPlayed': ({ playerId, playerName, card, playerCardCount }) => {
        setDiscardPile(prev => [card, ...prev]);
        setPlayers(prev => prev.map(p => p.id === playerId ? { ...p, cardCount: playerCardCount } : p));
        addLog(`${playerName} played ${card.rank} of ${card.suit}`);
      },
      'game:turnChanged': ({ currentTurn }) => {
        setGameState(prev => ({ ...prev, currentTurn }));
        if (currentTurn === localPlayer.id) startTimer(); else stopTimer();
        const p = players.find(pl => pl.id === currentTurn);
        if (p) addLog(`${p.name}'s turn`);
      },
      'game:ended': ({ gameState: gs }) => {
        setGameState(gs); setHand([]); setDeckCount(52);
        setDiscardPile([]); setCommunityCards([]); setSelectedCard(null);
        stopTimer(); addLog('Game ended');
      },
      'game:action': ({ playerName, action, payload }) => {
        if (action === 'reveal_community') {
          setCommunityCards(prev => [...prev, ...(payload.cards ?? [])]);
          addLog(`${playerName} revealed community cards`);
        }
      },
    };

    Object.entries(handlers).forEach(([event, fn]) => socket.on(event, fn));
    return () => Object.entries(handlers).forEach(([event, fn]) => socket.off(event, fn));
  }, [socket, localPlayer.id, localStream, players, startTimer, stopTimer, addLog, connectToPeer]);

  // ─── Actions ──────────────────────────────────────────────────────
  const handleStartGame = () => socket.emit('game:start', { cardsPerPlayer: 7 });
  const handleDrawCard = () => socket.emit('game:drawCard', {}, (res) => { if (!res?.success) addLog(res?.error ?? 'Draw failed'); });
  const handlePlayCard = () => {
    if (!selectedCard) return;
    socket.emit('game:playCard', { cardId: selectedCard }, (res) => {
      if (res?.success) { setHand(prev => prev.filter(c => c.id !== selectedCard)); setSelectedCard(null); }
      else addLog(res?.error ?? 'Play failed');
    });
  };
  const handleNextTurn = () => socket.emit('game:nextTurn');
  const handleEndGame = () => socket.emit('game:end');
  const handleLeave = () => { socket.emit('room:leave'); window.location.reload(); };

  const currentTurnPlayer = players.find(p => p.id === gameState.currentTurn);
  const timerPct = timer != null ? (timer / TIMER_SECONDS) * 100 : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#0f1923', overflow: 'hidden' }}>

      {/* ── Top Nav Bar ──────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 20px', height: 44,
        background: '#141e2b',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 6, background: '#2563eb',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 16, height: 16 }} fill="white" viewBox="0 0 24 24">
              <path d="M4 4h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 10h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4z"/>
            </svg>
          </div>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 13, letterSpacing: 2 }}>SYNC DECK</span>
        </div>

        {/* Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 14, letterSpacing: 1 }}>
            {gameState.currentGame ? gameState.currentGame.toUpperCase() : 'FRIDAY NIGHT POKER'}
          </span>
          <span style={{ color: '#6b7280', fontSize: 14 }}>#{roomId}</span>
        </div>

        {/* Nav links */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          <button style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', background: 'none', border: 'none', cursor: 'pointer' }}
            onMouseEnter={e => e.target.style.color = '#fff'} onMouseLeave={e => e.target.style.color = '#9ca3af'}>
            Game Rules
          </button>
          <button onClick={handleLeave} style={{ color: '#9ca3af', fontSize: 11, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', background: 'none', border: 'none', cursor: 'pointer' }}
            onMouseEnter={e => e.target.style.color = '#ef4444'} onMouseLeave={e => e.target.style.color = '#9ca3af'}>
            Leave Room
          </button>
          <button style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#9ca3af', fontSize: 11, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', background: 'none', border: 'none', cursor: 'pointer' }}
            onMouseEnter={e => (e.currentTarget.style.color = '#fff')} onMouseLeave={e => (e.currentTarget.style.color = '#9ca3af')}>
            Settings
            <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 13, height: 13 }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
          <button onClick={() => setShowChat(p => !p)}
            style={{ color: showChat ? '#60a5fa' : '#9ca3af', fontSize: 11, fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase', background: 'none', border: 'none', cursor: 'pointer' }}>
            Chat
          </button>
        </div>
      </div>

      {/* ── Main Table Area ───────────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'stretch', padding: '16px 12px 12px', gap: 0, minHeight: 0 }}>

        {/* Green felt table - full width container with rounded ends */}
        <div style={{
          flex: 1,
          borderRadius: 120,
          background: 'radial-gradient(ellipse at center, #2d6a44 0%, #1f5235 50%, #164030 100%)',
          border: '6px solid #0d2b1a',
          boxShadow: '0 0 0 2px #1a5c35, inset 0 4px 30px rgba(0,0,0,0.35), 0 8px 40px rgba(0,0,0,0.6)',
          display: 'flex',
          alignItems: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}>

          {/* Left Players Column */}
          <div style={{
            display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly',
            alignItems: 'flex-start', height: '100%', padding: '20px 0 20px 20px',
            gap: 10, minWidth: 120,
          }}>
            {leftPlayers.map(player => (
              <VideoTile
                key={player.id}
                stream={remoteStreams[player.id] ?? null}
                label={player.name}
                cardCount={player.cardCount ?? 0}
                isActive={gameState.currentTurn === player.id}
              />
            ))}
            {leftPlayers.length === 0 && (
              <div style={{ color: 'rgba(255,255,255,0.15)', fontSize: 11 }}>Waiting for<br />players...</div>
            )}
          </div>

          {/* Center Game Area */}
          <div style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', gap: 24,
          }}>
            {/* Community cards row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {communityCards.slice(0, 3).map((card, i) => (
                <Card key={i} card={card} size="lg" />
              ))}
              {Array.from({ length: Math.max(0, 3 - communityCards.length) }).map((_, i) => (
                <CommunitySlot key={`empty-${i}`} />
              ))}
              <CommunitySlot label="TURN" />
              <CommunitySlot label="RIVER" />
            </div>

            {/* Draw Deck + Discard Pile */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 24 }}>
              <DeckPile
                count={deckCount}
                onDraw={handleDrawCard}
                canDraw={gameState.status === 'playing' && isMyTurn}
              />
              <DiscardPile topCard={discardPile[0] ?? null} />
            </div>

            {/* Waiting / Start prompt */}
            {gameState.status === 'waiting' && (
              <div style={{ textAlign: 'center' }}>
                {isHost ? (
                  <button
                    onClick={handleStartGame}
                    disabled={players.length < 2}
                    style={{
                      background: players.length < 2 ? '#374151' : '#16a34a',
                      color: '#fff', border: 'none', borderRadius: 10,
                      padding: '10px 28px', fontSize: 14, fontWeight: 700,
                      letterSpacing: 1, cursor: players.length < 2 ? 'not-allowed' : 'pointer',
                      opacity: players.length < 2 ? 0.5 : 1,
                      textTransform: 'uppercase',
                    }}
                  >
                    {players.length < 2 ? 'Waiting for players...' : 'Start Game'}
                  </button>
                ) : (
                  <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12 }}>Waiting for host to start...</div>
                )}
              </div>
            )}

            {/* Turn indicator */}
            {gameState.status === 'playing' && (
              <div style={{
                padding: '4px 16px', borderRadius: 20, fontSize: 12, fontWeight: 700,
                letterSpacing: 1, textTransform: 'uppercase',
                background: isMyTurn ? '#facc15' : 'rgba(0,0,0,0.3)',
                color: isMyTurn ? '#000' : 'rgba(255,255,255,0.5)',
              }}>
                {isMyTurn ? 'Your Turn!' : `${currentTurnPlayer?.name ?? '...'}'s turn`}
              </div>
            )}
          </div>

          {/* Right Players Column */}
          <div style={{
            display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly',
            alignItems: 'flex-end', height: '100%', padding: '20px 20px 20px 0',
            gap: 10, minWidth: 120,
          }}>
            {rightPlayers.map(player => (
              <VideoTile
                key={player.id}
                stream={remoteStreams[player.id] ?? null}
                label={player.name}
                cardCount={player.cardCount ?? 0}
                isActive={gameState.currentTurn === player.id}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ── Bottom Bar ────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '8px 16px 10px',
        background: '#111827',
        borderTop: '1px solid rgba(255,255,255,0.06)',
      }}>
        {/* Local player video */}
        <div style={{ flexShrink: 0 }}>
          <LocalVideoTile stream={localStream} label={localPlayer.name} />
        </div>

        {/* Hand cards */}
        <div style={{
          flex: 1, display: 'flex', alignItems: 'flex-end', gap: 4,
          overflowX: 'auto', paddingBottom: 2, minWidth: 0,
          minHeight: 96,
        }}>
          {hand.map(card => (
            <Card
              key={card.id}
              card={card}
              size="hand"
              selected={selectedCard === card.id}
              onClick={() => setSelectedCard(prev => prev === card.id ? null : card.id)}
              disabled={gameState.status !== 'playing' || !isMyTurn}
            />
          ))}
          {hand.length === 0 && (
            <div style={{ color: '#4b5563', fontSize: 13, alignSelf: 'center', fontStyle: 'italic' }}>
              {gameState.status === 'waiting' ? 'Game not started yet' : 'No cards in hand'}
            </div>
          )}
        </div>

        {/* Timer + Buttons */}
        <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          {/* Timer */}
          {timer != null && (
            <div style={{ width: 180, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <span style={{ color: '#9ca3af', fontSize: 11 }}>{timer}s</span>
              </div>
              <div style={{ height: 4, background: '#1f2937', borderRadius: 4, overflow: 'hidden' }}>
                <div style={{
                  height: '100%', borderRadius: 4,
                  width: `${timerPct}%`,
                  background: timerPct > 50 ? '#22c55e' : timerPct > 25 ? '#eab308' : '#ef4444',
                  transition: 'width 1s linear, background 0.3s',
                }} />
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {gameState.status === 'playing' && isMyTurn && (
              <>
                <ActionBtn label="CHECK" onClick={() => {}} />
                <ActionBtn label="FOLD" onClick={() => {}} />
                <ActionBtn label="RAISE" onClick={() => {}} />
                <ActionBtn
                  label="PLAY CARD"
                  primary
                  disabled={!selectedCard}
                  onClick={handlePlayCard}
                />
                <ActionBtn label="END TURN" onClick={handleNextTurn} />
              </>
            )}
            {isHost && gameState.status === 'playing' && (
              <ActionBtn label="END GAME" onClick={handleEndGame} danger />
            )}
            {gameState.status === 'waiting' && isHost && players.length >= 2 && (
              <ActionBtn label="START" primary onClick={handleStartGame} />
            )}
          </div>
        </div>
      </div>

      {/* Game log strip */}
      {log.length > 0 && (
        <div style={{
          background: '#0d1117', padding: '4px 16px',
          borderTop: '1px solid rgba(255,255,255,0.04)',
        }}>
          <span style={{ color: '#4b5563', fontSize: 11 }}>{log[log.length - 1]}</span>
        </div>
      )}

      {/* Floating Chat */}
      {showChat && (
        <div style={{
          position: 'fixed', bottom: 140, right: 16,
          width: 288, height: 320,
          borderRadius: 12, overflow: 'hidden',
          border: '1px solid rgba(255,255,255,0.1)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
          zIndex: 50,
        }}>
          <Chat socket={socket} />
        </div>
      )}
    </div>
  );
}

function ActionBtn({ label, onClick, primary = false, danger = false, disabled = false }) {
  return (
    <button
      onClick={!disabled ? onClick : undefined}
      style={{
        padding: '8px 16px',
        borderRadius: 8,
        border: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: 0.5,
        textTransform: 'uppercase',
        opacity: disabled ? 0.4 : 1,
        background: primary ? '#16a34a' : danger ? '#7f1d1d' : '#1f2937',
        color: '#fff',
        transition: 'background 0.15s',
        whiteSpace: 'nowrap',
      }}
      onMouseEnter={e => {
        if (disabled) return;
        e.currentTarget.style.background = primary ? '#15803d' : danger ? '#991b1b' : '#374151';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = primary ? '#16a34a' : danger ? '#7f1d1d' : '#1f2937';
      }}
    >
      {label}
    </button>
  );
}
