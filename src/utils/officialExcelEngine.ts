import * as XLSX from 'xlsx';
import {
  AreaType,
  DayArray,
  ObstetricEventType,
  OfficialPatientColumnMapping,
  OfficialReportState,
  OfficialServiceId,
  ParsedSheetData,
  ParsedWorkbook,
  PatientDatabaseRecord,
  PatientEventType,
  SexType,
} from '../types/officialReport';
import {
  AGE_GROUP_ROWS,
  aggregatePatientsIntoOfficialState,
  classifyAgeGroup,
  computeMovementSectionTotals,
  computeServiceDailySeries,
  emptyDays,
  getDaysInMonth,
  MONTH_NAMES_ES,
  sumDays,
} from './officialCalculations';

function norm(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(value).trim();
}

function toInt(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value));
  }
  const cleaned = String(value ?? '').replace(/[^\d-]/g, '');
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback;
}

export async function parseOfficialExcelFile(file: File): Promise<ParsedWorkbook> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, {
    type: 'array',
    cellDates: true,
    raw: false,
    dateNF: 'yyyy-mm-dd',
  });

  const sheets: ParsedSheetData[] = wb.SheetNames.map((name) => {
    const sheet = wb.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: false,
    });

    if (matrix.length === 0) return { name, headers: [], rows: [] };

    let headerRowIdx = 0;
    for (let i = 0; i < Math.min(matrix.length, 15); i++) {
      const nonEmpty = matrix[i].filter((c) => formatCell(c) !== '').length;
      if (nonEmpty >= 3) {
        headerRowIdx = i;
        break;
      }
    }

    const rawHeaders = matrix[headerRowIdx].map((c, idx) => formatCell(c) || `Columna_${idx + 1}`);
    const seen = new Map<string, number>();
    const headers = rawHeaders.map((h) => {
      const cnt = seen.get(h) ?? 0;
      seen.set(h, cnt + 1);
      return cnt === 0 ? h : `${h} (${cnt + 1})`;
    });

    const rows: Record<string, string>[] = [];
    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const rawRow = matrix[r];
      const rec: Record<string, string> = {};
      let hasAny = false;
      for (let c = 0; c < headers.length; c++) {
        const val = formatCell(rawRow[c]);
        rec[headers[c]] = val;
        if (val !== '') hasAny = true;
      }
      if (hasAny) rows.push(rec);
    }

    return { name, headers, rows };
  }).filter((s) => s.headers.length > 0);

  return { fileName: file.name, sheets };
}

function findHeader(headers: string[], candidates: string[]): string {
  const list = headers.map((h) => ({ raw: h, n: norm(h) }));
  for (const cand of candidates) {
    const nc = norm(cand);
    const exact = list.find((h) => h.n === nc);
    if (exact) return exact.raw;
  }
  for (const cand of candidates) {
    const nc = norm(cand);
    const partial = list.find((h) => h.n.includes(nc) || nc.includes(h.n));
    if (partial && partial.n.length >= 2) return partial.raw;
  }
  return '';
}

export function detectSheetFormat(sheet: ParsedSheetData): {
  mode: 'patients' | 'matrix';
  mapping: OfficialPatientColumnMapping;
} {
  // Check if sheet has day columns 1..15+ (official 1-31 matrix)
  const dayMatches = ['1', '2', '3', '4', '5', '10', '15', '20', '25'].filter((d) =>
    sheet.headers.some((h) => norm(h) === d)
  ).length;

  const mapping: OfficialPatientColumnMapping = {
    fecha: findHeader(sheet.headers, ['fecha', 'fecha_movimiento', 'fecha ingreso', 'dia', 'date']),
    servicio: findHeader(sheet.headers, ['servicio', 'area_servicio', 'sala', 'unidad', 'sector']),
    movimiento: findHeader(sheet.headers, [
      'tipo_movimiento',
      'tipo movimiento',
      'movimiento',
      'estado',
      'evento',
      'condicion',
    ]),
    paciente: findHeader(sheet.headers, ['paciente', 'nombre y apellido', 'apellido y nombre', 'nombre']),
    documento: findHeader(sheet.headers, ['cedula', 'ci', 'dni', 'documento', 'hc', 'historia_clinica']),
    edad: findHeader(sheet.headers, ['edad', 'anos', 'age']),
    unidadEdad: findHeader(sheet.headers, ['unidad_edad', 'unidad edad', 'tipo_edad', 'unidad']),
    sexo: findHeader(sheet.headers, ['sexo', 'genero', 'sex']),
    procedencia: findHeader(sheet.headers, [
      'area_procedencia',
      'procedencia',
      'area',
      'poblacion',
      'jurisdiccion',
      'origen',
    ]),
    cama: findHeader(sheet.headers, ['cama', 'nro_cama', 'habitacion']),
    diagnostico: findHeader(sheet.headers, ['diagnostico', 'patologia', 'motivo', 'cie10']),
    eventoObstetrico: findHeader(sheet.headers, [
      'evento_obstetrico',
      'evento obstetrico',
      'obstetricia',
      'parto',
      'nacimiento',
    ]),
    diasInternacion: findHeader(sheet.headers, ['dias_internacion', 'dias internacion', 'estancia']),
  };

  const mode = dayMatches >= 6 && !mapping.paciente ? 'matrix' : 'patients';
  return { mode, mapping };
}

function classifyService(raw: string): OfficialServiceId {
  const n = norm(raw);
  if (n.includes('matern') || n.includes('ginec') || n.includes('obst')) return 'maternidad';
  if (n.includes('cirug') || n.includes('quirurg')) return 'cirugia';
  if (n.includes('pediat') || n.includes('neonat') || n.includes('nino')) return 'pediatria';
  return 'clinica';
}

function classifySex(raw: string): SexType {
  const n = norm(raw);
  if (n.startsWith('f') || n.includes('mujer') || n.includes('femen')) return 'F';
  return 'M';
}

function classifyArea(raw: string): AreaType {
  const n = norm(raw);
  if (
    n.includes('fuera') ||
    n === 'fa' ||
    n === 'f.a.' ||
    n.includes('extern') ||
    n.includes('otro')
  ) {
    return 'FA';
  }
  return 'AREA';
}

function classifyMovement(raw: string): PatientEventType | null {
  const n = norm(raw);
  if (!n) return null;
  if (n.includes('fallec') || n.includes('defun') || n.includes('obito')) {
    if (n.includes('antes') || n.includes('<') || n.includes('menor') || n.includes('lt48')) {
      return 'fallecido_lt48';
    }
    return 'fallecido_ge48';
  }
  if (n.includes('ing. y egr') || n.includes('ing y egr') || n.includes('mismo dia')) {
    return 'ing_egr_dia';
  }
  if (n.includes('traslado de') || n.includes('recib') || n.includes('pase de')) {
    return 'traslado_de';
  }
  if (n.includes('traslado a') || n.includes('enviad') || n.includes('deriv')) {
    return 'traslado_a';
  }
  if (n.includes('egres') || n.includes('alta') || n.includes('salid')) {
    return 'egresado';
  }
  if (n.includes('ingres') || n.includes('admis')) {
    return 'ingresado';
  }
  if (n.includes('anterior') || n.includes('inicial') || n.includes('saldo')) {
    return 'anterior';
  }
  if (n.includes('internado') || n.includes('censo') || n.includes('activo')) {
    return 'internado_dia';
  }
  return null;
}

function classifyObstetricEvent(raw: string): ObstetricEventType {
  const n = norm(raw);
  if (!n) return '';
  if (n.includes('cesar')) return 'cesarea';
  if (n.includes('abort')) return 'aborto';
  if (n.includes('legrad') || n.includes('curet')) return 'legrado';

  if (n.includes('nac') || n.includes('vivo') || n.includes('muerto')) {
    const isDead = n.includes('muert') || n.includes('obito') || n.includes('natim');
    const isLt2500 = n.includes('<') || n.includes('menor') || n.includes('bajo peso');
    if (isDead) return isLt2500 ? 'nac_muerto_lt2500' : 'nac_muerto_ge2500';
    return isLt2500 ? 'nac_vivo_lt2500' : 'nac_vivo_ge2500';
  }

  if (n.includes('parto')) {
    const isHigh = n.includes('alto') || n.includes('ar');
    if (n.includes('enf') || n.includes('obst')) {
      return isHigh ? 'parto_ar_enf_obst' : 'parto_br_enf_obst';
    }
    if (n.includes('pc')) {
      return isHigh ? 'parto_ar_med_pc' : 'parto_br_med_pc';
    }
    return isHigh ? 'parto_ar_med_pn' : 'parto_br_med_pn';
  }

  return '';
}

function parseAge(rawEdad: string, rawUnidad: string): { anios: number; dias?: number } {
  const u = norm(rawUnidad);
  const eNorm = norm(rawEdad);
  const num = toInt(rawEdad, 25);

  if (u.includes('dia') || eNorm.includes('dia') || eNorm.endsWith('d')) {
    return { anios: 0, dias: num };
  }
  if (u.includes('mes') || eNorm.includes('mes') || eNorm.endsWith('m')) {
    return { anios: 0, dias: Math.max(28, num * 30) };
  }
  return { anios: num };
}

function extractDayFromDate(rawDate: string, targetYear: number, targetMonth: number): {
  isoDate: string;
  day: number;
  matchesTargetMonth: boolean;
} {
  const trimmed = rawDate.trim();
  // Pure day number 1..31
  if (/^\d{1,2}$/.test(trimmed)) {
    const d = Math.min(31, Math.max(1, Number.parseInt(trimmed, 10)));
    return {
      isoDate: `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day: d,
      matchesTargetMonth: true,
    };
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number.parseInt(isoMatch[1], 10);
    const m = Number.parseInt(isoMatch[2], 10);
    const d = Math.min(31, Math.max(1, Number.parseInt(isoMatch[3], 10)));
    return {
      isoDate: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day: d,
      matchesTargetMonth: y === targetYear && m === targetMonth,
    };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (dmyMatch) {
    const d = Math.min(31, Math.max(1, Number.parseInt(dmyMatch[1], 10)));
    const m = Number.parseInt(dmyMatch[2], 10);
    let y = Number.parseInt(dmyMatch[3], 10);
    if (y < 100) y += 2000;
    return {
      isoDate: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
      day: d,
      matchesTargetMonth: y === targetYear && m === targetMonth,
    };
  }

  return {
    isoDate: `${targetYear}-${String(targetMonth).padStart(2, '0')}-01`,
    day: 1,
    matchesTargetMonth: true,
  };
}

export function extractBedArraysFromWorkbook(
  workbook: ParsedWorkbook
): Partial<Record<OfficialServiceId, DayArray>> {
  const result: Partial<Record<OfficialServiceId, DayArray>> = {};
  const bedSheet = workbook.sheets.find((s) => norm(s.name).includes('cama'));
  if (!bedSheet) return result;

  const srvHeader = findHeader(bedSheet.headers, ['servicio', 'area', 'unidad']);
  if (!srvHeader) return result;

  for (const row of bedSheet.rows) {
    const srvRaw = row[srvHeader];
    if (!srvRaw) continue;
    const srvId = classifyService(srvRaw);
    const arr = emptyDays(0);
    for (let d = 1; d <= 31; d++) {
      const col = bedSheet.headers.find((h) => norm(h) === String(d));
      if (col) arr[d - 1] = toInt(row[col], 0);
    }
    result[srvId] = arr;
  }

  return result;
}

export function buildOfficialStateFromPatientSheet(params: {
  sheet: ParsedSheetData;
  mapping: OfficialPatientColumnMapping;
  workbook: ParsedWorkbook;
  baseState: OfficialReportState;
  filterBySelectedMonth: boolean;
}): {
  nextState: OfficialReportState;
  skippedRows: { rowNumber: number; paciente: string; motivo: string }[];
} {
  const { sheet, mapping, workbook, baseState, filterBySelectedMonth } = params;
  const { anio, mes } = baseState.header;

  const patients: PatientDatabaseRecord[] = [];
  const skippedRows: { rowNumber: number; paciente: string; motivo: string }[] = [];

  sheet.rows.forEach((raw, idx) => {
    const rawMov = mapping.movimiento ? raw[mapping.movimiento] : '';
    const movimiento = classifyMovement(rawMov);
    const paciente = (mapping.paciente ? raw[mapping.paciente] : '').trim() || `Paciente #${idx + 1}`;

    if (!movimiento) {
      skippedRows.push({
        rowNumber: idx + 2,
        paciente,
        motivo: rawMov ? `Movimiento no reconocido ("${rawMov}")` : 'Tipo de movimiento vacío',
      });
      return;
    }

    const rawFecha = mapping.fecha ? raw[mapping.fecha] : '';
    const parsedDate = extractDayFromDate(rawFecha, anio, mes);
    if (filterBySelectedMonth && rawFecha && !parsedDate.matchesTargetMonth) {
      return;
    }

    const rawServicio = mapping.servicio ? raw[mapping.servicio] : 'Clínica General';
    const servicio = classifyService(rawServicio);
    const sexo = classifySex(mapping.sexo ? raw[mapping.sexo] : 'M');
    const procedenciaRaw = mapping.procedencia ? raw[mapping.procedencia] : 'AREA';
    const procedencia = classifyArea(procedenciaRaw);

    const { anios, dias } = parseAge(
      mapping.edad ? raw[mapping.edad] : '30',
      mapping.unidadEdad ? raw[mapping.unidadEdad] : ''
    );
    const grupoEtario = classifyAgeGroup(anios, dias, sexo);
    const eventoObstetrico = classifyObstetricEvent(
      mapping.eventoObstetrico ? raw[mapping.eventoObstetrico] : ''
    );

    patients.push({
      id: `pat_${idx}_${Date.now().toString(36)}`,
      fecha: parsedDate.isoDate,
      dia: parsedDate.day,
      paciente,
      documento: (mapping.documento ? raw[mapping.documento] : '').trim(),
      servicio,
      servicioOriginal: rawServicio,
      edadAnios: anios,
      edadDias: dias,
      grupoEtario,
      sexo,
      procedencia,
      procedenciaOriginal: procedenciaRaw,
      movimiento,
      movimientoOriginal: rawMov,
      eventoObstetrico,
      diagnostico: (mapping.diagnostico ? raw[mapping.diagnostico] : '').trim(),
      cama: (mapping.cama ? raw[mapping.cama] : '').trim(),
    });
  });

  const bedOverrides = extractBedArraysFromWorkbook(workbook);
  const nextState = aggregatePatientsIntoOfficialState(patients, baseState, bedOverrides);

  // If diasInternacion column is mapped, add up days of hospitalization per service/day
  if (mapping.diasInternacion) {
    sheet.rows.forEach((raw) => {
      const daysVal = toInt(raw[mapping.diasInternacion], 0);
      if (daysVal <= 0) return;
      const rawFecha = mapping.fecha ? raw[mapping.fecha] : '';
      const parsedDate = extractDayFromDate(rawFecha, anio, mes);
      if (filterBySelectedMonth && rawFecha && !parsedDate.matchesTargetMonth) return;
      const srv = classifyService(mapping.servicio ? raw[mapping.servicio] : 'Clínica General');
      nextState.services[srv].diasInternacion[parsedDate.day - 1] += daysVal;
    });
  }

  return { nextState, skippedRows };
}

export function buildOfficialStateFromMatrixWorkbook(
  workbook: ParsedWorkbook,
  baseState: OfficialReportState
): OfficialReportState {
  const next: OfficialReportState = JSON.parse(JSON.stringify(baseState)) as OfficialReportState;

  const readDaysFromRow = (row: Record<string, string>, headers: string[]): DayArray => {
    const arr = emptyDays(0);
    for (let d = 1; d <= 31; d++) {
      const col = headers.find((h) => norm(h) === String(d));
      if (col) arr[d - 1] = toInt(row[col], 0);
    }
    return arr;
  };

  for (const sheet of workbook.sheets) {
    const labelCol = sheet.headers[0] || '';
    const subCol = sheet.headers[1] || '';

    let inOutsideArea = false;
    let currentService: OfficialServiceId = 'maternidad';

    for (const row of sheet.rows) {
      const textCombined = norm(`${row[labelCol] ?? ''} ${row[subCol] ?? ''} ${Object.values(row).slice(0, 3).join(' ')}`);
      if (!textCombined) continue;

      if (textCombined.includes('fuera de area')) inOutsideArea = true;
      if (textCombined.includes('poblacion asignada')) inOutsideArea = false;

      if (textCombined.includes('maternidad')) currentService = 'maternidad';
      if (textCombined.includes('clinica general')) currentService = 'clinica';
      if (textCombined.includes('cirugia')) currentService = 'cirugia';
      if (textCombined.includes('pediatria')) currentService = 'pediatria';

      // Match age rows for Movimiento Hospitalario
      const target = inOutsideArea ? next.movimiento.fueraArea : next.movimiento.area;
      if (textCombined.includes('menor de 28 dias')) {
        target.lt28d = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('28 dias a 11 meses') && !textCombined.includes('- area') && !textCombined.includes('- fa')) {
        target.d28_11m = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('1 a 4 anos') && !textCombined.includes('- area') && !textCombined.includes('- fa')) {
        target.y1_4 = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('5 - 14 anos') && !textCombined.includes('- area') && !textCombined.includes('- fa')) {
        target.y5_14 = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('15 a 49 anos hombres') && !textCombined.includes('-')) {
        target.y15_49_m = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('15 a 49 anos mujeres') && !textCombined.includes('-')) {
        target.y15_49_f = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('camas disponibles')) {
        next.services[currentService].camasDisponibles = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('ingresado')) {
        next.services[currentService].ingresado = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('egresados') && !textCombined.includes('fallecidos')) {
        next.services[currentService].egresados = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('traslado de')) {
        next.services[currentService].trasladoDe = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('traslado a')) {
        next.services[currentService].trasladoA = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('ing. y egr')) {
        next.services[currentService].ingYEgrDia = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('dias de internacion')) {
        next.services[currentService].diasInternacion = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('antes de 48')) {
        next.services[currentService].fallecidosLt48 = readDaysFromRow(row, sheet.headers);
      } else if (textCombined.includes('48 horas y mas')) {
        next.services[currentService].fallecidosGe48 = readDaysFromRow(row, sheet.headers);
      }
    }
  }

  return next;
}

export function exportOfficialReportToExcel(state: OfficialReportState): void {
  const wb = XLSX.utils.book_new();
  const daysCount = getDaysInMonth(state.header.anio, state.header.mes);
  const monthLabel = `${MONTH_NAMES_ES[(state.header.mes - 1 + 12) % 12]} ${state.header.anio}`;
  const dayHeaders = Array.from({ length: 31 }, (_, i) => String(i + 1));

  const buildRow = (num: string | number, label: string, sub: string, arr: DayArray) => {
    const total = sumDays(arr, daysCount);
    return [num, label, sub, total, ...arr.map((v, idx) => (idx < daysCount ? v : ''))];
  };

  // Sheet 1: MOVIMIENTO HOSPITALARIO
  const movTotals = computeMovementSectionTotals(state.movimiento);
  const movSheetRows: (string | number)[][] = [
    [state.header.pais, '', state.header.ministerio, '', `${state.header.regionNumeral} ${state.header.regionNombre}`],
    [state.header.areaTitulo, '', state.header.establecimiento, '', monthLabel],
    [],
    ['N°', 'MOVIMIENTO HOSPITALARIO', 'SEXO', 'TOTAL', ...dayHeaders],
    ['', 'PACIENTES HOSPITALIZADOS DE POBLACION ASIGNADA', '', '', ...Array(31).fill('')],
    ...AGE_GROUP_ROWS.map((r) =>
      buildRow(
        r.subLabel === 'F' ? '' : r.rowArea,
        r.label,
        r.subLabel || '',
        state.movimiento.area[r.key]
      )
    ),
    buildRow('', 'TOTAL POBLACION ASIGNADA', '', movTotals.areaByDay),
    ['', 'PACIENTES HOSPITALIZADOS PROCEDENTES DE FUERA DE AREA', '', '', ...Array(31).fill('')],
    ...AGE_GROUP_ROWS.map((r) =>
      buildRow(
        r.subLabel === 'F' ? '' : r.rowFa,
        r.label,
        r.subLabel || '',
        state.movimiento.fueraArea[r.key]
      )
    ),
    buildRow('', 'TOTAL FUERA DE AREA', '', movTotals.faByDay),
  ];
  const wsMov = XLSX.utils.aoa_to_sheet(movSheetRows);
  wsMov['!cols'] = [{ wch: 5 }, { wch: 36 }, { wch: 6 }, { wch: 9 }, ...Array(31).fill({ wch: 5 })];
  XLSX.utils.book_append_sheet(wb, wsMov, 'MOVIMIENTO HOSPITALARIO');

  // Service sheets
  const buildServiceSheet = (srvId: OfficialServiceId, sheetTitle: string) => {
    const srv = state.services[srvId];
    const computed = computeServiceDailySeries(srv);
    const rows: (string | number)[][] = [
      [state.header.pais, '', state.header.ministerio, '', monthLabel],
      [srv.title, '', state.header.establecimiento],
      [],
      ['N°', 'CENSO DIARIO', 'DETALLE', 'TOTAL', ...dayHeaders],
      buildRow(srv.rowNumbers.camas, 'CAMAS DISPONIBLES', '', srv.camasDisponibles),
      buildRow(srv.rowNumbers.pacientesDias, 'PACIENTES DIAS', '', computed.pacientesDias),
      buildRow(srv.rowNumbers.delDiaAnterior, 'PACIENTES', 'DEL DIA ANTERIOR', computed.delDiaAnterior),
      ...(srv.hasTransfers ? [buildRow('', 'PACIENTES', 'TRASLADO DE', srv.trasladoDe)] : []),
      buildRow(srv.rowNumbers.ingresado, 'PACIENTES', 'INGRESADO', srv.ingresado),
      buildRow(srv.rowNumbers.egresados, 'PACIENTES', 'EGRESADOS', srv.egresados),
      ...(srv.hasTransfers ? [buildRow('', 'PACIENTES', 'TRASLADO A', srv.trasladoA)] : []),
      buildRow(srv.rowNumbers.paraElDiaSiguiente, 'PACIENTES', 'PARA EL DIA SIGUIENTE', computed.paraElDiaSiguiente),
      buildRow(srv.rowNumbers.ingYEgrDia, 'PACIENTES', 'ING. Y EGR. DEL DIA', srv.ingYEgrDia),
      buildRow(srv.rowNumbers.diasInternacion, 'DIAS DE INTERNACION', '', srv.diasInternacion),
      buildRow(srv.rowNumbers.fallecidosLt48, 'EGRESOS FALLECIDOS', 'ANTES DE 48 HORAS', srv.fallecidosLt48),
      buildRow(srv.rowNumbers.fallecidosGe48, 'EGRESOS FALLECIDOS', '48 HORAS Y MAS', srv.fallecidosGe48),
    ];

    if (srvId === 'maternidad' && srv.obstetrics) {
      const ob = srv.obstetrics;
      rows.push(
        [],
        buildRow(25, 'Del Área de Responsabilidad', '', ob.areaResp),
        buildRow(26, 'Fuera del Área de Responsabilidad', '', ob.fueraAreaResp),
        buildRow(27, 'PARTOS Alto Riesgo', 'Medico PN', ob.partoArMedPn),
        buildRow(28, 'PARTOS Alto Riesgo', 'Medico PC', ob.partoArMedPc),
        buildRow(29, 'PARTOS Alto Riesgo', 'Enf. y Obst.', ob.partoArEnfObst),
        buildRow(30, 'PARTOS Bajo Riesgo', 'Medico PN', ob.partoBrMedPn),
        buildRow(31, 'PARTOS Bajo Riesgo', 'Medico PC', ob.partoBrMedPc),
        buildRow(32, 'PARTOS Bajo Riesgo', 'Enf. y Obst.', ob.partoBrEnfObst),
        buildRow(34, 'NACIMIENTOS VIVOS', '< 2.500 grs.', ob.nacVivoLt2500),
        buildRow(35, 'NACIMIENTOS VIVOS', '> 2.500 grs.', ob.nacVivoGe2500),
        buildRow(36, 'NACIMIENTOS MUERTOS', '< 2.500 grs.', ob.nacMuertoLt2500),
        buildRow(37, 'NACIMIENTOS MUERTOS', '> 2.500 grs.', ob.nacMuertoGe2500),
        buildRow('', 'NÚMERO DE CESAREAS', '', ob.cesareas),
        buildRow('', 'NUMERO DE CURETAJES', 'ABORTOS', ob.abortos),
        buildRow('', 'NUMERO DE CURETAJES', 'LEGRADOS', ob.legrados)
      );
    }

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 5 }, { wch: 26 }, { wch: 24 }, { wch: 9 }, ...Array(31).fill({ wch: 5 })];
    XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
  };

  buildServiceSheet('maternidad', 'MATERNIDAD Y GINECOLOGIA');
  buildServiceSheet('clinica', 'CLINICA GENERAL');
  buildServiceSheet('cirugia', 'CIRUGIA');
  buildServiceSheet('pediatria', 'PEDIATRIA');

  if (state.patients.length > 0) {
    const patRows = state.patients.map((p) => ({
      Fecha: p.fecha,
      Dia: p.dia,
      Paciente: p.paciente,
      Documento: p.documento,
      Servicio: p.servicioOriginal || p.servicio,
      Edad_Anios: p.edadAnios,
      Sexo: p.sexo,
      Procedencia: p.procedencia === 'FA' ? 'Fuera de Área' : 'Población Asignada',
      Tipo_Movimiento: p.movimientoOriginal || p.movimiento,
      Cama: p.cama,
      Diagnostico: p.diagnostico,
      Evento_Obstetrico: p.eventoObstetrico,
    }));
    const wsPat = XLSX.utils.json_to_sheet(patRows);
    XLSX.utils.book_append_sheet(wb, wsPat, 'BASE DE PACIENTES');
  }

  XLSX.writeFile(wb, `MOVIMIENTO_HOSPITALARIO_${MONTH_NAMES_ES[(state.header.mes - 1 + 12) % 12]}_${state.header.anio}.xlsx`);
}

export function downloadOfficialExcelTemplate(anio: number, mes: number): void {
  const wb = XLSX.utils.book_new();
  const ym = `${anio}-${String(mes).padStart(2, '0')}`;

  const samplePatients = [
    { Fecha: `${ym}-01`, Paciente: 'Benítez, María José', Documento: '4123890', Servicio: 'Maternidad y Ginecología', Edad: 26, Unidad_Edad: 'años', Sexo: 'F', Procedencia: 'Población asignada', Tipo_Movimiento: 'Del día anterior', Cama: 'MAT-01', Diagnostico: 'Trabajo de parto', Evento_Obstetrico: '', Dias_Internacion: 1 },
    { Fecha: `${ym}-01`, Paciente: 'Acosta, Ramona', Documento: '3891204', Servicio: 'Maternidad y Ginecología', Edad: 31, Unidad_Edad: 'años', Sexo: 'F', Procedencia: 'Fuera de área', Tipo_Movimiento: 'Ingresado', Cama: 'MAT-02', Diagnostico: 'Parto vaginal bajo riesgo', Evento_Obstetrico: 'Parto Bajo Riesgo Enf. y Obst.', Dias_Internacion: 1 },
    { Fecha: `${ym}-01`, Paciente: 'RN Acosta', Documento: 'RN-001', Servicio: 'Pediatría', Edad: 1, Unidad_Edad: 'dias', Sexo: 'M', Procedencia: 'Fuera de área', Tipo_Movimiento: 'Ingresado', Cama: 'NEO-01', Diagnostico: 'Recién nacido sano >2500g', Evento_Obstetrico: '', Dias_Internacion: 1 },
    { Fecha: `${ym}-01`, Paciente: 'Galeano, Roberto', Documento: '2145980', Servicio: 'Clínica General', Edad: 58, Unidad_Edad: 'años', Sexo: 'M', Procedencia: 'Población asignada', Tipo_Movimiento: 'Ingresado', Cama: 'CL-104', Diagnostico: 'Hipertensión arterial descompensada', Evento_Obstetrico: '', Dias_Internacion: 1 },
    { Fecha: `${ym}-01`, Paciente: 'Villalba, Carmen', Documento: '1982340', Servicio: 'Clínica General', Edad: 64, Unidad_Edad: 'años', Sexo: 'F', Procedencia: 'Población asignada', Tipo_Movimiento: 'Egresado', Cama: 'CL-102', Diagnostico: 'Neumonía resuelta', Evento_Obstetrico: '', Dias_Internacion: 3 },
    { Fecha: `${ym}-02`, Paciente: 'Mendoza, Lucas', Documento: '5412098', Servicio: 'Pediatría', Edad: 3, Unidad_Edad: 'años', Sexo: 'M', Procedencia: 'Población asignada', Tipo_Movimiento: 'Ingresado', Cama: 'PED-03', Diagnostico: 'Bronquiolitis aguda', Evento_Obstetrico: '', Dias_Internacion: 1 },
    { Fecha: `${ym}-02`, Paciente: 'Ortiz, Rosa', Documento: '3512904', Servicio: 'Cirugía', Edad: 42, Unidad_Edad: 'años', Sexo: 'F', Procedencia: 'Población asignada', Tipo_Movimiento: 'Ingresado', Cama: 'CIR-05', Diagnostico: 'Colelitiasis sintomática', Evento_Obstetrico: '', Dias_Internacion: 1 },
    { Fecha: `${ym}-02`, Paciente: 'Giménez, Sonia', Documento: '4590123', Servicio: 'Maternidad y Ginecología', Edad: 29, Unidad_Edad: 'años', Sexo: 'F', Procedencia: 'Población asignada', Tipo_Movimiento: 'Ingresado', Cama: 'MAT-04', Diagnostico: 'Cesárea segmentaria', Evento_Obstetrico: 'Cesárea', Dias_Internacion: 1 },
    { Fecha: `${ym}-03`, Paciente: 'Rojas, Mateo', Documento: '6120944', Servicio: 'Pediatría', Edad: 8, Unidad_Edad: 'meses', Sexo: 'M', Procedencia: 'Fuera de área', Tipo_Movimiento: 'Ingresado', Cama: 'PED-06', Diagnostico: 'Gastroenteritis aguda', Evento_Obstetrico: '', Dias_Internacion: 2 },
    { Fecha: `${ym}-03`, Paciente: 'Cáceres, Juan Carlos', Documento: '1490231', Servicio: 'Clínica General', Edad: 72, Unidad_Edad: 'años', Sexo: 'M', Procedencia: 'Población asignada', Tipo_Movimiento: 'Fallecido 48 horas y más', Cama: 'CL-108', Diagnostico: 'Insuficiencia cardíaca', Evento_Obstetrico: '', Dias_Internacion: 4 },
    { Fecha: `${ym}-04`, Paciente: 'Silva, Lorena', Documento: '3782901', Servicio: 'Cirugía', Edad: 34, Unidad_Edad: 'años', Sexo: 'F', Procedencia: 'Población asignada', Tipo_Movimiento: 'Traslado de', Cama: 'CIR-02', Diagnostico: 'Postoperatorio apendicectomía', Evento_Obstetrico: '', Dias_Internacion: 2 },
    { Fecha: `${ym}-05`, Paciente: 'Duarte, Marcos', Documento: '5901234', Servicio: 'Pediatría', Edad: 11, Unidad_Edad: 'años', Sexo: 'M', Procedencia: 'Población asignada', Tipo_Movimiento: 'Ingresado', Cama: 'PED-02', Diagnostico: 'Fractura de antebrazo', Evento_Obstetrico: '', Dias_Internacion: 1 },
  ];

  const wsPat = XLSX.utils.json_to_sheet(samplePatients);
  wsPat['!cols'] = [
    { wch: 12 },
    { wch: 24 },
    { wch: 12 },
    { wch: 24 },
    { wch: 8 },
    { wch: 12 },
    { wch: 6 },
    { wch: 20 },
    { wch: 22 },
    { wch: 10 },
    { wch: 30 },
    { wch: 26 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPat, 'Base_Pacientes');

  const daysCols = Array.from({ length: 31 }, (_, i) => String(i + 1));
  const bedRows: Record<string, string | number>[] = [
    { Servicio: 'Maternidad y Ginecología', ...Object.fromEntries(daysCols.map((d) => [d, 10])) },
    { Servicio: 'Clínica General', ...Object.fromEntries(daysCols.map((d) => [d, 16])) },
    { Servicio: 'Cirugía', ...Object.fromEntries(daysCols.map((d) => [d, 10])) },
    { Servicio: 'Pediatría', ...Object.fromEntries(daysCols.map((d) => [d, 10])) },
  ];
  const wsBeds = XLSX.utils.json_to_sheet(bedRows);
  XLSX.utils.book_append_sheet(wb, wsBeds, 'Camas_Disponibles');

  XLSX.writeFile(wb, `Plantilla_Base_Movimiento_Hospitalario_${ym}.xlsx`);
}
