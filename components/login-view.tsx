'use client'

import { ChefHat } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { signIn } from '@/lib/auth'

const INPUT_CLASS =
  'mt-2 min-h-12 w-full rounded-xl border border-input bg-card px-3.5 text-base outline-none transition focus:border-primary focus:ring-3 focus:ring-primary/15'

export function LoginView() {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError(null)
    // Si entra, el cambio de sesión sustituye esta pantalla.
    setError(await signIn(String(form.get('email')).trim(), String(form.get('password'))))
    setPending(false)
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center bg-background px-5 py-10">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
        <ChefHat className="size-7" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-[1.75rem] font-extrabold tracking-tight">Menú Semanal</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Entra una vez y la sesión quedará abierta en este dispositivo.
      </p>
      <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-4">
        <label className="text-sm font-semibold">
          Correo
          <input type="email" name="email" autoComplete="username" required className={INPUT_CLASS} />
        </label>
        <label className="text-sm font-semibold">
          Contraseña
          <input
            type="password"
            name="password"
            autoComplete="current-password"
            required
            className={INPUT_CLASS}
          />
        </label>
        {error ? (
          <p role="alert" className="text-sm font-medium text-pretty text-destructive">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="mt-2 min-h-12 rounded-2xl bg-primary px-4 text-[15px] font-semibold text-primary-foreground transition active:scale-[0.99] disabled:opacity-50"
        >
          {pending ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  )
}
