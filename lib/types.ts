export type Role = "client" | "transporteur" | "admin"
export type VehiculeType = "camion" | "semi_remorque"
export type RetourStatut = "disponible" | "reserve" | "affecte" | "termine" | "annule"
export type AffectationStatut = "en_attente" | "confirmee" | "en_cours" | "terminee" | "annulee"

export interface Profile {
  id: string
  nom: string
  telephone: string
  email?: string
  role: Role
  createdAt: string
}

export interface Location {
  adresse: string
  lat: number
  lng: number
}

export interface Vehicule {
  id: string
  transporteurId: string
  type: VehiculeType
  capaciteKg: number
  capaciteM3: number
  plaque: string
  photoUrl?: string
  createdAt: string
}

export interface RetourVide {
  id: string
  transporteurId: string
  transporteurNom: string
  transporteurTelephone: string
  vehiculeId: string
  vehiculeType: VehiculeType
  capaciteKg: number
  capaciteM3: number
  origine: Location
  destination: Location
  dateDispo: string // ISO date
  prixSuggere: number
  statut: RetourStatut
  notes?: string
  createdAt: string
}

export interface Affectation {
  id: string
  retourId: string
  clientId: string
  clientNom: string
  clientTelephone: string
  cargoDescription: string
  poidsKg?: number
  volumeM3?: number
  prix: number
  statut: AffectationStatut
  creePar: "client" | "admin"
  adminId?: string
  createdAt: string
}

// Vue jointe pratique pour l'affichage (retour + son affectation active s'il y en a une)
export interface RetourAvecAffectation extends RetourVide {
  affectation?: Affectation
}
