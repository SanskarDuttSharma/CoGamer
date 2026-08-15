import { SUIT_SYMBOLS, SUIT_COLORS } from '../../utils/deck.js';

// size configs: [width, height, rankSize, symbolSize]
const SIZES = {
  sm:  { w: 40,  h: 56,  rank: 10, sym: 14 },
  md:  { w: 56,  h: 80,  rank: 12, sym: 20 },
  lg:  { w: 68,  h: 96,  rank: 14, sym: 26 },
  hand:{ w: 62,  h: 88,  rank: 13, sym: 22 },
};

export function Card({ card, faceDown = false, selected = false, onClick, disabled = false, size = 'md' }) {
  const s = SIZES[size] ?? SIZES.md;
  const colorClass = card ? SUIT_COLORS[card.suit] : '';
  const symbol = card ? SUIT_SYMBOLS[card.suit] : '';

  if (faceDown || !card) {
    return (
      <div
        style={{
          width: s.w, height: s.h,
          borderRadius: 6,
          border: '2px solid #374151',
          backgroundImage: 'repeating-linear-gradient(45deg, #1e3a5f 0, #1e3a5f 2px, #1a2e4a 0, #1a2e4a 50%)',
          backgroundSize: '8px 8px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <span style={{ color: '#3b82f6', fontSize: s.sym }}>?</span>
      </div>
    );
  }

  return (
    <div
      onClick={!disabled ? onClick : undefined}
      className={`${colorClass} transition-transform duration-150`}
      style={{
        width: s.w,
        height: s.h,
        borderRadius: 6,
        border: selected ? '2px solid #facc15' : '2px solid #d1d5db',
        background: '#ffffff',
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '3px 4px',
        cursor: !disabled && onClick ? 'pointer' : 'default',
        transform: selected ? 'translateY(-14px)' : 'none',
        boxShadow: selected ? '0 8px 20px rgba(250,204,21,0.4)' : '0 2px 6px rgba(0,0,0,0.3)',
        userSelect: 'none',
        zIndex: selected ? 10 : 1,
        position: 'relative',
      }}
    >
      <div style={{ fontSize: s.rank, fontWeight: 700, lineHeight: 1 }}>{card.rank}</div>
      <div style={{ fontSize: s.sym, textAlign: 'center', lineHeight: 1 }}>{symbol}</div>
      <div style={{ fontSize: s.rank, fontWeight: 700, lineHeight: 1, alignSelf: 'flex-end', transform: 'rotate(180deg)' }}>{card.rank}</div>
    </div>
  );
}

export function DeckPile({ count, onDraw, canDraw = false }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div
        onClick={canDraw ? onDraw : undefined}
        style={{
          width: 62, height: 88,
          borderRadius: 6,
          border: canDraw ? '2px solid #facc15' : '2px solid #4b5563',
          backgroundImage: 'repeating-linear-gradient(45deg, #1e3a5f 0, #1e3a5f 2px, #1a2e4a 0, #1a2e4a 50%)',
          backgroundSize: '8px 8px',
          cursor: canDraw ? 'pointer' : 'default',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: canDraw ? '0 0 8px rgba(250,204,21,0.3)' : 'none',
          transition: 'all 0.15s',
        }}
      >
        <span style={{ color: '#fff', fontWeight: 700, fontSize: 18 }}>{count}</span>
      </div>
      <div style={{ color: '#9ca3af', fontSize: 10, textAlign: 'center', lineHeight: 1.2 }}>DRAW<br />DECK</div>
    </div>
  );
}

export function DiscardPile({ topCard }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <div style={{ position: 'relative', width: 62, height: 88 }}>
        {/* Stack effect */}
        {[8, 4, 0].map((offset, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: -offset * 0.5,
              left: offset * 0.3,
              width: 62, height: 88,
              borderRadius: 6,
              border: '2px solid #4b5563',
              backgroundImage: 'repeating-linear-gradient(45deg, #1e3a5f 0, #1e3a5f 2px, #1a2e4a 0, #1a2e4a 50%)',
              backgroundSize: '8px 8px',
            }}
          />
        ))}
        {topCard && (
          <div style={{ position: 'absolute', top: 0, left: 0 }}>
            <Card card={topCard} size="hand" />
          </div>
        )}
        {!topCard && (
          <div style={{
            position: 'absolute', top: 0, left: 0,
            width: 62, height: 88, borderRadius: 6,
            border: '2px dashed #4b5563',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ color: '#6b7280', fontSize: 9, textAlign: 'center' }}>DISCARD<br />PILE</span>
          </div>
        )}
      </div>
      <div style={{ color: '#9ca3af', fontSize: 10, textAlign: 'center', lineHeight: 1.2 }}>DISCARD<br />PILE</div>
    </div>
  );
}

export function CommunitySlot({ card, label }) {
  if (card) return <Card card={card} size="lg" />;
  return (
    <div style={{
      width: 68, height: 96,
      borderRadius: 6,
      border: '2px dashed rgba(255,255,255,0.2)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: 11, fontWeight: 600, letterSpacing: 1 }}>{label}</span>
    </div>
  );
}
