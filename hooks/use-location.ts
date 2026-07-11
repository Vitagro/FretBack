'use client';

import { useState, useEffect } from 'react'

interface LocationState {
  latitude: number | null
  longitude: number | null
  error: string | null
  isLoading: boolean
}

export function useLocation() {
  const [location, setLocation] = useState<LocationState>({
    latitude: null,
    longitude: null,
    error: null,
    isLoading: true,
  })

  useEffect(() => {
    if (!navigator.geolocation) {
      setLocation({
        latitude: null,
        longitude: null,
        error: 'Géolocalisation non supportée',
        isLoading: false,
      })
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          error: null,
          isLoading: false,
        })
      },
      (error) => {
        setLocation({
          latitude: null,
          longitude: null,
          error: error.message,
          isLoading: false,
        })
      }
    )
  }, [])

  const refreshLocation = () => {
    setLocation(prev => ({ ...prev, isLoading: true }))
    
    if (!navigator.geolocation) {
      setLocation({
        latitude: null,
        longitude: null,
        error: 'Géolocalisation non supportée',
        isLoading: false,
      })
      return
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          error: null,
          isLoading: false,
        })
      },
      (error) => {
        setLocation({
          latitude: null,
          longitude: null,
          error: error.message,
          isLoading: false,
        })
      }
    )
  }

  return { ...location, refreshLocation }
}
