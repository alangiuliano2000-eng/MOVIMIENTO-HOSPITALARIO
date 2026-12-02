export type SexType = 'M' | 'F';
export type AreaType = 'AREA' | 'FA'; // Población Asignada vs Fuera de Área

export type AgeGroupKey =
  | 'lt28d'
  | 'd28_11m'
  | 'y1_4'
  | 'y5_14'
  | 'y15_49_m'
  | 'y15_49_f'
  | 'y50_m'
  | 'y50_f';

export type OfficialServiceId =
  | 'maternidad'
  | 'clinica'
  | 'cirugia'
  | 'pediatria';

export type PatientEventType =
  | 'anterior'
  | 'traslado_de'
  | 'ingresado'
  | 'egresado'
  | 'traslado_a'
  | 'ing_egr_dia'
  | 'fallecido_lt48'
  | 'fallecido_ge48'
  | 'internado_dia'; // Cuenta como paciente hospitalizado / día de internación

export type ObstetricEventType =
  | ''
  | 'parto_ar_med_pn'
  | 'parto_ar_med_pc'
  | 'parto_ar_enf_obst'
  | 'parto_br_med_pn'
  | 'parto_br_med_pc'
  | 'parto_br_enf_obst'
  | 'nac_vivo_lt2500'
  | 'nac_vivo_ge2500'
  | 'nac_muerto_lt2500'
  | 'nac_muerto_ge2500'
  | 'cesarea'
  | 'aborto'
  | 'legrado';

export type DayArray = number[]; // Length 31 (index 0 = day 1, index 30 = day 31)

export interface ServiceCensusBlock {
  id: OfficialServiceId;
  title: string;
  rowNumbers: {
    camas: number;
    pacientesDias: number;
    delDiaAnterior: number;
    ingresado: number;
    egresados: number;
    paraElDiaSiguiente: number;
    ingYEgrDia: number;
    diasInternacion: number;
    fallecidosLt48: number;
    fallecidosGe48: number;
  };
  hasTransfers: boolean;
  ageBreakdownMode: 'maternidad' | 'clinica' | 'none' | 'pediatria';
  // Editable daily arrays (length 31)
  camasDisponibles: DayArray;
  delDiaAnteriorDay1: number; // Editable day 1 starting census; days 2..31 chain from previous day's paraElDiaSiguiente unless manually overridden
  delDiaAnteriorOverrides: (number | null)[]; // Optional manual overrides per day
  trasladoDe: DayArray;
  ingresado: DayArray;
  egresados: DayArray;
  trasladoA: DayArray;
  ingYEgrDia: DayArray;
  diasInternacion: DayArray;
  fallecidosLt48: DayArray;
  fallecidosGe48: DayArray;
  // Demographic breakdown per service (length 31)
  demographics: Record<string, DayArray>;
  // Maternidad y Ginecología extra rows (25..37)
  obstetrics?: {
    areaResp: DayArray;
    fueraAreaResp: DayArray;
    partoArMedPn: DayArray;
    partoArMedPc: DayArray;
    partoArEnfObst: DayArray;
    partoBrMedPn: DayArray;
    partoBrMedPc: DayArray;
    partoBrEnfObst: DayArray;
    nacVivoLt2500: DayArray;
    nacVivoGe2500: DayArray;
    nacMuertoLt2500: DayArray;
    nacMuertoGe2500: DayArray;
    cesareas: DayArray;
    abortos: DayArray;
    legrados: DayArray;
  };
}

export interface MovementMatrixSection {
  area: Record<AgeGroupKey, DayArray>; // Rows 1..7
  fueraArea: Record<AgeGroupKey, DayArray>; // Rows 8..14
}

export interface PatientDatabaseRecord {
  id: string;
  fecha: string; // YYYY-MM-DD
  dia: number; // 1..31
  paciente: string;
  documento: string;
  servicio: OfficialServiceId;
  servicioOriginal: string;
  edadAnios: number;
  edadDias?: number;
  grupoEtario: AgeGroupKey;
  sexo: SexType;
  procedencia: AreaType;
  procedenciaOriginal: string;
  movimiento: PatientEventType;
  movimientoOriginal: string;
  eventoObstetrico: ObstetricEventType;
  diagnostico: string;
  cama: string;
}

export interface OfficialHospitalHeader {
  pais: string;
  ministerio: string;
  regionNumeral: string;
  regionNombre: string;
  areaTitulo: string;
  establecimiento: string;
  responsable: string;
  mes: number; // 1..12
  anio: number;
}

export interface ExcelImportSummary {
  fileName: string;
  sheetName: string;
  mode: 'patients' | 'matrix';
  importedAt: string;
  recordCount: number;
  skippedCount: number;
}

export interface OfficialReportState {
  header: OfficialHospitalHeader;
  movimiento: MovementMatrixSection;
  services: Record<OfficialServiceId, ServiceCensusBlock>;
  patients: PatientDatabaseRecord[];
  observaciones: string;
  lastImport?: ExcelImportSummary;
  syncFromMovementToDemographics: boolean;
}

export interface ParsedSheetData {
  name: string;
  headers: string[];
  rows: Record<string, string>[];
}

export interface ParsedWorkbook {
  fileName: string;
  sheets: ParsedSheetData[];
}

export interface OfficialPatientColumnMapping {
  fecha: string;
  servicio: string;
  movimiento: string;
  paciente: string;
  documento: string;
  edad: string;
  unidadEdad: string;
  sexo: string;
  procedencia: string;
  cama: string;
  diagnostico: string;
  eventoObstetrico: string;
  diasInternacion: string;
}
