import { useState, useEffect, useRef } from 'react';

export function Chat({ socket }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!socket) return;
    const handler = (msg) => setMessages(prev => [...prev, msg]);
    socket.on('chat:message', handler);
    return () => socket.off('chat:message', handler);
  }, [socket]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = () => {
    if (!input.trim()) return;
    socket.emit('chat:message', { message: input.trim() });
    setInput('');
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 rounded-lg border border-gray-700">
      <div className="px-3 py-2 border-b border-gray-700 text-sm font-semibold text-gray-300">Chat</div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1 text-sm">
        {messages.map((m, i) => (
          <div key={i}>
            <span className="font-semibold text-yellow-400">{m.from}: </span>
            <span className="text-gray-200">{m.message}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>
      <div className="p-2 border-t border-gray-700 flex gap-2">
        <input
          className="flex-1 bg-gray-800 rounded px-2 py-1 text-sm text-white outline-none focus:ring-1 focus:ring-yellow-400"
          placeholder="Type a message..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
        />
        <button
          onClick={send}
          className="bg-yellow-500 hover:bg-yellow-400 text-black text-sm font-semibold px-3 py-1 rounded"
        >
          Send
        </button>
      </div>
    </div>
  );
}
