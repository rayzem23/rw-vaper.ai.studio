const BULBS = [
  { color: '#FF3B3B', halo: 'rgba(255,59,59,0.9)' },
  { color: '#FFD166', halo: 'rgba(255,209,102,0.95)' },
  { color: '#22C55E', halo: 'rgba(34,197,94,0.9)' },
  { color: '#7DD3FC', halo: 'rgba(125,211,252,0.95)' },
];

export function HolidayLights() {
  const count = 24;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -bottom-[16px] z-40 h-5 overflow-hidden"
    >
      {/* Fio ondulado de pinheiro/guirlanda */}
      <svg
        viewBox="0 0 1200 20"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-3 w-full"
      >
        <path
          d="M0,2 Q50,15 100,2 T200,2 T300,2 T400,2 T500,2 T600,2 T700,2 T800,2 T900,2 T1000,2 T1100,2 T1200,2"
          fill="none"
          stroke="#14532D"
          strokeWidth="2.4"
        />
        <path
          d="M0,2 Q50,15 100,2 T200,2 T300,2 T400,2 T500,2 T600,2 T700,2 T800,2 T900,2 T1000,2 T1100,2 T1200,2"
          fill="none"
          stroke="#22C55E"
          strokeWidth="0.9"
          opacity="0.45"
        />
      </svg>

      {/* Lâmpadas pisca-pisca luminosas */}
      <div className="relative flex h-full items-start justify-around px-2">
        {Array.from({ length: count }).map((_, idx) => {
          const bulb = BULBS[idx % BULBS.length];
          const delay = `${(idx % 4) * 0.45}s`;
          const drop = idx % 2 === 0 ? '4px' : '9px';
          return (
            <span
              key={idx}
              className="holiday-bulb relative flex flex-col items-center"
              style={{
                marginTop: drop,
                animationDelay: delay,
              }}
            >
              <span className="h-[4px] w-[5px] rounded-t-sm bg-emerald-950" />
              <span
                className="h-[10px] w-[8px] rounded-full"
                style={{
                  backgroundColor: bulb.color,
                  boxShadow: `0 0 10px 2px ${bulb.halo}, 0 0 20px 4px ${bulb.halo}`,
                }}
              />
            </span>
          );
        })}
      </div>
    </div>
  );
}
