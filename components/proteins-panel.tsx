'use client'

import { CatalogPanel, type CatalogTexts } from '@/components/catalog-panel'
import { useApp } from '@/lib/store'

const TEXTS: CatalogTexts = {
  searchLabel: 'Buscar proteínas por nombre',
  noMatches: 'No hay proteínas que coincidan con',
  empty: 'Todavía no hay proteínas',
  addLabel: 'Añadir proteína',
  createTitle: 'Nueva proteína',
  renameTitle: 'Renombrar proteína',
  nameRequired: 'Escribe un nombre para la proteína.',
  placeholder: 'p. ej. Pollo',
  used: 'Usada',
  deleteNote: 'Ningún plato la usa. Podrás volver a crearla cuando quieras.',
}

/** Vista Proteínas dentro de Platos (RN-66). */
export function ProteinsPanel() {
  const { data, addProtein, renameProtein, deleteProtein } = useApp()
  const usage = new Map<string, number>()
  for (const { proteinId } of data.dishes) {
    if (proteinId) usage.set(proteinId, (usage.get(proteinId) ?? 0) + 1)
  }

  return (
    <CatalogPanel
      items={data.proteins}
      usage={usage}
      texts={TEXTS}
      onSave={(id, name) => (id ? renameProtein(id, name) : addProtein(name))}
      onDelete={deleteProtein}
    />
  )
}
