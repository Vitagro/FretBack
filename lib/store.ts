import { supabase } from "./supabase"
import type { Profile, Role, Vehicule, VehiculeType, RetourVide, RetourStatut, Affectation, AffectationStatut, Location } from "./types"

// ── Session locale (par appareil, comme CargoExpress) ──────────────────────
const SESSION_KEY = "fretback_current_user"

export function getCurrentUser(): Profile | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function setCurrentUser(profile: Profile): void {
  if (typeof window === "undefined") return
  localStorage.setItem(SESSION_KEY, JSON.stringify(profile))
}

export function clearCurrentUser(): void {
  if (typeof window === "undefined") return
  localStorage.removeItem(SESSION_KEY)
}

// ── Profils (partagés via Supabase — fretback_profiles) ────────────────────
export async function createProfile(data: { nom: string; telephone: string; email?: string; role: Role }): Promise<Profile> {
  const profile: Profile = {
    id: crypto.randomUUID(),
    nom: data.nom,
    telephone: data.telephone,
    email: data.email,
    role: data.role,
    createdAt: new Date().toISOString(),
  }
  const { error } = await supabase.from("fretback_profiles").insert([{
    id: profile.id,
    nom: profile.nom,
    telephone: profile.telephone,
    email: profile.email ?? null,
    role: profile.role,
  }])
  if (error) throw error
  setCurrentUser(profile)
  return profile
}

// ── Flotte propre (Vita Logi) — profil fixe utilisé par l'onglet "Ma Flotte"
//    de l'admin pour publier ses propres retours, distincts des transporteurs
//    externes de la marketplace. ────────────────────────────────────────────
export const OWNER_ID = "00000000-0000-0000-0000-000000000001"
export const OWNER_NOM = "Vita Logi"

export async function ensureOwnerProfile(): Promise<void> {
  const { error } = await supabase.from("fretback_profiles").upsert(
    { id: OWNER_ID, nom: OWNER_NOM, telephone: "", role: "transporteur" },
    { onConflict: "id", ignoreDuplicates: true },
  )
  if (error) throw error
}

// ── Véhicules ────────────────────────────────────────────────────────────────
export async function createVehicule(data: {
  transporteurId: string; type: VehiculeType; capaciteKg: number; capaciteM3: number; plaque: string; photoUrl?: string
}): Promise<Vehicule> {
  const vehicule: Vehicule = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...data }
  const { error } = await supabase.from("fretback_vehicules").insert([{
    id: vehicule.id,
    transporteur_id: vehicule.transporteurId,
    type: vehicule.type,
    capacite_kg: vehicule.capaciteKg,
    capacite_m3: vehicule.capaciteM3,
    plaque: vehicule.plaque,
    photo_url: vehicule.photoUrl ?? null,
  }])
  if (error) throw error
  return vehicule
}

export async function getVehiculesByTransporteur(transporteurId: string): Promise<Vehicule[]> {
  const { data, error } = await supabase.from("fretback_vehicules").select("*").eq("transporteur_id", transporteurId)
  if (error || !data) return []
  return data.map(rowToVehicule)
}

function rowToVehicule(r: Record<string, unknown>): Vehicule {
  return {
    id: r.id as string,
    transporteurId: r.transporteur_id as string,
    type: r.type as VehiculeType,
    capaciteKg: r.capacite_kg as number,
    capaciteM3: r.capacite_m3 as number,
    plaque: r.plaque as string,
    photoUrl: (r.photo_url as string) ?? undefined,
    createdAt: r.created_at as string,
  }
}

// ── Retours à vide ───────────────────────────────────────────────────────────
function rowToRetour(r: Record<string, unknown>): RetourVide {
  return {
    id: r.id as string,
    transporteurId: r.transporteur_id as string,
    transporteurNom: r.transporteur_nom as string,
    transporteurTelephone: r.transporteur_telephone as string,
    vehiculeId: r.vehicule_id as string,
    vehiculeType: r.vehicule_type as VehiculeType,
    capaciteKg: r.capacite_kg as number,
    capaciteM3: r.capacite_m3 as number,
    origine: r.origine as Location,
    destination: r.destination as Location,
    dateDispo: r.date_dispo as string,
    prixSuggere: r.prix_suggere as number,
    statut: r.statut as RetourStatut,
    notes: (r.notes as string) ?? undefined,
    createdAt: r.created_at as string,
  }
}

export async function createRetour(data: Omit<RetourVide, "id" | "statut" | "createdAt">): Promise<RetourVide> {
  const retour: RetourVide = { ...data, id: crypto.randomUUID(), statut: "disponible", createdAt: new Date().toISOString() }
  const { error } = await supabase.from("fretback_retours").insert([{
    id: retour.id,
    transporteur_id: retour.transporteurId,
    transporteur_nom: retour.transporteurNom,
    transporteur_telephone: retour.transporteurTelephone,
    vehicule_id: retour.vehiculeId,
    vehicule_type: retour.vehiculeType,
    capacite_kg: retour.capaciteKg,
    capacite_m3: retour.capaciteM3,
    origine: retour.origine,
    destination: retour.destination,
    date_dispo: retour.dateDispo,
    prix_suggere: retour.prixSuggere,
    statut: retour.statut,
    notes: retour.notes ?? null,
  }])
  if (error) throw error
  return retour
}

export async function getRetoursDisponibles(): Promise<RetourVide[]> {
  const { data, error } = await supabase.from("fretback_retours").select("*").eq("statut", "disponible").order("date_dispo", { ascending: true })
  if (error || !data) return []
  return data.map(rowToRetour)
}

export async function getRetoursByTransporteur(transporteurId: string): Promise<RetourVide[]> {
  const { data, error } = await supabase.from("fretback_retours").select("*").eq("transporteur_id", transporteurId).order("created_at", { ascending: false })
  if (error || !data) return []
  return data.map(rowToRetour)
}

export async function getAllRetours(): Promise<RetourVide[]> {
  const { data, error } = await supabase.from("fretback_retours").select("*").order("created_at", { ascending: false })
  if (error || !data) return []
  return data.map(rowToRetour)
}

export async function updateRetour(id: string, updates: Partial<{ statut: RetourStatut }>): Promise<void> {
  const { error } = await supabase.from("fretback_retours").update(updates).eq("id", id)
  if (error) throw error
}

// ── Affectations (réservation client OU affectation manuelle admin) ────────
function rowToAffectation(r: Record<string, unknown>): Affectation {
  return {
    id: r.id as string,
    retourId: r.retour_id as string,
    clientId: r.client_id as string,
    clientNom: r.client_nom as string,
    clientTelephone: r.client_telephone as string,
    cargoDescription: r.cargo_description as string,
    poidsKg: (r.poids_kg as number) ?? undefined,
    volumeM3: (r.volume_m3 as number) ?? undefined,
    prix: r.prix as number,
    statut: r.statut as AffectationStatut,
    creePar: r.cree_par as "client" | "admin",
    adminId: (r.admin_id as string) ?? undefined,
    createdAt: r.created_at as string,
  }
}

export async function createAffectation(data: Omit<Affectation, "id" | "statut" | "createdAt">): Promise<Affectation> {
  const affectation: Affectation = { ...data, id: crypto.randomUUID(), statut: "en_attente", createdAt: new Date().toISOString() }
  const { error } = await supabase.from("fretback_affectations").insert([{
    id: affectation.id,
    retour_id: affectation.retourId,
    client_id: affectation.clientId,
    client_nom: affectation.clientNom,
    client_telephone: affectation.clientTelephone,
    cargo_description: affectation.cargoDescription,
    poids_kg: affectation.poidsKg ?? null,
    volume_m3: affectation.volumeM3 ?? null,
    prix: affectation.prix,
    statut: affectation.statut,
    cree_par: affectation.creePar,
    admin_id: affectation.adminId ?? null,
  }])
  if (error) throw error
  // Le retour passe "réservé" (client) ou "affecté" (admin) dès la création —
  // il n'apparaît plus comme disponible dans la marketplace.
  await updateRetour(affectation.retourId, { statut: affectation.creePar === "admin" ? "affecte" : "reserve" })
  return affectation
}

export async function getAffectationsByClient(clientId: string): Promise<Affectation[]> {
  const { data, error } = await supabase.from("fretback_affectations").select("*").eq("client_id", clientId).order("created_at", { ascending: false })
  if (error || !data) return []
  return data.map(rowToAffectation)
}

export async function getAffectationsByRetour(retourId: string): Promise<Affectation[]> {
  const { data, error } = await supabase.from("fretback_affectations").select("*").eq("retour_id", retourId).order("created_at", { ascending: false })
  if (error || !data) return []
  return data.map(rowToAffectation)
}

export async function getAllAffectations(): Promise<Affectation[]> {
  const { data, error } = await supabase.from("fretback_affectations").select("*").order("created_at", { ascending: false })
  if (error || !data) return []
  return data.map(rowToAffectation)
}

export async function updateAffectation(id: string, updates: Partial<{ statut: AffectationStatut }>): Promise<void> {
  const { error } = await supabase.from("fretback_affectations").update(updates).eq("id", id)
  if (error) throw error
}
