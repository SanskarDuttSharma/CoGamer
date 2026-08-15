import { useState } from 'react';

export function Lobby({ socket, onJoined }) {
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [mode, setMode] = useState(null); // 'create' | 'join'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = () => {
    if (!name.trim()) return setError('Enter your name');
    setLoading(true);
    socket.emit('room:create', { playerName: name.trim() }, (res) => {
      setLoading(false);
      if (res.success) onJoined({ roomId: res.roomId, localPlayer: res.player, players: [res.player] });
      else setError(res.error ?? 'Failed to create room');
    });
  };

  const handleJoin = () => {
    if (!name.trim()) return setError('Enter your name');
    if (!roomCode.trim()) return setError('Enter a room code');
    setLoading(true);
    socket.emit('room:join', { roomId: roomCode.trim().toUpperCase(), playerName: name.trim() }, (res) => {
      setLoading(false);
      if (res.success) onJoined({ roomId: res.roomId, localPlayer: res.player, players: res.players });
      else setError(res.error ?? 'Failed to join room');
    });
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#0f1923',
    }}>
      <div style={{
        background: '#141e2b', border: '1px solid rgba(255,255,255,0.08)',
        borderRadius: 16, padding: '36px 32px', width: 360,
        boxShadow: '0 20px 60px rgba(0,0,0,0.6)',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 6 }}>
            <div style={{
              width: 36, height: 36, borderRadius: 8, background: '#2563eb',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <svg xmlns="http://www.w3.org/2000/svg" style={{ width: 20, height: 20 }} fill="white" viewBox="0 0 24 24">
                <path d="M4 4h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4zM4 10h4v4H4zm6 0h4v4h-4zm6 0h4v4h-4z"/>
              </svg>
            </div>
            <span style={{ color: '#fff', fontWeight: 800, fontSize: 20, letterSpacing: 2 }}>SYNC DECK</span>
          </div>
          <p style={{ color: '#6b7280', fontSize: 13, margin: 0 }}>Play card games with your group over video</p>
        </div>

        {/* Name input */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ display: 'block', color: '#9ca3af', fontSize: 11, fontWeight: 600, letterSpacing: 1, marginBottom: 6, textTransform: 'uppercase' }}>Your Name</label>
          <input
            style={{
              width: '100%', background: '#1f2937', border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 8, padding: '10px 12px', color: '#fff', fontSize: 14,
              outline: 'none', boxSizing: 'border-box',
            }}
            placeholder="Enter your name"
            value={name}
            onChange={e => { setName(e.target.value); setError(''); }}
            onFocus={e => (e.target.style.borderColor = '#2563eb')}
            onBlur={e => (e.target.style.borderColor = 'rgba(255,255,255,0.1)')}
          />
        </div>

        {/* Mode selection */}
        {!mode && (
          <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
            <button
              onClick={() => setMode('create')}
              style={{
                flex: 1, background: '#16a34a', color: '#fff', border: 'none',
                borderRadius: 8, padding: '11px 0', fontSize: 13, fontWeight: 700,
                cursor: 'pointer', letterSpacing: 0.5,
              }}
              onMouseEnter={e => (e.target.style.background = '#15803d')}
              onMouseLeave={e => (e.target.style.background = '#16a34a')}
            >
              Create Room
            </button>
            <button
              onClick={() => setMode('join')}
              style={{
                flex: 1, background: '#1f2937', color: '#fff', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 8, padding: '11px 0', fontSize: 13, fontWeight: 700,
                cursor: 'pointer', letterSpacing: 0.5,
              }}
              onMouseEnter={e => (e.target.style.background = '#374151')}
              onMouseLeave={e => (e.target.style.background = '#1f2937')}
            >
              Join Room
            </button>
          </div>
        )}

        {mode === 'create' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
            <button
              onClick={handleCreate}
              disabled={loading}
              style={{
                width: '100%', background: loading ? '#374151' : '#16a34a', color: '#fff', border: 'none',
                borderRadius: 8, padding: '11px 0', fontSize: 13, fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Creating...' : 'Create & Enter Room'}
            </button>
            <button onClick={() => setMode(null)}
              style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: 12, cursor: 'pointer' }}>
              ← Back
            </button>
          </div>
        )}

        {mode === 'join' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 8 }}>
            <div>
              <label style={{ display: 'block', color: '#9ca3af', fontSize: 11, fontWeight: 600, letterSpacing: 1, marginBottom: 6, textTransform: 'uppercase' }}>Room Code</label>
              <input
                style={{
                  width: '100%', background: '#1f2937', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8, padding: '10px 12px', color: '#fff', fontSize: 16,
                  outline: 'none', boxSizing: 'border-box', fontFamily: 'monospace',
                  letterSpacing: 4, textTransform: 'uppercase', textAlign: 'center',
                }}
                placeholder="AB12CD"
                value={roomCode}
                onChange={e => { setRoomCode(e.target.value.toUpperCase()); setError(''); }}
                maxLength={6}
                onFocus={e => (e.target.style.borderColor = '#2563eb')}
                onBlur={e => (e.target.style.borderColor = 'rgba(255,255,255,0.1)')}
              />
            </div>
            <button
              onClick={handleJoin}
              disabled={loading}
              style={{
                width: '100%', background: loading ? '#374151' : '#16a34a', color: '#fff', border: 'none',
                borderRadius: 8, padding: '11px 0', fontSize: 13, fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Joining...' : 'Join Room'}
            </button>
            <button onClick={() => setMode(null)}
              style={{ background: 'none', border: 'none', color: '#6b7280', fontSize: 12, cursor: 'pointer' }}>
              ← Back
            </button>
          </div>
        )}

        {error && (
          <p style={{ color: '#ef4444', fontSize: 12, textAlign: 'center', marginTop: 12, marginBottom: 0 }}>{error}</p>
        )}
      </div>
    </div>
  );
}
