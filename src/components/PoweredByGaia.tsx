/** Sello «Powered by GAIA»: hexágono con la G en amarillo, como el sello de KAIA Bolivia. */
export function PoweredByGaia() {
  const pts = [[20, 2], [35.6, 11], [35.6, 29], [20, 38], [4.4, 29], [4.4, 11]];
  return (
    <footer className="bg-[#141414] px-4 py-5 text-white">
      <p className="mx-auto flex max-w-5xl items-center justify-center gap-3">
        <span className="text-lg font-light text-white/80">Powered by</span>
        <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
          <polygon points={pts.map((p) => p.join(",")).join(" ")} fill="#FFC400" fillOpacity="0.14" stroke="#FFC400" strokeWidth="2.2" strokeLinejoin="round" />
          {pts.filter((_, i) => i % 3 === 0).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill="#FFC400" />)}
          <text x="20" y="26.5" textAnchor="middle" fontFamily="Arial,Helvetica,sans-serif" fontSize="19" fontWeight="900" fill="#FFC400">G</text>
        </svg>
        <span className="text-2xl tracking-tight"><span className="font-black text-[#FFC400]">G</span><span className="font-black text-white">AIA</span></span>
      </p>
    </footer>
  );
}
