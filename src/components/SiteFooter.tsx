const HEX = [[20, 2], [35.6, 11], [35.6, 29], [20, 38], [4.4, 29], [4.4, 11]];

/** Hexágono con una letra, al estilo del sello de KAIA; el color lo pone cada marca. */
function HexLetter({ letter, color }: { letter: string; color: string }) {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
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
    <footer className="border-t border-white/15 bg-black px-4 py-8 text-white">
      <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[auto_auto_1fr] md:items-start">
        <div>
          <p className="text-lg font-light text-white/70">Built by</p>
          <p className="mt-2 flex items-center gap-2">
            <HexLetter letter="G" color={YELLOW} />
            <span className="text-2xl tracking-tight"><span className="font-black" style={{ color: YELLOW }}>G</span><span className="font-black">AIA</span></span>
          </p>
        </div>
        <div>
          <p className="text-lg font-light text-white/70">Powered by</p>
          <p className="mt-2 flex items-center gap-2">
            <HexLetter letter="K" color={GREEN} />
            <span className="text-2xl tracking-tight"><span className="font-black" style={{ color: GREEN }}>K</span><span className="font-black">AIA</span><span className="font-light">-BOLIVIA S.R.L.</span></span>
          </p>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-white/60 md:justify-self-end">
          <span className="text-white">FixMyCity</span> es una submarca de <span className="text-white">GAIA</span>. <span className="text-white">GAIA</span> (Government Artificial Intelligence Agent) es parte del ecosistema agéntico desarrollado por <span className="text-white">KAIA-BOLIVIA S.R.L.</span>, empresa registrada en Bolivia (710907028).
        </p>
      </div>
    </footer>
  );
}
