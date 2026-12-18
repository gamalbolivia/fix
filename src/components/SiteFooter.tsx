const HEX = [[20, 2], [35.6, 11], [35.6, 29], [20, 38], [4.4, 29], [4.4, 11]];

/** Hexágono con una letra, al estilo del sello de KAIA; el color lo pone cada marca. */
function HexLetter({ letter, color }: { letter: string; color: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <polygon points={HEX.map((p) => p.join(",")).join(" ")} fill={color} fillOpacity="0.14" stroke={color} strokeWidth="2.2" strokeLinejoin="round" />
      {HEX.filter((_, i) => i % 3 === 0).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill={color} />)}
      <text x="20" y="26.5" textAnchor="middle" fontFamily="Arial,Helvetica,sans-serif" fontSize="19" fontWeight="900" fill={color}>{letter}</text>
    </svg>
  );
}

const YELLOW = "#FFC400"; // GAIA
const GREEN = "#2DD4A7";  // KAIA

export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-black px-4 py-5 text-white">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 text-center">
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm">
          <p className="flex items-center gap-1.5">
            <span className="font-light text-white/60">Built by</span>
            <HexLetter letter="G" color={YELLOW} />
            <span className="tracking-tight"><span className="font-extrabold" style={{ color: YELLOW }}>G</span><span className="font-extrabold">AIA</span></span>
          </p>
          <p className="flex items-center gap-1.5">
            <span className="font-light text-white/60">Powered by</span>
            <HexLetter letter="K" color={GREEN} />
            <span className="tracking-tight"><span className="font-extrabold" style={{ color: GREEN }}>K</span><span className="font-extrabold">AIA</span><span className="font-light">-BOLIVIA S.R.L.</span></span>
          </p>
        </div>
        <p className="max-w-2xl text-xs leading-relaxed text-white/45">
          <span className="text-white/70">FixMyCity</span> es una submarca de <span className="text-white/70">GAIA</span>. <span className="text-white/70">GAIA</span> (Government Artificial Intelligence Agent) es parte del ecosistema agéntico desarrollado por <span className="text-white/70">KAIA-BOLIVIA S.R.L.</span>, empresa registrada en Bolivia (710907028).
        </p>
      </div>
    </footer>
  );
}
