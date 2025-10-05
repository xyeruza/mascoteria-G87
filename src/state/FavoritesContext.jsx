import { createContext, useContext, useEffect, useMemo, useState } from "react"
import { api } from "../services/api"
import { useAuth } from "./AuthContext"

const FavCtx = createContext()
export const useFavorites = () => useContext(FavCtx)

export function FavoritesProvider({ children }) {
  const { user } = useAuth()
  const [favorites, setFavorites] = useState([]) // si user -> array de publicaciones (obj), si no -> array de ids

  // Cargar favoritos (según si hay user o no)
  useEffect(() => {
    async function load() {
      if (user) {
        try {
          const { data } = await api.get("/favoritos")
          // asumimos backend devuelve array de publicaciones completas
          setFavorites(data || [])
        } catch (err) {
          console.error("Error cargando favoritos", err)
          setFavorites([])
        }
      } else {
        // fallback localStorage: guardamos array de ids
        const saved = localStorage.getItem("favorites")
        setFavorites(saved ? JSON.parse(saved) : [])
      }
    }
    load()
  }, [user])

  // favoriteIds: array de ids independiente del formato interno
  const favoriteIds = useMemo(() => {
    if (!favorites) return []
    // si elementos son objetos con id -> map, si son ids -> devolver tal cual
    if (favorites.length === 0) return []
    if (typeof favorites[0] === "object") return favorites.map((f) => f.id)
    return favorites
  }, [favorites])

  // Guardar en localStorage si user no está (persistencia local)
  useEffect(() => {
    if (!user) {
      localStorage.setItem("favorites", JSON.stringify(favorites))
    }
  }, [favorites, user])

  // Toggle favorite: cuando hay user -> llamadas al backend; sino -> toggle local ids
  async function toggleFavorite(pubId) {
    if (user) {
      const exists = favoriteIds.includes(pubId)
      if (exists) {
        try {
          await api.delete(`/favoritos/${pubId}`)
          setFavorites((prev) => prev.filter((f) => (typeof f === "object" ? f.id !== pubId : f !== pubId)))
        } catch (err) {
          console.error("Error quitando favorito", err)
        }
      } else {
        try {
          const { data } = await api.post(`/favoritos/${pubId}`)
          // backend devuelve la publicación añadida (obj) -> agregar al arreglo
          setFavorites((prev) => [...prev, data])
        } catch (err) {
          console.error("Error agregando favorito", err)
        }
      }
    } else {
      // fallback en localStorage (array de ids)
      setFavorites((prev) => {
        const next = Array.isArray(prev)
          ? (prev.includes(pubId) ? prev.filter((id) => id !== pubId) : [...prev, pubId])
          : ([pubId]) // improbable, pero garantizamos array de ids
        localStorage.setItem("favorites", JSON.stringify(next))
        return next
      })
    }
  }

  const value = { favorites, favoriteIds, toggleFavorite }
  return <FavCtx.Provider value={value}>{children}</FavCtx.Provider>
}
