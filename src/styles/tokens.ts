export const colors = {
  // Paleta de obra: amarillo de señal con texto casi negro, naranja de cono como acento, asfalto de fondo oscuro.
  light: { background: "#FFFFFF", text: "#111111", primary: "#FFC400", onPrimary: "#111111", accent: "#F26B0F" },
  dark: { background: "#0D0D0D", text: "#F5F5F0", primary: "#FFC400", onPrimary: "#111111", accent: "#FF8A3D" },
} as const;

/** Tamaño mínimo (px) de cualquier botón o campo tocable. */
export const touchTarget = 48;
