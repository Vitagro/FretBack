"use client"

import { useEffect, useState, useCallback } from "react"
import { Plus, MapPin, Calendar, Package, Ban } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/lib/auth-context"
import { useToast } from "@/hooks/use-toast"
import { MOROCCO_CITIES, findCity } from "@/lib/cities"
import { calculatePrice, formatPrice, haversineDistanceKm } from "@/lib/pricing"
import {
  getVehiculesByTransporteur, createVehicule, createRetour, getRetoursByTransporteur, updateRetour,
  getAffectationsByRetour, updateAffectation,
} from "@/lib/store"
import type { RetourVide, Vehicule, VehiculeType, Affectation } from "@/lib/types"

const STATUT_LABEL: Record<RetourVide["statut"], { label: string; color: string }> = {
  disponible: { label: "Disponible", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  reserve: { label: "Réservé", color: "bg-amber-100 text-amber-700 border-amber-200" },
  affecte: { label: "Affecté", color: "bg-blue-100 text-blue-700 border-blue-200" },
  termine: { label: "Terminé", color: "bg-slate-100 text-slate-600 border-slate-200" },
  annule: { label: "Annulé", color: "bg-red-100 text-red-700 border-red-200" },
}

export function TransporteurView() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [vehicules, setVehicules] = useState<Vehicule[]>([])
  const [retours, setRetours] = useState<RetourVide[]>([])
  const [affectationsByRetour, setAffectationsByRetour] = useState<Record<string, Affectation[]>>({})
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)

  const [newVehicule, setNewVehicule] = useState({ type: "" as VehiculeType | "", capaciteKg: "", capaciteM3: "", plaque: "" })
  const [form, setForm] = useState({ vehiculeId: "", origine: "", destination: "", dateDispo: "", notes: "" })

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const [v, r] = await Promise.all([getVehiculesByTransporteur(user.id), getRetoursByTransporteur(user.id)])
    setVehicules(v)
    setRetours(r)
    const affMap: Record<string, Affectation[]> = {}
    await Promise.all(r.map(async retour => { affMap[retour.id] = await getAffectationsByRetour(retour.id) }))
    setAffectationsByRetour(affMap)
    setLoading(false)
  }, [user])

  useEffect(() => { load() }, [load])

  const handleAddVehicule = async () => {
    if (!user || !newVehicule.type || !newVehicule.capaciteKg || !newVehicule.plaque.trim()) {
      toast({ title: "Merci de remplir tous les champs du véhicule", variant: "destructive" })
      return
    }
    try {
      const v = await createVehicule({
        transporteurId: user.id, type: newVehicule.type,
        capaciteKg: Number(newVehicule.capaciteKg), capaciteM3: Number(newVehicule.capaciteM3) || 0,
        plaque: newVehicule.plaque.trim(),
      })
      setVehicules(prev => [...prev, v])
      setForm(prev => ({ ...prev, vehiculeId: v.id }))
      setNewVehicule({ type: "", capaciteKg: "", capaciteM3: "", plaque: "" })
      toast({ title: "Véhicule ajouté" })
    } catch {
      toast({ title: "Erreur lors de l'ajout du véhicule", variant: "destructive" })
    }
  }

  const handlePostRetour = async () => {
    if (!user) return
    const vehicule = vehicules.find(v => v.id === form.vehiculeId)
    const origine = findCity(form.origine)
    const destination = findCity(form.destination)
    if (!vehicule || !origine || !destination || !form.dateDispo) {
      toast({ title: "Merci de compléter le trajet et la date", variant: "destructive" })
      return
    }
    if (origine.adresse === destination.adresse) {
      toast({ title: "Origine et destination doivent être différentes", variant: "destructive" })
      return
    }
    setSaving(true)
    try {
      const distance = haversineDistanceKm(origine, destination)
      const pricing = calculatePrice({ distance, vehiculeType: vehicule.type })
      const retour = await createRetour({
        transporteurId: user.id, transporteurNom: user.nom, transporteurTelephone: user.telephone,
        vehiculeId: vehicule.id, vehiculeType: vehicule.type, capaciteKg: vehicule.capaciteKg, capaciteM3: vehicule.capaciteM3,
        origine, destination, dateDispo: form.dateDispo, prixSuggere: pricing.finalPrice, notes: form.notes.trim() || undefined,
      })
      setRetours(prev => [retour, ...prev])
      setAffectationsByRetour(prev => ({ ...prev, [retour.id]: [] }))
      setForm({ vehiculeId: "", origine: "", destination: "", dateDispo: "", notes: "" })
      setShowForm(false)
      toast({ title: "Trajet retour publié ✅", description: `Prix suggéré : ${formatPrice(pricing.finalPrice)}` })
    } catch {
      toast({ title: "Erreur lors de la publication", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const handleCancelRetour = async (id: string) => {
    await updateRetour(id, { statut: "annule" })
    setRetours(prev => prev.map(r => (r.id === id ? { ...r, statut: "annule" } : r)))
  }

  const handleAffectationAction = async (retour: RetourVide, affectation: Affectation, statut: Affectation["statut"]) => {
    await updateAffectation(affectation.id, { statut })
    if (statut === "confirmee") await updateRetour(retour.id, { statut: "affecte" })
    if (statut === "annulee") await updateRetour(retour.id, { statut: "disponible" })
    setAffectationsByRetour(prev => ({
      ...prev, [retour.id]: prev[retour.id].map(a => (a.id === affectation.id ? { ...a, statut } : a)),
    }))
    setRetours(prev => prev.map(r => (r.id === retour.id ? { ...r, statut: statut === "confirmee" ? "affecte" : statut === "annulee" ? "disponible" : r.statut } : r)))
  }

  if (loading) return <div className="text-center py-16 text-muted-foreground">Chargement...</div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">Mes trajets retour</h2>
        <Button onClick={() => setShowForm(v => !v)} size="sm"><Plus className="h-4 w-4 mr-1" /> Publier un retour</Button>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Nouveau trajet retour à vide</CardTitle>
            <CardDescription>Déclarez votre trajet retour, un client pourra le réserver.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {vehicules.length === 0 ? (
              <div className="space-y-3 rounded-xl border border-dashed p-4">
                <p className="text-sm font-medium">Ajoutez d'abord votre véhicule</p>
                <Select value={newVehicule.type} onValueChange={v => setNewVehicule(p => ({ ...p, type: v as VehiculeType }))}>
                  <SelectTrigger><SelectValue placeholder="Type de véhicule" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="camion">Camion</SelectItem>
                    <SelectItem value="semi_remorque">Semi-remorque</SelectItem>
                  </SelectContent>
                </Select>
                <div className="grid grid-cols-2 gap-3">
                  <Input type="number" placeholder="Capacité (kg)" value={newVehicule.capaciteKg} onChange={e => setNewVehicule(p => ({ ...p, capaciteKg: e.target.value }))} />
                  <Input type="number" placeholder="Volume (m³)" value={newVehicule.capaciteM3} onChange={e => setNewVehicule(p => ({ ...p, capaciteM3: e.target.value }))} />
                </div>
                <Input placeholder="Plaque d'immatriculation" value={newVehicule.plaque} onChange={e => setNewVehicule(p => ({ ...p, plaque: e.target.value }))} />
                <Button size="sm" onClick={handleAddVehicule}>Ajouter le véhicule</Button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Véhicule</Label>
                <Select value={form.vehiculeId} onValueChange={v => setForm(p => ({ ...p, vehiculeId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Choisir un véhicule" /></SelectTrigger>
                  <SelectContent>
                    {vehicules.map(v => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.type === "semi_remorque" ? "Semi-remorque" : "Camion"} — {v.plaque} ({v.capaciteKg} kg)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Ville de départ</Label>
                <Select value={form.origine} onValueChange={v => setForm(p => ({ ...p, origine: v }))}>
                  <SelectTrigger><SelectValue placeholder="Origine" /></SelectTrigger>
                  <SelectContent>{MOROCCO_CITIES.map(c => <SelectItem key={c.adresse} value={c.adresse}>{c.adresse}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Ville d'arrivée</Label>
                <Select value={form.destination} onValueChange={v => setForm(p => ({ ...p, destination: v }))}>
                  <SelectTrigger><SelectValue placeholder="Destination" /></SelectTrigger>
                  <SelectContent>{MOROCCO_CITIES.map(c => <SelectItem key={c.adresse} value={c.adresse}>{c.adresse}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Date de disponibilité</Label>
              <Input type="date" value={form.dateDispo} onChange={e => setForm(p => ({ ...p, dateDispo: e.target.value }))} />
            </div>

            <div className="space-y-1.5">
              <Label>Notes (optionnel)</Label>
              <Textarea value={form.notes} onChange={e => setForm(p => ({ ...p, notes: e.target.value }))} placeholder="Précisions sur le trajet, horaires..." rows={2} />
            </div>

            <Button className="w-full" onClick={handlePostRetour} disabled={saving || vehicules.length === 0}>
              {saving ? "Publication..." : "Publier ce trajet"}
            </Button>
          </CardContent>
        </Card>
      )}

      {retours.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Package className="h-10 w-10 mx-auto mb-2 opacity-40" />
          <p>Aucun trajet retour publié pour l'instant.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {retours.map(retour => {
            const st = STATUT_LABEL[retour.statut]
            const affectations = affectationsByRetour[retour.id] ?? []
            const pending = affectations.filter(a => a.statut === "en_attente")
            return (
              <Card key={retour.id}>
                <CardContent className="pt-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <MapPin className="h-4 w-4 text-primary shrink-0" />
                      {retour.origine.adresse} → {retour.destination.adresse}
                    </div>
                    <Badge className={st.color} variant="outline">{st.label}</Badge>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {retour.dateDispo}</span>
                    <span>{retour.vehiculeType === "semi_remorque" ? "Semi-remorque" : "Camion"} · {retour.capaciteKg} kg</span>
                    <span className="font-semibold text-foreground">{formatPrice(retour.prixSuggere)}</span>
                  </div>

                  {pending.map(a => (
                    <div key={a.id} className="rounded-xl bg-muted/50 p-3 space-y-2">
                      <p className="text-sm"><span className="font-semibold">{a.clientNom}</span> souhaite réserver — {a.cargoDescription}</p>
                      <p className="text-xs text-muted-foreground">{formatPrice(a.prix)} · {a.clientTelephone}</p>
                      <div className="flex gap-2">
                        <Button size="sm" className="flex-1" onClick={() => handleAffectationAction(retour, a, "confirmee")}>Accepter</Button>
                        <Button size="sm" variant="outline" className="flex-1" onClick={() => handleAffectationAction(retour, a, "annulee")}>Refuser</Button>
                      </div>
                    </div>
                  ))}

                  {retour.statut === "disponible" && (
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => handleCancelRetour(retour.id)}>
                      <Ban className="h-3.5 w-3.5 mr-1" /> Annuler ce trajet
                    </Button>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
