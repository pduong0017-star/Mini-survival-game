import React from 'react';

interface IconProps {
  className?: string;
}

export const TitleEmblemSvg: React.FC = () => (
  <svg
    viewBox="0 0 380 124"
    className="w-[300px] sm:w-[370px] h-auto overflow-visible"
    role="img"
    aria-label="Lửa Rừng"
  >
    <defs>
      <filter id="title-shadow" x="-10%" y="-10%" width="120%" height="130%">
        <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#090d0b" floodOpacity="0.85" />
      </filter>
    </defs>

    {/* Crest: Crossed hatchets + flickering campfire silhouette */}
    <g transform="translate(8, 14)" filter="url(#title-shadow)">
      {/* Stone hearth ring base */}
      <ellipse cx="44" cy="78" rx="34" ry="11" fill="#18201d" stroke="#d99a4a" strokeWidth="2.2" />
      {/* Crossed timber logs */}
      <path
        d="M22 76 L66 64 M22 64 L66 76"
        stroke="#7a4e2d"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M22 76 L66 64 M22 64 L66 76"
        stroke="#b07645"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Outer flame */}
      <path
        d="M44 10 C58 28 66 44 62 60 C58 72 30 72 26 60 C22 44 30 28 44 10 Z"
        fill="#ea6a1f"
        stroke="#131916"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Inner flame highlight */}
      <path
        d="M44 27 C52 39 55 49 52 59 C49 65 39 65 36 59 C33 49 36 39 44 27 Z"
        fill="#ffd56b"
      />
      {/* Pine needles framing */}
      <path
        d="M12 52 L22 38 L16 38 L24 24 L27 38 L21 38 L26 52 Z"
        fill="#396646"
        stroke="#111715"
        strokeWidth="1.6"
      />
      <path
        d="M76 52 L66 38 L72 38 L64 24 L61 38 L67 38 L62 52 Z"
        fill="#396646"
        stroke="#111715"
        strokeWidth="1.6"
      />
    </g>

    {/* Wordmark */}
    <g filter="url(#title-shadow)">
      <text
        x="104"
        y="62"
        fill="#f7efe0"
        stroke="#121815"
        strokeWidth="6"
        paintOrder="stroke fill"
        style={{
          fontFamily: "'Bricolage Grotesque', system-ui, sans-serif",
          fontSize: '46px',
          fontWeight: 800,
          letterSpacing: '-0.02em',
        }}
      >
        LỬA RỪNG
      </text>
      <line x1="106" y1="76" x2="346" y2="76" stroke="#d99a4a" strokeWidth="2.2" strokeOpacity="0.8" />
      <text
        x="106"
        y="99"
        fill="#e5c897"
        style={{
          fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
          fontSize: '13.5px',
          fontWeight: 600,
          letterSpacing: '0.14em',
        }}
      >
        SINH TỒN RỪNG THẲM · 3 ĐÊM
      </text>
    </g>
  </svg>
);

export const HeartIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 20.5s-7.5-4.7-9.2-9.2C1.5 7.9 3.9 4.5 7.4 4.5c2 0 3.6 1 4.6 2.5 1-1.5 2.6-2.5 4.6-2.5 3.5 0 5.9 3.4 4.6 6.8-1.7 4.5-9.2 9.2-9.2 9.2z"
      fill="#d94646"
      stroke="#141917"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path d="M6.8 7.6c.9-.8 2.1-.9 3-.3" stroke="#ffb3b3" strokeWidth="1.6" strokeLinecap="round" fill="none" />
  </svg>
);

export const BerryIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M12 6c1.5-2 4-2.5 5.5-2-1 2-2.8 3.2-5 3.2" fill="#4f8c52" stroke="#131916" strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="9.2" cy="13.8" r="4.6" fill="#d9384a" stroke="#141917" strokeWidth="1.9" />
    <circle cx="15.2" cy="14.6" r="4.4" fill="#c42b3d" stroke="#141917" strokeWidth="1.9" />
    <circle cx="12.2" cy="10.2" r="3.9" fill="#e6495a" stroke="#141917" strokeWidth="1.9" />
    <circle cx="11.2" cy="9" r="1.1" fill="#ffc4cb" />
  </svg>
);

export const FlameIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12.2 2.6C16.2 7.2 19 10.6 18.6 15.2c-.3 3.5-3.1 6.2-6.6 6.2s-6.3-2.7-6.6-6.2C5 11.4 7.3 8.8 9.2 6.8c-.1 1.6.6 2.8 1.6 3.2.2-2.7.7-5 1.4-7.4z"
      fill="#ef7b26"
      stroke="#141917"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path
      d="M12 11.2c1.8 2 2.8 3.7 2.5 5.6-.2 1.4-1.2 2.4-2.5 2.4s-2.3-1-2.5-2.4c-.3-1.9.7-3.6 2.5-5.6z"
      fill="#ffe184"
    />
  </svg>
);

export const WoodIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <rect x="3" y="8" width="18" height="8" rx="3.5" fill="#9c6a3f" stroke="#141917" strokeWidth="2" />
    <ellipse cx="18.2" cy="12" rx="2.6" ry="3.6" fill="#d9b282" stroke="#141917" strokeWidth="1.6" />
    <path d="M6.5 10.8h7.5M7.5 13.6h5.5" stroke="#5c3b20" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const StoneIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M4.5 16.5L6.5 8.5L13 5.5L19.5 9.5L18.5 17.5L10.5 19Z"
      fill="#8b9499"
      stroke="#141917"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path d="M13 5.5L11.5 12.5L18.5 17.5" stroke="#535b61" strokeWidth="1.5" fill="none" />
    <path d="M7.8 9.6L12.4 7.4" stroke="#ced6db" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const TurretIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M7 20L10.5 11h3L17 20" stroke="#9c6a3f" strokeWidth="2.4" strokeLinecap="round" fill="none" />
    <path d="M7.5 9.5h9l-1.5 3h-6z" fill="#4c545c" stroke="#141917" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12 3.2c2 2.2 3 3.9 2.4 5.8-.5 1-3.9 1-4.8 0C9 7.1 10 5.4 12 3.2z" fill="#ff9e3b" stroke="#141917" strokeWidth="1.5" />
  </svg>
);

export const BarricadeIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M5 19L9 5M12 19V4M19 19L15 5" stroke="#9c6a3f" strokeWidth="2.8" strokeLinecap="round" />
    <rect x="3.5" y="11" width="17" height="3.2" rx="1" fill="#bd8754" stroke="#141917" strokeWidth="1.6" />
  </svg>
);

export const SunMoonIcon: React.FC<{ phase: 'day' | 'dusk' | 'night'; className?: string }> = ({
  phase,
  className = 'w-5 h-5',
}) => {
  if (phase === 'night') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
        <path
          d="M15.8 4.4a7.8 7.8 0 1 0 3.8 14.5A6.6 6.6 0 0 1 15.8 4.4z"
          fill="#9bc2f0"
          stroke="#11171f"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  const fill = phase === 'dusk' ? '#f2893f' : '#ffd166';
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="4.8" fill={fill} stroke="#141917" strokeWidth="1.8" />
      <path
        d="M12 2.5v2.4M12 19.1v2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.5 12h2.4M19.1 12h2.4M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7"
        stroke={fill}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
};
