import React from 'react';

export const CherryBlossomDecor: React.FC = () => {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      {/* Top-left branch near sidebar */}
      <svg
        className="hidden lg:block absolute top-0 left-[175px] w-44 h-44 opacity-80"
        viewBox="0 0 180 180"
        fill="none"
      >
        <path
          d="M-10 10 C 30 35, 65 55, 110 95 M 40 42 C 55 20, 75 12, 95 8 M 65 60 C 85 55, 105 62, 125 52"
          stroke="#4E1C2A"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {[
          [32, 34, 7],
          [50, 26, 6],
          [72, 18, 8],
          [94, 12, 5.5],
          [58, 52, 7.5],
          [82, 58, 6.5],
          [104, 56, 7],
          [96, 84, 6],
          [114, 94, 5],
        ].map(([cx, cy, r], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={r} fill="#9E1938" opacity="0.88" />
            <circle cx={cx - 1.5} cy={cy - 1.5} r={r * 0.45} fill="#D94B6A" opacity="0.7" />
          </g>
        ))}
      </svg>

      {/* Bottom-right branch */}
      <svg
        className="hidden lg:block absolute bottom-0 right-0 w-48 h-48 opacity-80"
        viewBox="0 0 200 200"
        fill="none"
      >
        <path
          d="M210 185 C 165 155, 135 130, 95 95 M 160 150 C 145 170, 125 182, 105 188 M 135 125 C 115 130, 95 120, 75 128"
          stroke="#4E1C2A"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {[
          [175, 160, 7],
          [155, 145, 8],
          [135, 168, 6],
          [112, 182, 7],
          [128, 125, 7.5],
          [102, 122, 6.5],
          [82, 126, 6],
          [98, 98, 5.5],
        ].map(([cx, cy, r], i) => (
          <g key={i}>
            <circle cx={cx} cy={cy} r={r} fill="#9E1938" opacity="0.88" />
            <circle cx={cx - 1.5} cy={cy - 1.5} r={r * 0.45} fill="#D94B6A" opacity="0.7" />
          </g>
        ))}
      </svg>
    </div>
  );
};
