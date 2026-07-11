"use client"

import { useEffect, useState, useCallback } from "react"
import { MapPin, Calendar, Truck, UserPlus, RotateCcw, Plus, Warehouse } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { useAuth } from "@/lib/auth-context"
import { useToast } from "@/hooks/use-toast"
import { formatPrice, calculatePrice, haversineDistanceKm } from "@/lib/pricing"
import { MOROCCO_CITIES, findCity } from "@/lib/cities"
import {
  getAllRetours, getAllAffectations, createAffectation, updateRetour, updateAffectation,
  OWNER_ID, OWNER_NOM, ensureOwnerProfile, getVehiculesByTransporteur, createVehicule, createRetour,
} from "@/lib/store"
import type { RetourVide, Affectation, Vehicule, VehiculeType } from "@/lib/types"

const RETOUR_STATUT_LABEL: Record<RetourVide["statut"], { label: string; color: string }> = {
  disponible: { label: "Disponible", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  reserve: { label: "Réservé", color: "bg-amber-100 text-amber-700 border-amber-200" },
  affecte: { label: "Affecté", color: "bg-blue-100 text-blue-700 border-blue-200" },
  termine: { label: "Terminé", color: "bg-slate-100 text-slate-600 border-slate-200" },
  annule: { label: "Annulé", color: "bg-red-100 text-red-700 border-red-200" },
}

const AFF_STATUT_LABEL: Record<Affectation["statut"], { label: string; color: string }> = {
  en_attente: { label: "En attente", color: "bg-amber-100 text-amber-700 border-amber-200" },
  confirmee: { label: "Confirmée", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  en_cours: { label: "En cours", color: "bg-blue-100 text-blue-700 border-blue-200" },
  terminee: { label: "Terminée", color: "bg-slate-100 text-slate-600 border-slate-200" },
  annulee: { label: "Annulée", color: "bg-red-100 text-red-700 border-red-200" },
}

export function AdminView() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [retours, setRetours] = useState<RetourVide[]>([])
  const [affectations, setAffectations] = useState<Affectation[]>([])
  const [loading, setLoading] = useState(true)

  const [target, setTarget] = useState<RetourVide | null>(null)
  const [form, setForm] = useState({ clientNom: "", clientTelephone: "", cargoDescription: "", prix: "" })
  const [saving, setSaving] = useState(false)

  const [ownVehicules, setOwnVehicules] = useState<Vehicule[]>([])
  const [showFleetForm, setShowFleetForm] = useState(false)
  const [newVehicule, setNewVehicule] = useState({ type: "" as VehiculeType | "", capaciteKg: "", capaciteM3: "", plaque: "" })
  const [retourForm, setRetourForm] = useState({ vehiculeId: "", origine: "", destination: "", dateDispo: "", notes: "" })
  const [postingRetour, setPostingRetour] = useState(false)

  const ownRetours = retours.filter(r => r.transporteurId === OWNER_ID)

  const load = useCallback(async () => {
    setLoading(true)
    const [r, a, v] = await Promise.all([getAllRetours(), getAllAffectations(), getVehiculesByTransporteur(OWNER_ID)])
    setRetours(r)
    setAffectations(a)
    setOwnVehicules(v)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const handleAddOwnVehicule = async () => {
    if (!newVehicule.type || !newVehicule.capaciteKg || !newVehicule.plaque.trim()) {
      toast({ title: "Merci de remplir tous les champs du véhicule", variant: "destructive" })
      return
    }
    try {
      await ensureOwnerProfile()
      const v = await createVehicule({
        transporteurId: OWNER_ID, type: newVehicule.type,
        capaciteKg: Number(newVehicule.capaciteKg), capaciteM3: Number(newVehicule.capaciteM3) || 0,
        plaque: newVehicule.plaque.trim(),
      })
      setOwnVehicules(prev => [...prev, v])
      setRetourForm(prev => ({ ...prev, vehiculeId: v.id }))
      setNewVehicule({ type: "", capaciteKg: "", capaciteM3: "", plaque: "" })
      toast({ title: "Véhicule ajouté à votre flotte" })
    } catch {
      toast({ title: "Erreur lors de l'ajout du véhicule", variant: "destructive" })
    }
  }

  const handlePostOwnRetour = async () => {
    const vehicule = ownVehicules.find(v => v.id === retourForm.vehiculeId)
    const origine = findCity(retourForm.origine)
    const destination = findCity(retourForm.destination)
    if (!vehicule || !origine || !destination || !retourForm.dateDispo) {
      toast({ title: "Merci de compléter le trajet et la date", variant: "destructive" })
      return
    }
    if (origine.adresse === destination.adresse) {
      toast({ title: "Origine et destination doivent être différentes", variant: "destructive" })
      return
    }
    setPostingRetour(true)
    try {
      await ensureOwnerProfile()
      const distance = haversineDistanceKm(origine, destination)
      const pricing = calculatePrice({ distance, vehiculeType: vehicule.type })
      const retour = await createRetour({
        transporteurId: OWNER_ID, transporteurNom: OWNER_NOM, transporteurTelephone: "",
        vehiculeId: vehicule.id, vehiculeType: vehicule.type, capaciteKg: vehicule.capaciteKg, capaciteM3: vehicule.capaciteM3,
        origine, destination, dateDispo: retourForm.dateDispo, prixSuggere: pricing.finalPrice, notes: retourForm.notes.trim() || undefined,
      })
      setRetours(prev => [retour, ...prev])
      setRetourForm({ vehiculeId: "", origine: "", destination: "", dateDispo: "", notes: "" })
      setShowFleetForm(false)
      toast({ title: "Retour publié ✅", description: `Prix suggéré : ${formatPrice(pricing.finalPrice)}` })
    } catch {
      toast({ title: "Erreur lors de la publication", variant: "destructive" })
    } finally {
      setPostingRetour(false)
    }
  }

  const openAffecter = (retour: RetourVide) => {
    setTarget(retour)
    setForm({ clientNom: "", clientTelephone: "", cargoDescription: "", prix: String(retour.prixSuggere) })
  }

  const handleAffecter = async () => {
    if (!user || !target || !form.clientNom.trim() || !form.clientTelephone.trim() || !form.cargoDescription.trim()) {
      toast({ title: "Merci de remplir tous les champs", variant: "destructive" })
      return
    }
    setSaving(true)
    try {
      await createAffectation({
        retourId: target.id,
        clientId: `manuel-${crypto.randomUUID()}`, // client non-inscrit (négocié par téléphone/WhatsApp)
        clientNom: form.clientNom.trim(), clientTelephone: form.clientTelephone.trim(),
        cargoDescription: form.cargoDescription.trim(), prix: Number(form.prix) || target.prixSuggere,
        creePar: "admin", adminId: user.id,
      })
      toast({ title: "Retour affecté ✅" })
      setTarget(null)
      await load()
    } catch {
      toast({ title: "Erreur lors de l'affectation", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const handleReset = async (retour: RetourVide) => {
    await updateRetour(retour.id, { statut: "disponible" })
    const active = affectations.find(a => a.retourId === retour.id && (a.statut === "en_attente" || a.statut === "confirmee"))
    if (active) await updateAffectation(active.id, { statut: "annulee" })
    await load()
  }

  if (loading) return <div className="text-center py-16 text-muted-foreground">Chargement...</div>

  return (
    <Tabs defaultValue="retours" className="w-full">
      <TabsList className="grid w-full grid-cols-3 mb-6">
        <TabsTrigger value="retours"><Truck className="h-4 w-4 mr-1.5" /> Retours ({retours.length})</TabsTrigger>
        <TabsTrigger value="flotte"><Warehouse className="h-4 w-4 mr-1.5" /> Ma flotte ({ownRetours.length})</TabsTrigger>
        <TabsTrigger value="affectations"><UserPlus className="h-4 w-4 mr-1.5" /> Affectations ({affectations.length})</TabsTrigger>
      </TabsList>

      <TabsContent value="retours" className="space-y-3">
        {retours.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">Aucun retour déclaré pour l'instant.</div>
        ) : (
          retours.map(retour => {
            const st = RETOUR_STATUT_LABEL[retour.statut]
            return (
              <Card key={retour.id}>
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <MapPin className="h-4 w-4 text-primary shrink-0" />
                      {retour.origine.adresse} → {retour.destination.adresse}
                    </div>
                    <Badge className={st.color} variant="outline">{st.label}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {retour.dateDispo}</span>
                    <span>{retour.transporteurNom} · {retour.transporteurTelephone}</span>
                    <span className="font-semibold text-foreground">{formatPrice(retour.prixSuggere)}</span>
                  </div>
                  <div className="flex gap-2 pt-1">
                    {retour.statut === "disponible" && (
                      <Button size="sm" onClick={() => openAffecter(retour)}>
                        <UserPlus className="h-3.5 w-3.5 mr-1" /> Affecter à un client
                      </Button>
                    )}
                    {(retour.statut === "reserve" || retour.statut === "affecte") && (
                      <Button size="sm" variant="outline" onClick={() => handleReset(retour)}>
                        <RotateCcw className="h-3.5 w-3.5 mr-1" /> Remettre disponible
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </TabsContent>

      <TabsContent value="flotte" className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">Vos propres véhicules et retours, séparés des transporteurs externes de la marketplace.</p>
          <Button onClick={() => setShowFleetForm(v => !v)} size="sm"><Plus className="h-4 w-4 mr-1" /> Publier un retour</Button>
        </div>

        {showFleetForm && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Nouveau retour — ma flotte</CardTitle>
              <CardDescription>Publiez un trajet retour pour un de vos véhicules.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {ownVehicules.length === 0 ? (
                <div className="space-y-3 rounded-xl border border-dashed p-4">
                  <p className="text-sm font-medium">Ajoutez d'abord un véhicule à votre flotte</p>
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
                  <Button size="sm" onClick={handleAddOwnVehicule}>Ajouter le véhicule</Button>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label>Véhicule</Label>
                  <Select value={retourForm.vehiculeId} onValueChange={v => setRetourForm(p => ({ ...p, vehiculeId: v }))}>
                    <SelectTrigger><SelectValue placeholder="Choisir un véhicule" /></SelectTrigger>
                    <SelectContent>
                      {ownVehicules.map(v => (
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
                  <Select value={retourForm.origine} onValueChange={v => setRetourForm(p => ({ ...p, origine: v }))}>
                    <SelectTrigger><SelectValue placeholder="Origine" /></SelectTrigger>
                    <SelectContent>{MOROCCO_CITIES.map(c => <SelectItem key={c.adresse} value={c.adresse}>{c.adresse}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Ville d'arrivée</Label>
                  <Select value={retourForm.destination} onValueChange={v => setRetourForm(p => ({ ...p, destination: v }))}>
                    <SelectTrigger><SelectValue placeholder="Destination" /></SelectTrigger>
                    <SelectContent>{MOROCCO_CITIES.map(c => <SelectItem key={c.adresse} value={c.adresse}>{c.adresse}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Date de disponibilité</Label>
                <Input type="date" value={retourForm.dateDispo} onChange={e => setRetourForm(p => ({ ...p, dateDispo: e.target.value }))} />
              </div>

              <div className="space-y-1.5">
                <Label>Notes (optionnel)</Label>
                <Textarea value={retourForm.notes} onChange={e => setRetourForm(p => ({ ...p, notes: e.target.value }))} placeholder="Précisions sur le trajet, horaires..." rows={2} />
              </div>

              <Button className="w-full" onClick={handlePostOwnRetour} disabled={postingRetour || ownVehicules.length === 0}>
                {postingRetour ? "Publication..." : "Publier ce retour"}
              </Button>
            </CardContent>
          </Card>
        )}

        {ownRetours.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">Aucun retour publié pour votre flotte pour l'instant.</div>
        ) : (
          ownRetours.map(retour => {
            const st = RETOUR_STATUT_LABEL[retour.statut]
            return (
              <Card key={retour.id}>
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <MapPin className="h-4 w-4 text-primary shrink-0" />
                      {retour.origine.adresse} → {retour.destination.adresse}
                    </div>
                    <Badge className={st.color} variant="outline">{st.label}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {retour.dateDispo}</span>
                    <span>{retour.vehiculeType === "semi_remorque" ? "Semi-remorque" : "Camion"} · {retour.capaciteKg} kg</span>
                    <span className="font-semibold text-foreground">{formatPrice(retour.prixSuggere)}</span>
                  </div>
                  <div className="flex gap-2 pt-1">
                    {retour.statut === "disponible" && (
                      <Button size="sm" onClick={() => openAffecter(retour)}>
                        <UserPlus className="h-3.5 w-3.5 mr-1" /> Affecter à un client
                      </Button>
                    )}
                    {(retour.statut === "reserve" || retour.statut === "affecte") && (
                      <Button size="sm" variant="outline" onClick={() => handleReset(retour)}>
                        <RotateCcw className="h-3.5 w-3.5 mr-1" /> Remettre disponible
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </TabsContent>

      <TabsContent value="affectations" className="space-y-3">
        {affectations.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">Aucune affectation pour l'instant.</div>
        ) : (
          affectations.map(a => {
            const st = AFF_STATUT_LABEL[a.statut]
            const retour = retours.find(r => r.id === a.retourId)
            return (
              <Card key={a.id}>
                <CardContent className="pt-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium">{a.clientNom} · {a.clientTelephone}</p>
                    <div className="flex items-center gap-1.5">
                      {a.creePar === "admin" && <Badge variant="outline" className="text-[10px]">Affecté par admin</Badge>}
                      <Badge className={st.color} variant="outline">{st.label}</Badge>
                    </div>
                  </div>
                  {retour && <p className="text-xs text-muted-foreground">{retour.origine.adresse} → {retour.destination.adresse}</p>}
                  <p className="text-xs text-muted-foreground">{a.cargoDescription} · {formatPrice(a.prix)}</p>
                </CardContent>
              </Card>
            )
          })
        )}
      </TabsContent>

      <Dialog open={!!target} onOpenChange={open => !open && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Affecter ce retour à un client</DialogTitle>
            <DialogDescription>
              {target && `${target.origine.adresse} → ${target.destination.adresse} · ${target.transporteurNom}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nom du client *</Label>
              <Input value={form.clientNom} onChange={e => setForm(p => ({ ...p, clientNom: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Téléphone du client *</Label>
              <Input value={form.clientTelephone} onChange={e => setForm(p => ({ ...p, clientTelephone: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Marchandise *</Label>
              <Input value={form.cargoDescription} onChange={e => setForm(p => ({ ...p, cargoDescription: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Prix convenu (DH)</Label>
              <Input type="number" value={form.prix} onChange={e => setForm(p => ({ ...p, prix: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>Annuler</Button>
            <Button onClick={handleAffecter} disabled={saving}>{saving ? "Enregistrement..." : "Affecter"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Tabs>
  )
}
