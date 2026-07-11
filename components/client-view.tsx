"use client"

import { useEffect, useState, useCallback, useMemo } from "react"
import { MapPin, Calendar, Truck, Search, PackageCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { useAuth } from "@/lib/auth-context"
import { useToast } from "@/hooks/use-toast"
import { MOROCCO_CITIES } from "@/lib/cities"
import { formatPrice } from "@/lib/pricing"
import { getRetoursDisponibles, createAffectation, getAffectationsByClient } from "@/lib/store"
import type { RetourVide, Affectation } from "@/lib/types"

const AFF_STATUT_LABEL: Record<Affectation["statut"], { label: string; color: string }> = {
  en_attente: { label: "En attente", color: "bg-amber-100 text-amber-700 border-amber-200" },
  confirmee: { label: "Confirmée", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
  en_cours: { label: "En cours", color: "bg-blue-100 text-blue-700 border-blue-200" },
  terminee: { label: "Terminée", color: "bg-slate-100 text-slate-600 border-slate-200" },
  annulee: { label: "Annulée", color: "bg-red-100 text-red-700 border-red-200" },
}

export function ClientView() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [retours, setRetours] = useState<RetourVide[]>([])
  const [mesAffectations, setMesAffectations] = useState<Affectation[]>([])
  const [loading, setLoading] = useState(true)
  const [filterOrigine, setFilterOrigine] = useState<string>("all")
  const [filterDestination, setFilterDestination] = useState<string>("all")

  const [selected, setSelected] = useState<RetourVide | null>(null)
  const [booking, setBooking] = useState({ cargoDescription: "", poidsKg: "", volumeM3: "" })
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    if (!user) return
    setLoading(true)
    const [r, a] = await Promise.all([getRetoursDisponibles(), getAffectationsByClient(user.id)])
    setRetours(r)
    setMesAffectations(a)
    setLoading(false)
  }, [user])

  useEffect(() => { load() }, [load])

  const filtered = useMemo(() => {
    return retours.filter(r =>
      (filterOrigine === "all" || r.origine.adresse === filterOrigine) &&
      (filterDestination === "all" || r.destination.adresse === filterDestination)
    )
  }, [retours, filterOrigine, filterDestination])

  const openBooking = (retour: RetourVide) => {
    setSelected(retour)
    setBooking({ cargoDescription: "", poidsKg: "", volumeM3: "" })
  }

  const handleBook = async () => {
    if (!user || !selected || !booking.cargoDescription.trim()) {
      toast({ title: "Merci de décrire votre marchandise", variant: "destructive" })
      return
    }
    setSaving(true)
    try {
      await createAffectation({
        retourId: selected.id, clientId: user.id, clientNom: user.nom, clientTelephone: user.telephone,
        cargoDescription: booking.cargoDescription.trim(),
        poidsKg: booking.poidsKg ? Number(booking.poidsKg) : undefined,
        volumeM3: booking.volumeM3 ? Number(booking.volumeM3) : undefined,
        prix: selected.prixSuggere, creePar: "client",
      })
      toast({ title: "Réservation envoyée ✅", description: "Le transporteur va confirmer votre demande." })
      setSelected(null)
      await load()
    } catch {
      toast({ title: "Erreur lors de la réservation", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Tabs defaultValue="rechercher" className="w-full">
      <TabsList className="grid w-full grid-cols-2 mb-6">
        <TabsTrigger value="rechercher"><Search className="h-4 w-4 mr-1.5" /> Rechercher</TabsTrigger>
        <TabsTrigger value="reservations"><PackageCheck className="h-4 w-4 mr-1.5" /> Mes réservations</TabsTrigger>
      </TabsList>

      <TabsContent value="rechercher" className="space-y-4">
        <Card>
          <CardContent className="pt-4 grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Départ</Label>
              <Select value={filterOrigine} onValueChange={setFilterOrigine}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes villes</SelectItem>
                  {MOROCCO_CITIES.map(c => <SelectItem key={c.adresse} value={c.adresse}>{c.adresse}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Arrivée</Label>
              <Select value={filterDestination} onValueChange={setFilterDestination}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes villes</SelectItem>
                  {MOROCCO_CITIES.map(c => <SelectItem key={c.adresse} value={c.adresse}>{c.adresse}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className="text-center py-16 text-muted-foreground">Chargement...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <Truck className="h-10 w-10 mx-auto mb-2 opacity-40" />
            <p>Aucun trajet retour disponible pour ces critères.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(retour => (
              <Card key={retour.id} className="hover:border-primary/50 transition-colors">
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <MapPin className="h-4 w-4 text-primary shrink-0" />
                    {retour.origine.adresse} → {retour.destination.adresse}
                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {retour.dateDispo}</span>
                    <span>{retour.vehiculeType === "semi_remorque" ? "Semi-remorque" : "Camion"} · jusqu'à {retour.capaciteKg} kg</span>
                  </div>
                  {retour.notes && <p className="text-xs text-muted-foreground italic">{retour.notes}</p>}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-lg font-bold text-primary">{formatPrice(retour.prixSuggere)}</span>
                    <Button size="sm" onClick={() => openBooking(retour)}>Réserver</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </TabsContent>

      <TabsContent value="reservations" className="space-y-3">
        {mesAffectations.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <PackageCheck className="h-10 w-10 mx-auto mb-2 opacity-40" />
            <p>Aucune réservation pour l'instant.</p>
          </div>
        ) : (
          mesAffectations.map(a => {
            const st = AFF_STATUT_LABEL[a.statut]
            const retour = retours.find(r => r.id === a.retourId)
            return (
              <Card key={a.id}>
                <CardContent className="pt-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium">{retour ? `${retour.origine.adresse} → ${retour.destination.adresse}` : a.cargoDescription}</p>
                    <Badge className={st.color} variant="outline">{st.label}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{a.cargoDescription} · {formatPrice(a.prix)}</p>
                </CardContent>
              </Card>
            )
          })
        )}
      </TabsContent>

      <Dialog open={!!selected} onOpenChange={open => !open && setSelected(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Réserver ce trajet</DialogTitle>
            <DialogDescription>
              {selected && `${selected.origine.adresse} → ${selected.destination.adresse} · ${formatPrice(selected.prixSuggere)}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Description de la marchandise *</Label>
              <Input value={booking.cargoDescription} onChange={e => setBooking(p => ({ ...p, cargoDescription: e.target.value }))} placeholder="Ex: palettes de matériaux" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Poids (kg)</Label>
                <Input type="number" value={booking.poidsKg} onChange={e => setBooking(p => ({ ...p, poidsKg: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Volume (m³)</Label>
                <Input type="number" value={booking.volumeM3} onChange={e => setBooking(p => ({ ...p, volumeM3: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>Annuler</Button>
            <Button onClick={handleBook} disabled={saving}>{saving ? "Envoi..." : "Confirmer la réservation"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Tabs>
  )
}
