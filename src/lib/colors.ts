// Couleurs proposées aux joueurs, réglées pour rester lisibles sur fond sombre
export const PLAYER_COLORS = [
  { hex: "#f2c14e", name: "Sodium" },
  { hex: "#4fb3e8", name: "Glacier" },
  { hex: "#e8594f", name: "Feu arrière" },
  { hex: "#6cc98a", name: "Bambou" },
  { hex: "#c48df0", name: "Glycine" },
  { hex: "#f08a4b", name: "Kaki" },
  { hex: "#5fd0c4", name: "Jade" },
  { hex: "#ef7fb0", name: "Sakura" },
  { hex: "#d9d9d9", name: "Argent" },
] as const;

export function isHexColor(v: string) {
  return /^#[0-9a-f]{6}$/i.test(v);
}
