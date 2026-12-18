/** Marca FixMyCity: pin de ubicación amarillo con llave amarilla sobre círculo negro (colores de obra) y nombre en dos pesos. Dibujo propio. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="28 40 960 960" aria-hidden="true" focusable="false">
      <path d="M510 980C495 980 485 974 478 965C330 780 215 640 190 575C165 510 155 455 155 408C155 220 313 55 510 55C707 55 862 220 862 408C862 455 852 510 826 575C800 640 690 780 540 965C533 974 525 980 510 980Z" fill="#FFC400"/><ellipse cx="508" cy="416" rx="259" ry="268" fill="#111111"/><circle cx="509" cy="408" r="172" fill="#FFC400"/><path d="M440 480H577V628Q577 636 569 636Q510 642 448 636Q440 636 440 628Z" fill="#FFC400"/><path d="M443 200H583V352Q583 372 568 380L530 402Q510 412 490 402L452 380Q443 372 443 352Z" fill="#111111"/>
    </svg>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 leading-none">
      <LogoMark size={size} />
      <span className="text-2xl tracking-tight">
        <span className="font-light text-[#FFC400]">Fix</span><span className="font-black text-white">MyCity</span>
      </span>
    </span>
  );
}
