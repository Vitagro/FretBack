// Tarification pour le fret lourd (retour à vide) — même structure que
// CargoExpress (lib/pricing.ts), adaptée au tarif au km × tonnage plutôt
// qu'au triporteur/Honda.

export interface PricingFactors {
  distance: number // en km
  weight?: number // en kg
  volume?: number // en m³
  vehiculeType?: "camion" | "semi_remorque"
  urgency?: "normal" | "express"
}

export interface PricingResult {
  basePrice: number
  distancePrice: number
  weightPrice: number
  volumePrice: number
  urgencyPrice: number
  subtotal: number
  minimumPrice: number
  finalPrice: number
  suggestedMinPrice: number
  suggestedMaxPrice: number
  breakdown: string[]
}

const PRICING_CONFIG = {
  MINIMUM_PRICE_CAMION: 400,
  MINIMUM_PRICE_SEMI: 900,

  BASE_PRICE: 100,

  PRICE_PER_KM_CAMION: 6,
  PRICE_PER_KM_SEMI: 9,

  // Un retour à vide est déjà "perdu" pour le transporteur — le tarif au poids
  // reste modéré pour rester attractif face à un transport classique.
  PRICE_PER_TONNE_EXTRA: 15,
  WEIGHT_THRESHOLD_KG: 1000,

  PRICE_PER_M3_EXTRA: 20,
  VOLUME_THRESHOLD_M3: 5,

  EXPRESS_MULTIPLIER: 1.3,
}

export function calculatePrice(factors: PricingFactors): PricingResult {
  const breakdown: string[] = []

  const basePrice = PRICING_CONFIG.BASE_PRICE
  breakdown.push(`Prix de base: ${basePrice} DH`)

  const pricePerKm = factors.vehiculeType === "semi_remorque"
    ? PRICING_CONFIG.PRICE_PER_KM_SEMI
    : PRICING_CONFIG.PRICE_PER_KM_CAMION
  const distancePrice = Math.round(factors.distance * pricePerKm)
  breakdown.push(`Distance (${factors.distance}km × ${pricePerKm} DH): ${distancePrice} DH`)

  let weightPrice = 0
  if (factors.weight && factors.weight > PRICING_CONFIG.WEIGHT_THRESHOLD_KG) {
    const extraTonnes = (factors.weight - PRICING_CONFIG.WEIGHT_THRESHOLD_KG) / 1000
    weightPrice = Math.round(extraTonnes * PRICING_CONFIG.PRICE_PER_TONNE_EXTRA)
    breakdown.push(`Poids supplémentaire (${extraTonnes.toFixed(1)}t): ${weightPrice} DH`)
  }

  let volumePrice = 0
  if (factors.volume && factors.volume > PRICING_CONFIG.VOLUME_THRESHOLD_M3) {
    const extraVolume = factors.volume - PRICING_CONFIG.VOLUME_THRESHOLD_M3
    volumePrice = Math.round(extraVolume * PRICING_CONFIG.PRICE_PER_M3_EXTRA)
    breakdown.push(`Volume supplémentaire (${extraVolume.toFixed(1)}m³): ${volumePrice} DH`)
  }

  const subtotal = basePrice + distancePrice + weightPrice + volumePrice

  let urgencyPrice = 0
  let finalSubtotal = subtotal
  if (factors.urgency === "express") {
    urgencyPrice = Math.round(subtotal * (PRICING_CONFIG.EXPRESS_MULTIPLIER - 1))
    finalSubtotal = subtotal + urgencyPrice
    breakdown.push(`Express (+30%): ${urgencyPrice} DH`)
  }

  const minimumPrice = factors.vehiculeType === "semi_remorque"
    ? PRICING_CONFIG.MINIMUM_PRICE_SEMI
    : PRICING_CONFIG.MINIMUM_PRICE_CAMION

  const finalPrice = Math.max(finalSubtotal, minimumPrice)
  if (finalPrice === minimumPrice && finalSubtotal < minimumPrice) {
    breakdown.push(`Prix minimum appliqué: ${minimumPrice} DH`)
  }

  const roundTo10 = (n: number) => Math.round(n / 10) * 10
  const distanceSpread = Math.min(0.15, (factors.distance / 300) * 0.05)
  const spread = 0.10 + distanceSpread
  const suggestedMinPrice = Math.max(minimumPrice, roundTo10(finalPrice * (1 - spread)))
  const suggestedMaxPrice = Math.max(suggestedMinPrice + 10, roundTo10(finalPrice * (1 + spread)))

  return {
    basePrice,
    distancePrice,
    weightPrice,
    volumePrice,
    urgencyPrice,
    subtotal,
    minimumPrice,
    finalPrice,
    suggestedMinPrice,
    suggestedMaxPrice,
    breakdown,
  }
}

export function getMinimumPrice(vehiculeType?: "camion" | "semi_remorque"): number {
  return vehiculeType === "semi_remorque"
    ? PRICING_CONFIG.MINIMUM_PRICE_SEMI
    : PRICING_CONFIG.MINIMUM_PRICE_CAMION
}

export function formatPrice(price: number): string {
  return `${Math.round(price)} DH`
}

// Distance approximative à vol d'oiseau (km) — suffisant pour suggérer un prix ;
// pas de dépendance à une API de routage externe (cohérent avec le mode
// export statique / sans backend serveur de l'app).
export function haversineDistanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const dLat = ((b.lat - a.lat) * Math.PI) / 180
  const dLng = ((b.lng - a.lng) * Math.PI) / 180
  const lat1 = (a.lat * Math.PI) / 180
  const lat2 = (b.lat * Math.PI) / 180
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return Math.round(R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)))
}
