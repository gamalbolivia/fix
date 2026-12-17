/** Marca FixMyCity: pin de ubicación con llave (trabajo + lugar) y nombre en dos pesos. Dibujo propio. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <path d="M32 2C19.8 2 10 11.8 10 24c0 15.5 22 38 22 38s22-22.5 22-38C54 11.8 44.2 2 32 2z" fill="#FFC400" />
      <g transform="rotate(45 32 25)" fill="#111111">
        <rect x="29" y="16" width="6" height="22" rx="3" />
        <circle cx="32" cy="15" r="7.5" />
        <rect x="29.2" y="5" width="5.6" height="9" fill="#FFC400" />
      </g>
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
