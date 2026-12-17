/** Marca FixMyCity: pin de ubicación con llave (trabajo + lugar) y nombre en dos pesos. Dibujo propio. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M32 2C19.8 2 10 11.8 10 24c0 15.5 22 38 22 38s22-22.5 22-38C54 11.8 44.2 2 32 2z" fill="#FFFFFF" />
      <g transform="translate(32 24) rotate(45)" fill="#111111"><rect x="-3.4" y="-11" width="6.8" height="27" rx="3.4"/><circle cx="0" cy="-11" r="9.6"/><rect x="-3.7" y="-22" width="7.4" height="12.5" rx="1.6" fill="#FFFFFF"/></g>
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
