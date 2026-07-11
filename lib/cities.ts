import type { Location } from "./types"

// Trajets de fret lourd = liaisons inter-villes ; un sélecteur de ville
// suffit (contrairement au dernier kilomètre de CargoExpress qui a besoin
// d'une carte interactive précise).
export const MOROCCO_CITIES: Location[] = [
  { adresse: "Casablanca", lat: 33.5731, lng: -7.5898 },
  { adresse: "Rabat", lat: 34.0209, lng: -6.8416 },
  { adresse: "Marrakech", lat: 31.6295, lng: -7.9811 },
  { adresse: "Fès", lat: 34.0181, lng: -5.0078 },
  { adresse: "Tanger", lat: 35.7595, lng: -5.8340 },
  { adresse: "Agadir", lat: 30.4278, lng: -9.5981 },
  { adresse: "Meknès", lat: 33.8935, lng: -5.5473 },
  { adresse: "Oujda", lat: 34.6805, lng: -1.9086 },
  { adresse: "Kénitra", lat: 34.2610, lng: -6.5802 },
  { adresse: "Tétouan", lat: 35.5785, lng: -5.3684 },
  { adresse: "Safi", lat: 32.2994, lng: -9.2372 },
  { adresse: "El Jadida", lat: 33.2316, lng: -8.5007 },
  { adresse: "Beni Mellal", lat: 32.3373, lng: -6.3498 },
  { adresse: "Nador", lat: 35.1681, lng: -2.9287 },
  { adresse: "Settat", lat: 33.0010, lng: -7.6166 },
  { adresse: "Khouribga", lat: 32.8811, lng: -6.9063 },
  { adresse: "Laâyoune", lat: 27.1418, lng: -13.1873 },
]

export function findCity(adresse: string): Location | undefined {
  return MOROCCO_CITIES.find(c => c.adresse === adresse)
}
