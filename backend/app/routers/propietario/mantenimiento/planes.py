"""
Router de planes de mantenimiento para propietario.

Endpoints:
- GET    /planes                       listar planes del propietario
- POST   /planes                       crear plan
- POST   /planes/{plan_id}/items       agregar item al plan
- POST   /planes/{plan_id}/asignar     asignar plan a vehiculo(s)
- GET    /planes/{plan_id}/items       listar items
- POST   /planes/generar-base/{vehiculo_id}  crear plan base y asignarlo
"""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, desc, func, and_
from uuid import UUID
from typing import Optional, List

from app.database import get_db
from app.dependencies import get_propietario_id, get_current_user
from app.models.fleet import (
    MantenimientoPlan,
    MantenimientoPlanItem,
    MantenimientoPlanVehiculo,
    MantenimientoCatalogoComponente,
    MantenimientoCatalogoSubsistema,
    Vehiculo,
    PropietarioVehiculo,
)
from app.schemas.mantenimiento_schemas import (
    PlanCreate,
    PlanResponse,
    PlanItemCreate,
    PlanItemResponse,
    AsignarPlanRequest,
    AsignarPlanResponse,
)

router = APIRouter()


# ============================================================
# HELPERS
# ============================================================

async def _verificar_plan_propietario(
    db: AsyncSession, plan_id: UUID, propietario_id: UUID, control_base_id: UUID
) -> MantenimientoPlan:
    """Verifica que el plan existe y pertenece al propietario + tenant."""
    query = select(MantenimientoPlan).where(
        MantenimientoPlan.id == plan_id,
        MantenimientoPlan.propietario_id == propietario_id,
        MantenimientoPlan.control_base_id == control_base_id,
    )
    result = await db.execute(query)
    plan = result.scalar_one_or_none()
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Plan no encontrado",
        )
    return plan


# ============================================================
# ENDPOINTS
# ============================================================

@router.get("", response_model=dict)
async def listar_planes(
    vehiculo_id: Optional[UUID] = Query(None),
    tipo: Optional[str] = Query(None),
    activo: Optional[bool] = Query(None),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    propietario_id: UUID = Depends(get_propietario_id),
    current_user: tuple = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Lista los planes del propietario con filtros opcionales."""
    _, control_base_id, _, _ = current_user

    query = select(MantenimientoPlan).where(
        MantenimientoPlan.propietario_id == propietario_id,
        MantenimientoPlan.control_base_id == control_base_id,
    )

    if vehiculo_id:
        subq = (
            select(MantenimientoPlanVehiculo.plan_id)
            .where(
                MantenimientoPlanVehiculo.vehiculo_id == vehiculo_id,
                MantenimientoPlanVehiculo.activo == True,
            )
        )
        query = query.where(MantenimientoPlan.id.in_(subq))

    if tipo:
        query = query.where(MantenimientoPlan.tipo == tipo)
    if activo is not None:
        query = query.where(MantenimientoPlan.activo == activo)

    query = query.order_by(desc(MantenimientoPlan.created_at)).limit(limit).offset(offset)
    result = await db.execute(query)
    planes = result.scalars().all()

    items = []
    for plan in planes:
        items_count = await db.scalar(
            select(func.count(MantenimientoPlanItem.id))
            .where(MantenimientoPlanItem.plan_id == plan.id)
        )
        vehiculos_count = await db.scalar(
            select(func.count(MantenimientoPlanVehiculo.id))
            .where(
                MantenimientoPlanVehiculo.plan_id == plan.id,
                MantenimientoPlanVehiculo.activo == True,
            )
        )
        items.append({
            "id": str(plan.id),
            "nombre": plan.nombre,
            "tipo": plan.tipo,
            "descripcion": plan.descripcion,
            "umbrales_override": plan.umbrales_override,
            "activo": plan.activo,
            "items_count": items_count or 0,
            "vehiculos_count": vehiculos_count or 0,
            "created_at": plan.created_at.isoformat() if plan.created_at else None,
            "updated_at": plan.updated_at.isoformat() if plan.updated_at else None,
        })

    return {"total": len(items), "items": items}


@router.post("", response_model=PlanResponse, status_code=201)
async def crear_plan(
    data: PlanCreate,
    propietario_id: UUID = Depends(get_propietario_id),
    current_user: tuple = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Crea un nuevo plan de mantenimiento."""
    _, control_base_id, _, _ = current_user

    existente = await db.scalar(
        select(MantenimientoPlan.id).where(
            MantenimientoPlan.control_base_id == control_base_id,
            MantenimientoPlan.propietario_id == propietario_id,
            MantenimientoPlan.nombre == data.nombre,
        )
    )
    if existente:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Ya existe un plan con nombre '{data.nombre}'",
        )

    plan = MantenimientoPlan(
        control_base_id=control_base_id,
        propietario_id=propietario_id,
        nombre=data.nombre,
        tipo=data.tipo,
        descripcion=data.descripcion,
        umbrales_override=data.umbrales_override,
        activo=True,
    )
    db.add(plan)
    await db.commit()
    await db.refresh(plan)

    return PlanResponse(
        id=plan.id,
        nombre=plan.nombre,
        tipo=plan.tipo,
        descripcion=plan.descripcion,
        umbrales_override=plan.umbrales_override,
        activo=plan.activo,
        items_count=0,
        vehiculos_count=0,
        created_at=plan.created_at,
        updated_at=plan.updated_at,
    )


@router.post("/{plan_id}/items", response_model=PlanItemResponse, status_code=201)
async def agregar_item(
    plan_id: UUID,
    data: PlanItemCreate,
    propietario_id: UUID = Depends(get_propietario_id),
    current_user: tuple = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Agrega un item a un plan existente."""
    _, control_base_id, _, _ = current_user

    await _verificar_plan_propietario(db, plan_id, propietario_id, control_base_id)

    componente = await db.scalar(
        select(MantenimientoCatalogoComponente).where(
            MantenimientoCatalogoComponente.id == data.componente_id,
            MantenimientoCatalogoComponente.activo == True,
        )
    )
    if not componente:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Componente no encontrado en el catalogo",
        )

    item = MantenimientoPlanItem(
        control_base_id=control_base_id,
        plan_id=plan_id,
        componente_id=data.componente_id,
        control_id=data.control_id,
        intervalo_km=data.intervalo_km,
        intervalo_dias=data.intervalo_dias,
        intervalo_meses=data.intervalo_meses,
        prioridad=data.prioridad,
        criticidad=data.criticidad,
        obligatorio=data.obligatorio,
        instrucciones=data.instrucciones,
        umbrales_override=data.umbrales_override,
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)

    return PlanItemResponse(
        id=item.id,
        plan_id=item.plan_id,
        componente_id=item.componente_id,
        componente_nombre=componente.nombre,
        control_id=item.control_id,
        intervalo_km=item.intervalo_km,
        intervalo_dias=item.intervalo_dias,
        intervalo_meses=item.intervalo_meses,
        prioridad=item.prioridad,
        criticidad=item.criticidad,
        obligatorio=item.obligatorio,
        instrucciones=item.instrucciones,
        created_at=item.created_at,
    )


@router.post("/{plan_id}/asignar", response_model=AsignarPlanResponse)
async def asignar_plan(
    plan_id: UUID,
    data: AsignarPlanRequest,
    propietario_id: UUID = Depends(get_propietario_id),
    current_user: tuple = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Asigna un plan a uno o mas vehiculos del propietario."""
    _, control_base_id, _, _ = current_user

    await _verificar_plan_propietario(db, plan_id, propietario_id, control_base_id)

    asignados = 0
    fallidos = 0
    errores = []

    for vehiculo_id in data.vehiculo_ids:
        try:
            vehiculo = await db.scalar(
                select(Vehiculo)
                .join(PropietarioVehiculo, PropietarioVehiculo.vehiculo_id == Vehiculo.id)
                .where(
                    Vehiculo.id == vehiculo_id,
                    PropietarioVehiculo.propietario_id == propietario_id,
                    PropietarioVehiculo.activo == True,
                )
            )
            if not vehiculo:
                fallidos += 1
                errores.append({
                    "vehiculo_id": str(vehiculo_id),
                    "error": "Vehiculo no encontrado o no pertenece al propietario",
                })
                continue

            existente = await db.scalar(
                select(MantenimientoPlanVehiculo).where(
                    MantenimientoPlanVehiculo.control_base_id == control_base_id,
                    MantenimientoPlanVehiculo.plan_id == plan_id,
                    MantenimientoPlanVehiculo.vehiculo_id == vehiculo_id,
                )
            )
            if existente:
                if not existente.activo:
                    existente.activo = True
                    asignados += 1
                continue

            asignacion = MantenimientoPlanVehiculo(
                control_base_id=control_base_id,
                plan_id=plan_id,
                vehiculo_id=vehiculo_id,
                compatibilidad_override=data.compatibilidad_override,
                compatibilidad_override_motivo=data.compatibilidad_override_motivo,
                compatibilidad_override_autor_id=propietario_id if data.compatibilidad_override else None,
                compatibilidad_override_en=(
                    func.now() if data.compatibilidad_override else None
                ),
                activo=True,
            )
            db.add(asignacion)
            asignados += 1
        except Exception as e:
            fallidos += 1
            errores.append({"vehiculo_id": str(vehiculo_id), "error": str(e)})

    await db.commit()

    return AsignarPlanResponse(
        asignados=asignados,
        fallidos=fallidos,
        errores=errores,
    )


@router.get("/{plan_id}/items", response_model=List[PlanItemResponse])
async def listar_items(
    plan_id: UUID,
    propietario_id: UUID = Depends(get_propietario_id),
    current_user: tuple = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Lista los items de un plan."""
    _, control_base_id, _, _ = current_user
    await _verificar_plan_propietario(db, plan_id, propietario_id, control_base_id)

    query = select(MantenimientoPlanItem).where(
        MantenimientoPlanItem.plan_id == plan_id,
    ).order_by(MantenimientoPlanItem.created_at)

    items = (await db.execute(query)).scalars().all()

    result = []
    for item in items:
        componente = await db.scalar(
            select(MantenimientoCatalogoComponente).where(
                MantenimientoCatalogoComponente.id == item.componente_id
            )
        )
        result.append(PlanItemResponse(
            id=item.id,
            plan_id=item.plan_id,
            componente_id=item.componente_id,
            componente_nombre=componente.nombre if componente else "",
            control_id=item.control_id,
            intervalo_km=item.intervalo_km,
            intervalo_dias=item.intervalo_dias,
            intervalo_meses=item.intervalo_meses,
            prioridad=item.prioridad,
            criticidad=item.criticidad,
            obligatorio=item.obligatorio,
            instrucciones=item.instrucciones,
            created_at=item.created_at,
        ))

    return result


# ============================================================
# NUEVO ENDPOINT: GENERAR PLAN BASE (corregido)
# ============================================================
@router.post("/generar-base/{vehiculo_id}", response_model=PlanResponse, status_code=201)
async def generar_plan_base(
    vehiculo_id: UUID,
    propietario_id: UUID = Depends(get_propietario_id),
    current_user: tuple = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Genera un 'Plan Estándar' con los 10 componentes de la infografia
    y lo asigna al vehiculo.
    Si el componente no existe en el catalogo, lo crea automaticamente.
    """
    _, control_base_id, _, _ = current_user

    # 1. Verificar que el vehiculo pertenece al propietario
    vehiculo = await db.scalar(
        select(Vehiculo)
        .join(PropietarioVehiculo, PropietarioVehiculo.vehiculo_id == Vehiculo.id)
        .where(
            Vehiculo.id == vehiculo_id,
            PropietarioVehiculo.propietario_id == propietario_id,
            PropietarioVehiculo.activo == True,
        )
    )
    if not vehiculo:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vehiculo no encontrado o no pertenece al propietario",
        )

    # 2. Verificar si ya tiene un plan base
    nombre_plan = f"Plan Base - {vehiculo.patente}"
    plan_existente = await db.scalar(
        select(MantenimientoPlan).where(
            MantenimientoPlan.control_base_id == control_base_id,
            MantenimientoPlan.propietario_id == propietario_id,
            MantenimientoPlan.nombre == nombre_plan,
        )
    )
    
    if plan_existente:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El vehículo ya tiene un Plan Base generado.",
        )

    # 3. Crear el Plan
    plan = MantenimientoPlan(
        control_base_id=control_base_id,
        propietario_id=propietario_id,
        nombre=nombre_plan,
        tipo="preventivo",
        descripcion="Plan estandar de fabrica generado automaticamente.",
        activo=True,
    )
    db.add(plan)
    await db.flush()  # Para obtener el plan.id

    # 4. Crear los items
    items_base = [
        {"nombre": "Aceite y filtro de motor", "km": 10000, "dias": None},
        {"nombre": "Filtro de aire", "km": 20000, "dias": None},
        {"nombre": "Filtro de combustible", "km": 20000, "dias": None},
        {"nombre": "Filtro de habitáculo", "km": 15000, "dias": None},
        {"nombre": "Pastillas de freno delanteras", "km": 30000, "dias": None},
        {"nombre": "Pastillas de freno traseras", "km": 30000, "dias": None},
        {"nombre": "Batería", "km": None, "dias": 1095}, # 3 años
        {"nombre": "Bujías", "km": 30000, "dias": None},
        {"nombre": "Amortiguadores delanteros", "km": 80000, "dias": None},
        {"nombre": "Cubiertas", "km": 40000, "dias": None},
    ]

    for item_data in items_base:
        # Buscar componente con búsqueda flexible (ilike)
        componente = await db.scalar(
            select(MantenimientoCatalogoComponente).where(
                MantenimientoCatalogoComponente.nombre.ilike(f"%{item_data['nombre']}%"),
                MantenimientoCatalogoComponente.activo == True
            )
        )
        
        # Si no existe, crearlo en el catálogo
        if not componente:
            subsistema = await db.scalar(
                select(MantenimientoCatalogoSubsistema).limit(1)
            )
            if not subsistema:
                continue # No podemos crear sin subsistema

            componente = MantenimientoCatalogoComponente(
                subsistema_id=subsistema.id,
                nombre=item_data['nombre'],
                descripcion="Creado automaticamente por Plan Base",
                activo=True,
            )
            db.add(componente)
            await db.flush()

        # Agregar el item al plan
        plan_item = MantenimientoPlanItem(
            control_base_id=control_base_id,
            plan_id=plan.id,
            componente_id=componente.id,
            intervalo_km=item_data["km"],
            intervalo_dias=item_data["dias"],
            prioridad="media",
            criticidad="importante",
            obligatorio=True,
        )
        db.add(plan_item)

    # 5. Asignar el plan al vehiculo
    asignacion = MantenimientoPlanVehiculo(
        control_base_id=control_base_id,
        plan_id=plan.id,
        vehiculo_id=vehiculo_id,
        activo=True,
    )
    db.add(asignacion)

    await db.commit()
    await db.refresh(plan)

    # 6. Retornar el plan
    return PlanResponse(
        id=plan.id,
        nombre=plan.nombre,
        tipo=plan.tipo,
        descripcion=plan.descripcion,
        umbrales_override=plan.umbrales_override,
        activo=plan.activo,
        items_count=len(items_base),
        vehiculos_count=1,
        created_at=plan.created_at,
        updated_at=plan.updated_at,
    )