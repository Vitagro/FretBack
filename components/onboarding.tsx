"use client"

import { useState } from "react"
import { Truck, Package, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAuth } from "@/lib/auth-context"
import { createProfile, createVehicule } from "@/lib/store"
import { useToast } from "@/hooks/use-toast"
import type { Role, VehiculeType } from "@/lib/types"

// Gate simple par PIN partagé — même principe que les autres apps du groupe
// (dissuasif, pas un compte admin individuel ; suffisant pour un outil interne).
const ADMIN_PIN = "fretback2026"

export function Onboarding() {
  const { login } = useAuth()
  const { toast } = useToast()
  const [step, setStep] = useState<"role" | "details" | "adminPin">("role")
  const [selectedRole, setSelectedRole] = useState<Role | null>(null)
  const [saving, setSaving] = useState(false)
  const [adminPin, setAdminPin] = useState("")

  const [form, setForm] = useState({
    nom: "", telephone: "", email: "",
    vehiculeType: "" as VehiculeType | "",
    capaciteKg: "", capaciteM3: "", plaque: "",
  })

  const set = (field: string, value: string) => setForm(prev => ({ ...prev, [field]: value }))

  const handleRoleSelect = (role: Role) => {
    setSelectedRole(role)
    setStep(role === "admin" ? "adminPin" : "details")
  }

  const handleAdminPin = () => {
    if (adminPin !== ADMIN_PIN) {
      toast({ title: "Code incorrect", variant: "destructive" })
      return
    }
    login({ id: "admin-local", nom: "Administrateur", telephone: "", role: "admin", createdAt: new Date().toISOString() })
  }

  const handleSubmit = async () => {
    if (!selectedRole || !form.nom.trim() || !form.telephone.trim()) {
      toast({ title: "Merci de remplir votre nom et téléphone", variant: "destructive" })
      return
    }
    if (selectedRole === "transporteur" && (!form.vehiculeType || !form.capaciteKg || !form.plaque.trim())) {
      toast({ title: "Merci de renseigner votre véhicule", variant: "destructive" })
      return
    }
    setSaving(true)
    try {
      const profile = await createProfile({ nom: form.nom.trim(), telephone: form.telephone.trim(), email: form.email.trim() || undefined, role: selectedRole })
      if (selectedRole === "transporteur") {
        await createVehicule({
          transporteurId: profile.id,
          type: form.vehiculeType as VehiculeType,
          capaciteKg: Number(form.capaciteKg),
          capaciteM3: Number(form.capaciteM3) || 0,
          plaque: form.plaque.trim(),
        })
      }
      login(profile)
    } catch {
      toast({ title: "Erreur de connexion — réessayez", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  if (step === "role") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-primary/5 to-background">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-lg">
              <Truck className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-bold">FretBack</h1>
            <p className="text-muted-foreground text-balance">Le retour à vide de votre camion, valorisé.</p>
          </div>

          <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => handleRoleSelect("client")}>
            <CardHeader className="flex-row items-center gap-3 space-y-0">
              <Package className="h-6 w-6 text-primary shrink-0" />
              <div>
                <CardTitle className="text-base">Je cherche un transport</CardTitle>
                <CardDescription>Réservez un retour à vide sur votre trajet, à prix réduit.</CardDescription>
              </div>
            </CardHeader>
          </Card>

          <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => handleRoleSelect("transporteur")}>
            <CardHeader className="flex-row items-center gap-3 space-y-0">
              <Truck className="h-6 w-6 text-primary shrink-0" />
              <div>
                <CardTitle className="text-base">Je suis transporteur</CardTitle>
                <CardDescription>Publiez votre trajet retour à vide et trouvez un client.</CardDescription>
              </div>
            </CardHeader>
          </Card>

          <button onClick={() => handleRoleSelect("admin")} className="mx-auto flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
            <ShieldCheck className="h-3.5 w-3.5" /> Accès administrateur
          </button>
        </div>
      </div>
    )
  }

  if (step === "adminPin") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Accès administrateur</CardTitle>
            <CardDescription>Code fourni par l'équipe VitaCore.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input type="password" value={adminPin} onChange={e => setAdminPin(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleAdminPin()} placeholder="Code d'accès" />
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setStep("role")}>Retour</Button>
              <Button className="flex-1" onClick={handleAdminPin}>Entrer</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{selectedRole === "client" ? "Vos coordonnées" : "Votre profil transporteur"}</CardTitle>
          <CardDescription>Quelques informations pour démarrer.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nom complet *</Label>
            <Input value={form.nom} onChange={e => set("nom", e.target.value)} placeholder="Votre nom" />
          </div>
          <div className="space-y-1.5">
            <Label>Téléphone *</Label>
            <Input value={form.telephone} onChange={e => set("telephone", e.target.value)} placeholder="+212 6 00 00 00 00" />
          </div>
          <div className="space-y-1.5">
            <Label>Email (optionnel)</Label>
            <Input type="email" value={form.email} onChange={e => set("email", e.target.value)} placeholder="vous@exemple.ma" />
          </div>

          {selectedRole === "transporteur" && (
            <>
              <div className="space-y-1.5">
                <Label>Type de véhicule *</Label>
                <Select value={form.vehiculeType} onValueChange={v => set("vehiculeType", v)}>
                  <SelectTrigger><SelectValue placeholder="Choisir" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="camion">Camion</SelectItem>
                    <SelectItem value="semi_remorque">Semi-remorque</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Capacité (kg) *</Label>
                  <Input type="number" value={form.capaciteKg} onChange={e => set("capaciteKg", e.target.value)} placeholder="10000" />
                </div>
                <div className="space-y-1.5">
                  <Label>Volume (m³)</Label>
                  <Input type="number" value={form.capaciteM3} onChange={e => set("capaciteM3", e.target.value)} placeholder="40" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Plaque d'immatriculation *</Label>
                <Input value={form.plaque} onChange={e => set("plaque", e.target.value)} placeholder="12345-A-6" />
              </div>
            </>
          )}

          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setStep("role")} disabled={saving}>Retour</Button>
            <Button className="flex-1" onClick={handleSubmit} disabled={saving}>{saving ? "Création..." : "Continuer"}</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
