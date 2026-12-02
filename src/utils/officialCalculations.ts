import {
  AgeGroupKey,
  DayArray,
  MovementMatrixSection,
  OfficialReportState,
  OfficialServiceId,
  PatientDatabaseRecord,
  ServiceCensusBlock,
} from '../types/officialReport';

export const MONTH_NAMES_ES = [
  'ENERO',
  'FEBRERO',
  'MARZO',
  'ABRIL',
  'MAYO',
  'JUNIO',
  'JULIO',
  'AGOSTO',
  'SEPTIEMBRE',
  'OCTUBRE',
  'NOVIEMBRE',
  'DICIEMBRE',
];

export const AGE_GROUP_ROWS: {
  key: AgeGroupKey;
  label: string;
  subLabel?: string;
  rowArea: number;
  rowFa: number;
}[] = [
  { key: 'lt28d', label: 'MENOR DE 28 DIAS', rowArea: 1, rowFa: 8 },
  { key: 'd28_11m', label: '28 DIAS A 11 MESES', rowArea: 2, rowFa: 9 },
  { key: 'y1_4', label: '1 A 4 AÑOS', rowArea: 3, rowFa: 10 },
  { key: 'y5_14', label: '5 - 14 AÑOS', rowArea: 4, rowFa: 11 },
  { key: 'y15_49_m', label: '15 A 49 AÑOS HOMBRES', rowArea: 5, rowFa: 12 },
  { key: 'y15_49_f', label: '15 A 49 AÑOS MUJERES', rowArea: 6, rowFa: 13 },
  { key: 'y50_m', label: '50 Y MAS AÑOS', subLabel: 'M', rowArea: 7, rowFa: 14 },
  { key: 'y50_f', label: '50 Y MAS AÑOS', subLabel: 'F', rowArea: 7, rowFa: 14 },
];

export function emptyDays(fill = 0): DayArray {
  return Array.from({ length: 31 }, () => fill);
}

export function sumDays(arr: DayArray, daysInMonth = 31): number {
  let total = 0;
  for (let i = 0; i < daysInMonth; i++) {
    total += Number(arr[i]) || 0;
  }
  return total;
}

export function getDaysInMonth(anio: number, mes: number): number {
  if (!anio || !mes) return 31;
  return new Date(anio, mes, 0).getDate();
}

export function createEmptyAgeRecord(): Record<AgeGroupKey, DayArray> {
  return {
    lt28d: emptyDays(),
    d28_11m: emptyDays(),
    y1_4: emptyDays(),
    y5_14: emptyDays(),
    y15_49_m: emptyDays(),
    y15_49_f: emptyDays(),
    y50_m: emptyDays(),
    y50_f: emptyDays(),
  };
}

export function createInitialServiceBlock(id: OfficialServiceId): ServiceCensusBlock {
  switch (id) {
    case 'maternidad':
      return {
        id: 'maternidad',
        title: 'MATERNIDAD Y GINECOLOGIA',
        rowNumbers: {
          camas: 15,
          pacientesDias: 16,
          delDiaAnterior: 17,
          ingresado: 18,
          egresados: 19,
          paraElDiaSiguiente: 20,
          ingYEgrDia: 21,
          diasInternacion: 22,
          fallecidosLt48: 23,
          fallecidosGe48: 24,
        },
        hasTransfers: true,
        ageBreakdownMode: 'maternidad',
        camasDisponibles: emptyDays(0),
        delDiaAnteriorDay1: 0,
        delDiaAnteriorOverrides: Array.from({ length: 31 }, () => null),
        trasladoDe: emptyDays(),
        ingresado: emptyDays(),
        egresados: emptyDays(),
        trasladoA: emptyDays(),
        ingYEgrDia: emptyDays(),
        diasInternacion: emptyDays(),
        fallecidosLt48: emptyDays(),
        fallecidosGe48: emptyDays(),
        demographics: {
          m15_49_area: emptyDays(),
          m15_49_fa: emptyDays(),
          m50_area: emptyDays(),
          m50_fa: emptyDays(),
        },
        obstetrics: {
          areaResp: emptyDays(),
          fueraAreaResp: emptyDays(),
          partoArMedPn: emptyDays(),
          partoArMedPc: emptyDays(),
          partoArEnfObst: emptyDays(),
          partoBrMedPn: emptyDays(),
          partoBrMedPc: emptyDays(),
          partoBrEnfObst: emptyDays(),
          nacVivoLt2500: emptyDays(),
          nacVivoGe2500: emptyDays(),
          nacMuertoLt2500: emptyDays(),
          nacMuertoGe2500: emptyDays(),
          cesareas: emptyDays(),
          abortos: emptyDays(),
          legrados: emptyDays(),
        },
      };
    case 'clinica':
      return {
        id: 'clinica',
        title: 'CENSO DIARIO — CLINICA GENERAL',
        rowNumbers: {
          camas: 38,
          pacientesDias: 39,
          delDiaAnterior: 40,
          ingresado: 41,
          egresados: 42,
          paraElDiaSiguiente: 43,
          ingYEgrDia: 44,
          diasInternacion: 45,
          fallecidosLt48: 46,
          fallecidosGe48: 47,
        },
        hasTransfers: true,
        ageBreakdownMode: 'clinica',
        camasDisponibles: emptyDays(0),
        delDiaAnteriorDay1: 0,
        delDiaAnteriorOverrides: Array.from({ length: 31 }, () => null),
        trasladoDe: emptyDays(),
        ingresado: emptyDays(),
        egresados: emptyDays(),
        trasladoA: emptyDays(),
        ingYEgrDia: emptyDays(),
        diasInternacion: emptyDays(),
        fallecidosLt48: emptyDays(),
        fallecidosGe48: emptyDays(),
        demographics: {
          h15_49_area: emptyDays(),
          m15_49_area: emptyDays(),
          h50_area: emptyDays(),
          m50_area: emptyDays(),
          h15_49_fa: emptyDays(),
          m15_49_fa: emptyDays(),
          h50_fa: emptyDays(),
          m50_fa: emptyDays(),
        },
      };
    case 'cirugia':
      return {
        id: 'cirugia',
        title: 'CENSO DIARIO — CIRUGIA',
        rowNumbers: {
          camas: 48,
          pacientesDias: 49,
          delDiaAnterior: 50,
          ingresado: 51,
          egresados: 52,
          paraElDiaSiguiente: 53,
          ingYEgrDia: 54,
          diasInternacion: 55,
          fallecidosLt48: 56,
          fallecidosGe48: 57,
        },
        hasTransfers: true,
        ageBreakdownMode: 'none',
        camasDisponibles: emptyDays(0),
        delDiaAnteriorDay1: 0,
        delDiaAnteriorOverrides: Array.from({ length: 31 }, () => null),
        trasladoDe: emptyDays(),
        ingresado: emptyDays(),
        egresados: emptyDays(),
        trasladoA: emptyDays(),
        ingYEgrDia: emptyDays(),
        diasInternacion: emptyDays(),
        fallecidosLt48: emptyDays(),
        fallecidosGe48: emptyDays(),
        demographics: {},
      };
    case 'pediatria':
      return {
        id: 'pediatria',
        title: 'CENSO DIARIO — PEDIATRIA',
        rowNumbers: {
          camas: 62,
          pacientesDias: 63,
          delDiaAnterior: 64,
          ingresado: 65,
          egresados: 66,
          paraElDiaSiguiente: 67,
          ingYEgrDia: 68,
          diasInternacion: 69,
          fallecidosLt48: 70,
          fallecidosGe48: 71,
        },
        hasTransfers: false,
        ageBreakdownMode: 'pediatria',
        camasDisponibles: emptyDays(0),
        delDiaAnteriorDay1: 0,
        delDiaAnteriorOverrides: Array.from({ length: 31 }, () => null),
        trasladoDe: emptyDays(),
        ingresado: emptyDays(),
        egresados: emptyDays(),
        trasladoA: emptyDays(),
        ingYEgrDia: emptyDays(),
        diasInternacion: emptyDays(),
        fallecidosLt48: emptyDays(),
        fallecidosGe48: emptyDays(),
        demographics: {
          d28_11m_area: emptyDays(),
          y1_4_area: emptyDays(),
          y5_14_area: emptyDays(),
          h15_49_area: emptyDays(),
          m15_49_area: emptyDays(),
          d28_11m_fa: emptyDays(),
          y1_4_fa: emptyDays(),
          y5_14_fa: emptyDays(),
          h15_49_fa: emptyDays(),
          m15_49_fa: emptyDays(),
        },
      };
  }
}

export function createInitialOfficialState(): OfficialReportState {
  const now = new Date();
  return {
    header: {
      pais: 'GOBIERNO DEL PARAGUAY',
      ministerio: 'MINISTERIO DE SALUD PÚBLICA Y BIENESTAR SOCIAL',
      regionNumeral: 'XV',
      regionNombre: 'REGIÓN SANITARIA PRESIDENTE HAYES',
      areaTitulo: 'AREA HOSPITALARIA',
      establecimiento: 'Hospital Regional',
      responsable: '',
      mes: now.getMonth() + 1,
      anio: now.getFullYear(),
    },
    movimiento: {
      area: createEmptyAgeRecord(),
      fueraArea: createEmptyAgeRecord(),
    },
    services: {
      maternidad: createInitialServiceBlock('maternidad'),
      clinica: createInitialServiceBlock('clinica'),
      cirugia: createInitialServiceBlock('cirugia'),
      pediatria: createInitialServiceBlock('pediatria'),
    },
    patients: [],
    observaciones: '',
    syncFromMovementToDemographics: true,
  };
}

export interface ComputedServiceDayValues {
  delDiaAnterior: DayArray;
  paraElDiaSiguiente: DayArray;
  pacientesDias: DayArray;
}

export function computeServiceDailySeries(block: ServiceCensusBlock): ComputedServiceDayValues {
  const delDiaAnterior = emptyDays();
  const paraElDiaSiguiente = emptyDays();
  const pacientesDias = emptyDays();

  for (let d = 0; d < 31; d++) {
    const override = block.delDiaAnteriorOverrides[d];
    const prevCount =
      override !== null && override !== undefined
        ? override
        : d === 0
        ? block.delDiaAnteriorDay1
        : paraElDiaSiguiente[d - 1];

    delDiaAnterior[d] = prevCount;
    const nextCount =
      prevCount +
      (block.trasladoDe[d] || 0) +
      (block.ingresado[d] || 0) -
      (block.egresados[d] || 0) -
      (block.trasladoA[d] || 0);

    paraElDiaSiguiente[d] = nextCount;
    pacientesDias[d] = Math.max(0, nextCount) + (block.ingYEgrDia[d] || 0);
  }

  return { delDiaAnterior, paraElDiaSiguiente, pacientesDias };
}

export function computeMovementSectionTotals(
  section: MovementMatrixSection
): {
  areaByDay: DayArray;
  faByDay: DayArray;
  grandByDay: DayArray;
  areaTotal: number;
  faTotal: number;
  grandTotal: number;
} {
  const areaByDay = emptyDays();
  const faByDay = emptyDays();
  const grandByDay = emptyDays();

  for (let d = 0; d < 31; d++) {
    let a = 0;
    let f = 0;
    for (const row of AGE_GROUP_ROWS) {
      a += section.area[row.key][d] || 0;
      f += section.fueraArea[row.key][d] || 0;
    }
    areaByDay[d] = a;
    faByDay[d] = f;
    grandByDay[d] = a + f;
  }

  return {
    areaByDay,
    faByDay,
    grandByDay,
    areaTotal: sumDays(areaByDay),
    faTotal: sumDays(faByDay),
    grandTotal: sumDays(grandByDay),
  };
}

export function classifyAgeGroup(
  edadAnios: number,
  edadDias: number | undefined,
  sexo: 'M' | 'F'
): AgeGroupKey {
  if (edadDias !== undefined && edadDias < 28) {
    return 'lt28d';
  }
  if (edadAnios === 0) {
    if (edadDias !== undefined && edadDias >= 28) return 'd28_11m';
    return 'd28_11m';
  }
  if (edadAnios >= 1 && edadAnios <= 4) return 'y1_4';
  if (edadAnios >= 5 && edadAnios <= 14) return 'y5_14';
  if (edadAnios >= 15 && edadAnios <= 49) {
    return sexo === 'F' ? 'y15_49_f' : 'y15_49_m';
  }
  return sexo === 'F' ? 'y50_f' : 'y50_m';
}

export function aggregatePatientsIntoOfficialState(
  patients: PatientDatabaseRecord[],
  baseState: OfficialReportState,
  bedOverrides?: Partial<Record<OfficialServiceId, DayArray>>
): OfficialReportState {
  const movimiento: MovementMatrixSection = {
    area: createEmptyAgeRecord(),
    fueraArea: createEmptyAgeRecord(),
  };

  const services: Record<OfficialServiceId, ServiceCensusBlock> = {
    maternidad: createInitialServiceBlock('maternidad'),
    clinica: createInitialServiceBlock('clinica'),
    cirugia: createInitialServiceBlock('cirugia'),
    pediatria: createInitialServiceBlock('pediatria'),
  };

  // Preserve bed capacities unless overridden
  (['maternidad', 'clinica', 'cirugia', 'pediatria'] as OfficialServiceId[]).forEach((sid) => {
    services[sid].camasDisponibles = bedOverrides?.[sid]
      ? [...bedOverrides[sid]!]
      : [...baseState.services[sid].camasDisponibles];
  });

  // Track day-1 starting census if records explicitly indicate 'anterior' on day 1
  for (const p of patients) {
    const dayIdx = Math.min(30, Math.max(0, (p.dia || 1) - 1));
    const srv = services[p.servicio];

    // 1. Service movement events
    switch (p.movimiento) {
      case 'anterior':
        if (dayIdx === 0) {
          srv.delDiaAnteriorDay1 += 1;
        } else {
          srv.delDiaAnteriorOverrides[dayIdx] =
            (srv.delDiaAnteriorOverrides[dayIdx] ?? 0) + 1;
        }
        break;
      case 'traslado_de':
        srv.trasladoDe[dayIdx] += 1;
        break;
      case 'ingresado':
        srv.ingresado[dayIdx] += 1;
        break;
      case 'egresado':
        srv.egresados[dayIdx] += 1;
        break;
      case 'traslado_a':
        srv.trasladoA[dayIdx] += 1;
        break;
      case 'ing_egr_dia':
        srv.ingYEgrDia[dayIdx] += 1;
        break;
      case 'fallecido_lt48':
        srv.fallecidosLt48[dayIdx] += 1;
        srv.egresados[dayIdx] += 1;
        break;
      case 'fallecido_ge48':
        srv.fallecidosGe48[dayIdx] += 1;
        srv.egresados[dayIdx] += 1;
        break;
      case 'internado_dia':
        // Direct daily census snapshot: count in Movimiento Hospitalario & service demographics
        break;
    }

    // 2. Count in Movimiento Hospitalario (rows 1..14) when patient is hospitalized/admitted/census
    const countsInHospitalization =
      p.movimiento === 'ingresado' ||
      p.movimiento === 'traslado_de' ||
      p.movimiento === 'internado_dia' ||
      p.movimiento === 'anterior';

    if (countsInHospitalization) {
      const targetBucket = p.procedencia === 'FA' ? movimiento.fueraArea : movimiento.area;
      targetBucket[p.grupoEtario][dayIdx] += 1;

      // Also populate service-level demographic breakdowns
      if (p.servicio === 'maternidad') {
        if (p.grupoEtario === 'y15_49_f') {
          srv.demographics[p.procedencia === 'FA' ? 'm15_49_fa' : 'm15_49_area'][dayIdx] += 1;
        } else if (p.grupoEtario === 'y50_f') {
          srv.demographics[p.procedencia === 'FA' ? 'm50_fa' : 'm50_area'][dayIdx] += 1;
        }
      } else if (p.servicio === 'clinica') {
        const suffix = p.procedencia === 'FA' ? 'fa' : 'area';
        if (p.grupoEtario === 'y15_49_m') srv.demographics[`h15_49_${suffix}`][dayIdx] += 1;
        if (p.grupoEtario === 'y15_49_f') srv.demographics[`m15_49_${suffix}`][dayIdx] += 1;
        if (p.grupoEtario === 'y50_m') srv.demographics[`h50_${suffix}`][dayIdx] += 1;
        if (p.grupoEtario === 'y50_f') srv.demographics[`m50_${suffix}`][dayIdx] += 1;
      } else if (p.servicio === 'pediatria') {
        const suffix = p.procedencia === 'FA' ? 'fa' : 'area';
        if (p.grupoEtario === 'd28_11m') srv.demographics[`d28_11m_${suffix}`][dayIdx] += 1;
        if (p.grupoEtario === 'y1_4') srv.demographics[`y1_4_${suffix}`][dayIdx] += 1;
        if (p.grupoEtario === 'y5_14') srv.demographics[`y5_14_${suffix}`][dayIdx] += 1;
        if (p.grupoEtario === 'y15_49_m') srv.demographics[`h15_49_${suffix}`][dayIdx] += 1;
        if (p.grupoEtario === 'y15_49_f') srv.demographics[`m15_49_${suffix}`][dayIdx] += 1;
      }
    }

    // 3. Obstetric events for Maternidad y Ginecología
    if (p.servicio === 'maternidad' && services.maternidad.obstetrics && p.eventoObstetrico) {
      const ob = services.maternidad.obstetrics;
      if (
        p.eventoObstetrico.startsWith('parto_') ||
        p.eventoObstetrico === 'cesarea'
      ) {
        if (p.procedencia === 'FA') ob.fueraAreaResp[dayIdx] += 1;
        else ob.areaResp[dayIdx] += 1;
      }
      switch (p.eventoObstetrico) {
        case 'parto_ar_med_pn':
          ob.partoArMedPn[dayIdx] += 1;
          break;
        case 'parto_ar_med_pc':
          ob.partoArMedPc[dayIdx] += 1;
          break;
        case 'parto_ar_enf_obst':
          ob.partoArEnfObst[dayIdx] += 1;
          break;
        case 'parto_br_med_pn':
          ob.partoBrMedPn[dayIdx] += 1;
          break;
        case 'parto_br_med_pc':
          ob.partoBrMedPc[dayIdx] += 1;
          break;
        case 'parto_br_enf_obst':
          ob.partoBrEnfObst[dayIdx] += 1;
          break;
        case 'nac_vivo_lt2500':
          ob.nacVivoLt2500[dayIdx] += 1;
          break;
        case 'nac_vivo_ge2500':
          ob.nacVivoGe2500[dayIdx] += 1;
          break;
        case 'nac_muerto_lt2500':
          ob.nacMuertoLt2500[dayIdx] += 1;
          break;
        case 'nac_muerto_ge2500':
          ob.nacMuertoGe2500[dayIdx] += 1;
          break;
        case 'cesarea':
          ob.cesareas[dayIdx] += 1;
          break;
        case 'aborto':
          ob.abortos[dayIdx] += 1;
          break;
        case 'legrado':
          ob.legrados[dayIdx] += 1;
          break;
      }
    }
  }

  return {
    ...baseState,
    movimiento,
    services,
    patients,
  };
}
