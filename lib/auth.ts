import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

/** undefined mientras se comprueba si hay una sesión guardada; null si no la hay. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)

  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => data.subscription.unsubscribe()
  }, [])

  return session
}

/** Devuelve el mensaje de error, o null si se ha podido entrar. */
export async function signIn(email: string, password: string): Promise<string | null> {
  if (!supabase) return 'Falta configurar la conexión con Supabase en .env.local.'
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (!error) return null
  if (error.code === 'invalid_credentials') return 'El correo o la contraseña no son correctos.'
  if (error.code === 'email_not_confirmed') return 'Falta confirmar este correo en Supabase.'
  if (error.status === 429) return 'Demasiados intentos. Espera un momento y vuelve a probar.'
  return 'No se ha podido entrar. Revisa la conexión y vuelve a intentarlo.'
}

/** Cierra la sesión solo en este dispositivo. */
export async function signOut(): Promise<void> {
  await supabase?.auth.signOut({ scope: 'local' })
}
