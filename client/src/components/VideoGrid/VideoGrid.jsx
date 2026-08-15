import { useEffect, useRef } from 'react';

export function VideoTile({ stream, label, muted = false, chips, cardCount, isActive = false }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div
      className={`relative rounded-lg overflow-hidden select-none transition-all`}
      style={{
        width: 110,
        border: isActive ? '2px solid #facc15' : '2px solid rgba(255,255,255,0.08)',
        background: '#111827',
        boxShadow: isActive ? '0 0 12px rgba(250,204,21,0.3)' : '0 2px 8px rgba(0,0,0,0.5)',
      }}
    >
      {/* Video area */}
      <div className="relative" style={{ height: 74, background: '#1f2937' }}>
        {stream ? (
          <video ref={videoRef} autoPlay playsInline muted={muted} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
        )}
        {/* Camera + mic icons */}
        <div className="absolute top-1 right-1 flex gap-1">
          <div className="bg-black/60 rounded p-0.5">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-2.5 h-2.5 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.36a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </div>
          <div className="bg-black/60 rounded p-0.5">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-2.5 h-2.5 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          </div>
        </div>
      </div>

      {/* Name + stats row */}
      <div className="px-2 py-1.5 flex items-center gap-1.5" style={{ background: '#0f172a' }}>
        {/* Shield badge */}
        <div className="shrink-0 w-5 h-5 rounded-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#1d4ed8,#1e40af)' }}>
          <span className="text-white" style={{ fontSize: 8, fontWeight: 800 }}>$</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-white font-semibold truncate" style={{ fontSize: 10 }}>{label}</div>
          {chips != null && <div className="text-yellow-400" style={{ fontSize: 9 }}>CHIPS: ${chips.toLocaleString()}</div>}
          {chips == null && cardCount != null && <div className="text-gray-400" style={{ fontSize: 9 }}>CARDS: {cardCount}</div>}
        </div>
        {/* Mic icon bottom right */}
        <div className="shrink-0">
          <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
          </svg>
        </div>
      </div>
    </div>
  );
}

export function LocalVideoTile({ stream, label }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="relative rounded-lg overflow-hidden" style={{ width: 110, border: '2px solid rgba(255,255,255,0.1)', background: '#111827' }}>
      <div className="absolute top-1 left-1 z-10 bg-blue-600 text-white rounded px-1.5" style={{ fontSize: 9, fontWeight: 700 }}>YOU</div>
      <div style={{ height: 74, background: '#1f2937' }}>
        {stream ? (
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
        )}
      </div>
      <div className="px-2 py-1" style={{ background: '#0f172a' }}>
        <div className="text-white font-semibold truncate" style={{ fontSize: 10 }}>{label}</div>
      </div>
    </div>
  );
}
