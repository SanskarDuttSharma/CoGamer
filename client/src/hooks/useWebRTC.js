import { useEffect, useRef, useState, useCallback } from 'react';
import SimplePeer from 'simple-peer';

/**
 * Manages WebRTC peer connections for group video.
 * Each player gets a peer connection when they join the room.
 *
 * @param {Object} socket - Socket.io socket instance
 * @param {string|null} roomId - Current room ID
 * @param {string|null} localPlayerId - Own socket ID
 */
export function useWebRTC(socket, roomId, localPlayerId) {
  const [localStream, setLocalStream] = useState(null);
  const [remoteStreams, setRemoteStreams] = useState({}); // { peerId: MediaStream }
  const peersRef = useRef({}); // { peerId: SimplePeer }
  const localStreamRef = useRef(null);

  // Start camera + mic
  const startMedia = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch (err) {
      console.warn('Media access denied:', err);
      return null;
    }
  }, []);

  const stopMedia = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }
  }, []);

  // Create peer connection to a remote player
  const createPeer = useCallback((peerId, initiator, stream) => {
    const peer = new SimplePeer({
      initiator,
      stream: stream || undefined,
      trickle: true,
    });

    peer.on('signal', (data) => {
      if (data.type === 'offer') {
        socket.emit('webrtc:offer', { to: peerId, offer: data });
      } else if (data.type === 'answer') {
        socket.emit('webrtc:answer', { to: peerId, answer: data });
      } else {
        socket.emit('webrtc:ice-candidate', { to: peerId, candidate: data });
      }
    });

    peer.on('stream', (remoteStream) => {
      setRemoteStreams(prev => ({ ...prev, [peerId]: remoteStream }));
    });

    peer.on('close', () => {
      setRemoteStreams(prev => {
        const next = { ...prev };
        delete next[peerId];
        return next;
      });
      delete peersRef.current[peerId];
    });

    peer.on('error', (err) => console.warn(`Peer error [${peerId}]:`, err));

    peersRef.current[peerId] = peer;
    return peer;
  }, [socket]);

  const destroyPeer = useCallback((peerId) => {
    if (peersRef.current[peerId]) {
      peersRef.current[peerId].destroy();
      delete peersRef.current[peerId];
    }
    setRemoteStreams(prev => {
      const next = { ...prev };
      delete next[peerId];
      return next;
    });
  }, []);

  // Connect to an existing player (called when we join and they're already there)
  const connectToPeer = useCallback((peerId) => {
    if (!localStreamRef.current) return;
    if (peersRef.current[peerId]) return; // already connected
    createPeer(peerId, true, localStreamRef.current);
  }, [createPeer]);

  useEffect(() => {
    if (!socket) return;

    const onOffer = ({ from, offer }) => {
      if (peersRef.current[from]) {
        peersRef.current[from].signal(offer);
      } else {
        const peer = createPeer(from, false, localStreamRef.current);
        peer.signal(offer);
      }
    };

    const onAnswer = ({ from, answer }) => {
      peersRef.current[from]?.signal(answer);
    };

    const onIceCandidate = ({ from, candidate }) => {
      peersRef.current[from]?.signal(candidate);
    };

    const onPlayerLeft = ({ playerId }) => {
      destroyPeer(playerId);
    };

    socket.on('webrtc:offer', onOffer);
    socket.on('webrtc:answer', onAnswer);
    socket.on('webrtc:ice-candidate', onIceCandidate);
    socket.on('room:playerLeft', onPlayerLeft);

    return () => {
      socket.off('webrtc:offer', onOffer);
      socket.off('webrtc:answer', onAnswer);
      socket.off('webrtc:ice-candidate', onIceCandidate);
      socket.off('room:playerLeft', onPlayerLeft);
    };
  }, [socket, createPeer, destroyPeer]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      Object.keys(peersRef.current).forEach(id => peersRef.current[id].destroy());
      stopMedia();
    };
  }, [stopMedia]);

  return { localStream, remoteStreams, startMedia, stopMedia, connectToPeer, destroyPeer };
}
