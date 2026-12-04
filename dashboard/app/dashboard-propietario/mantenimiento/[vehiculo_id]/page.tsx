'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Wrench, AlertTriangle, CheckCircle2, History, ShieldCheck, Loader2, ArrowLeft, Download } from 'lucide-react'
import { toast } from 'sonner'
import { apiClient } from '@/lib/api'

// ============================================================
// TIPOS
// ============================================================
interface Vehiculo {
  id: string
  patente: string
  marca: string
  modelo: string
  anio: number
}

interface PlanItem {
  id: string
  componente_id: string
  componente_nombre: string
  intervalo_km: number | null
  intervalo_dias: number | null
  prioridad: string
  criticidad: string
}

interface Vencimiento {
  id: string
  plan_item_id: string
  componente_nombre: string
  km_actual: number | null
  km_proximo: number | null
  fecha_proximo: string | null
  estado: 'normal' | 'proximo' | 'critico' | 'vencido'
  vigente: boolean
}

// ============================================================
// COMPONENTE PRINCIPAL
// ============================================================
export default function PlanMantenimientoPage() {
  const params = useParams()
  const router = useRouter()
  const vehiculoId = params?.vehiculo_id as string

  const [vehiculo, setVehiculo] = useState<Vehiculo | null>(null)
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<PlanItem[]>([])
  const [vencimientos, setVencimientos] = useState<Vencimiento[]>([])
  const [modalResolver, setModalResolver] = useState<Vencimiento | null>(null)

  // Cargar datos
  const cargarDatos = async () => {
    if (!vehiculoId) return
    setLoading(true)
    try {
      // 1. Vehículo
      const vRes = await apiClient.get(`/api/propietario/vehiculos/${vehiculoId}`)
      setVehiculo(vRes.data)

      // 2. Planes del vehículo (items) - Nota: asumimos que el endpoint filtra por vehiculo_id
      const pRes = await apiClient.get(`/api/propietario/mantenimiento/planes?vehiculo_id=${vehiculoId}`)
      // Aplanamos los items de todos los planes asignados a este vehículo
      const allItems: PlanItem[] = []
      for (const plan of pRes.data.items || []) {
        // Necesitamos el detalle del plan para obtener los items
        const detRes = await apiClient.get(`/api/propietario/mantenimiento/planes/${plan.id}/items`)
        allItems.push(...(detRes.data || []))
      }
      setItems(allItems)

      // 3. Vencimientos del vehículo
      const venRes = await apiClient.get(`/api/propietario/mantenimiento/vencimientos?vehiculo_id=${vehiculoId}`)
      setVencimientos(venRes.data.items || [])

    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Error cargando datos del vehículo')
    } finally {
      setLoading(false)
    }
  }

  // Generar Plan Base
  const handleGenerarPlanBase = async () => {
    setLoading(true)
    try {
      await apiClient.post(`/api/propietario/mantenimiento/planes/generar-base/${vehiculoId}`)
      toast.success('Plan Base generado exitosamente')
      await cargarDatos() // Recargar la tabla
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Error generando Plan Base')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarDatos()
  }, [vehiculoId])

  if (loading) {
    return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin" /></div>
  }

  if (!vehiculo) {
    return <div className="p-12 text-center text-muted-foreground">Vehículo no encontrado</div>
  }

  // Filtrar items por categoría (simulado por ahora)
  // Idealmente, el backend debe devolver el tipo (preventivo/correctivo) en el plan.
  const itemsEstandar = items.filter(i => (i.intervalo_km && i.intervalo_km <= 20000) || (i.intervalo_dias && i.intervalo_dias <= 365))
  const itemsPreventivo = items.filter(i => !itemsEstandar.includes(i))
  const itemsCorrectivo: PlanItem[] = [] // En el futuro, los correctivos vendrán de las novedades/OT

  return (
    <div className="space-y-6 pb-24">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Plan de Mantenimiento</h1>
          <p className="text-muted-foreground">
            {vehiculo.patente} — {vehiculo.marca} {vehiculo.modelo} ({vehiculo.anio})
          </p>
        </div>
        <div className="ml-auto">
          <Button variant="outline">
            <Download className="h-4 w-4 mr-2" />
            Exportar
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="control" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="control">Control Diario</TabsTrigger>
          <TabsTrigger value="estandar">Estándar</TabsTrigger>
          <TabsTrigger value="preventivo">Preventivo</TabsTrigger>
          <TabsTrigger value="correctivo">Correctivo</TabsTrigger>
          <TabsTrigger value="historial">Historial</TabsTrigger>
        </TabsList>

        {/* 1. CONTROL DIARIO */}
        <TabsContent value="control" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-blue-600" />
                Checklist de Inicio de Turno
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <p>Próximamente: Integración con la app del chofer (check-in)</p>
                <p className="text-sm mt-2">Acá se verán los ítems reportados al iniciar el turno.</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. ESTÁNDAR */}
        <TabsContent value="estandar" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Wrench className="h-5 w-5 text-primary" />
                Plan Estándar (Base)
              </CardTitle>
              {itemsEstandar.length === 0 && (
                <Button size="sm" onClick={handleGenerarPlanBase}>
                  Generar Plan Base
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <TablaItems items={itemsEstandar} vencimientos={vencimientos} onResolver={setModalResolver} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. PREVENTIVO */}
        <TabsContent value="preventivo" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-orange-600" />
                Mantenimiento Preventivo (Desgaste)
              </CardTitle>
              <Button size="sm" variant="outline" onClick={() => toast.info('Agregar componente (pendiente)')}>
                + Agregar Componente
              </Button>
            </CardHeader>
            <CardContent>
              <TablaItems items={itemsPreventivo} vencimientos={vencimientos} onResolver={setModalResolver} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. CORRECTIVO */}
        <TabsContent value="correctivo" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-red-600" />
                Reparaciones (Correctivos)
              </CardTitle>
              <Button size="sm" variant="outline" onClick={() => toast.info('Registrar reparación (pendiente)')}>
                + Registrar Reparación
              </Button>
            </CardHeader>
            <CardContent>
              <TablaItems items={itemsCorrectivo} vencimientos={[]} onResolver={setModalResolver} />
            </CardContent>
          </Card>
        </TabsContent>

        {/* 5. HISTORIAL */}
        <TabsContent value="historial" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Historial de Servicios</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <p>Próximamente: Listado de intervenciones pasadas.</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal Resolver (reutilizado de la pantalla anterior) */}
      <ModalResolver
        vencimiento={modalResolver}
        onClose={() => setModalResolver(null)}
        onResolved={() => {
          setModalResolver(null)
          cargarDatos()
        }}
      />
    </div>
  )
}

// ============================================================
// COMPONENTES AUXILIARES
// ============================================================

function TablaItems({ items, vencimientos, onResolver }: { items: PlanItem[], vencimientos: Vencimiento[], onResolver: (v: Vencimiento) => void }) {
  if (items.length === 0) {
    return <div className="text-center py-8 text-muted-foreground">No hay componentes en esta categoría.</div>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="border-b">
          <tr className="text-left">
            <th className="pb-2">Componente</th>
            <th className="pb-2">Frecuencia</th>
            <th className="pb-2 text-right">Km Actual</th>
            <th className="pb-2 text-right">Próximo</th>
            <th className="pb-2">Estado</th>
            <th className="pb-2 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const venc = vencimientos.find(v => v.plan_item_id === item.id)
            const estado = venc?.estado || 'normal'

            return (
              <tr key={item.id} className="border-b hover:bg-muted/50">
                <td className="py-2 font-medium">{item.componente_nombre}</td>
                <td className="py-2">
                  {item.intervalo_km ? `${item.intervalo_km} km` : ''}
                  {item.intervalo_dias ? `${item.intervalo_dias} días` : ''}
                </td>
                <td className="py-2 text-right">{venc?.km_actual?.toLocaleString() || '-'}</td>
                <td className="py-2 text-right">{venc?.km_proximo?.toLocaleString() || '-'}</td>
                <td className="py-2">
                  <span className={`px-2 py-0.5 rounded-full text-xs ${
                    estado === 'normal' ? 'bg-green-100 text-green-700' :
                    estado === 'proximo' ? 'bg-yellow-100 text-yellow-700' :
                    estado === 'critico' ? 'bg-orange-100 text-orange-700' :
                    'bg-red-100 text-red-700'
                  }`}>
                    {estado}
                  </span>
                </td>
                <td className="py-2 text-right">
                  {venc && (
                    <Button variant="ghost" size="sm" onClick={() => onResolver(venc)}>
                      <CheckCircle2 className="h-4 w-4 mr-1" />
                      Registrar
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ============================================================
// MODAL RESOLVER (Mismo código que en vencimientos/page.tsx)
// ============================================================
function ModalResolver({
  vencimiento,
  onClose,
  onResolved,
}: {
  vencimiento: Vencimiento | null
  onClose: () => void
  onResolved: () => void
}) {
  const [kmResolver, setKmResolver] = useState('')
  const [fechaResolucion, setFechaResolucion] = useState(new Date().toISOString().split('T')[0])
  const [costo, setCosto] = useState('')
  const [observaciones, setObservaciones] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (vencimiento) {
      setKmResolver(String(vencimiento.km_actual || 0))
    }
  }, [vencimiento])

  if (!vencimiento) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!kmResolver) {
      toast.error('Ingresá el km al resolver')
      return
    }
    setSubmitting(true)
    try {
      await apiClient.post(
        `/api/propietario/mantenimiento/vencimientos/${vencimiento.id}/resolver`,
        {
          km_al_resolver: parseInt(kmResolver),
          fecha_resolucion: fechaResolucion,
          costo: costo ? parseFloat(costo) : null,
          observaciones: observaciones.trim() || null,
        }
      )
      toast.success('Vencimiento resuelto')
      setKmResolver('')
      setCosto('')
      setObservaciones('')
      onResolved()
    } catch (error: any) {
      toast.error(error?.response?.data?.detail || 'Error resolviendo vencimiento')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={!!vencimiento} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar Service</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="bg-muted p-3 rounded mb-2 text-sm">
            <strong>{vencimiento.componente_nombre}</strong>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Km al resolver *</Label>
              <Input
                type="number"
                value={kmResolver}
                onChange={(e) => setKmResolver(e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Fecha *</Label>
              <Input
                type="date"
                value={fechaResolucion}
                onChange={(e) => setFechaResolucion(e.target.value)}
                required
              />
            </div>
          </div>
          <div>
            <Label>Costo</Label>
            <Input
              type="number"
              value={costo}
              onChange={(e) => setCosto(e.target.value)}
              placeholder="0"
            />
          </div>
          <div>
            <Label>Observaciones</Label>
            <Textarea
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              rows={2}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Guardando...' : 'Guardar Service'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}