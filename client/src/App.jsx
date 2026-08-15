import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import { Lobby } from './components/Lobby/Lobby.jsx';
import { GameRoom } from './components/GameRoom/GameRoom.jsx';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || 'http://localhost:3001';

export default function App() {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [session, setSession] = useState(null); // { roomId, localPlayer, players }

  useEffect(() => {
    const socket = io(SERVER_URL);
    socketRef.current = socket;
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    return () => socket.disconnect();
  }, []);

  if (!connected) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950 text-gray-400">
        Connecting to server...
      </div>
    );
  }

  if (!session) {
    return <Lobby socket={socketRef.current} onJoined={setSession} />;
  }

  return (
    <GameRoom
      socket={socketRef.current}
      roomId={session.roomId}
      localPlayer={session.localPlayer}
      initialPlayers={session.players}
    />
  );
}
