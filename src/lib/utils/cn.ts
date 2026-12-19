import { clsx, type ClassValue } from "clsx";
export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}
export function fmt(n: number, digits = 0) {
  return n.toLocaleString("es-ES", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
