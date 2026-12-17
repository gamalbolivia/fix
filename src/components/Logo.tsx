/** Marca FixMyCity: pin de ubicación con llave (trabajo + lugar) y nombre en dos pesos. Dibujo propio. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M32 2C19.8 2 10 11.8 10 24c0 15.5 22 38 22 38s22-22.5 22-38C54 11.8 44.2 2 32 2z" fill="#FFC400" />
      <g transform="translate(32 24) rotate(45) scale(1.2)" fill="#111111"><rect x="-3" y="-8" width="6" height="23.25" rx="3"/><circle cx="0" cy="-7.75" r="7.5"/><rect x="-2.8" y="-15.5" width="5.6" height="9" fill="#FFC400"/></g>
    </svg>
  );
}

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2 leading-none">
      <LogoMark size={size} />
      <span className="text-2xl tracking-tight">
        <span className="font-light text-[#FFC400]">FixMy</span><span className="font-black text-white">City</span>
      </span>
    </span>
  );
}
