import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Moon,
  Printer,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import { ExcelImportModal } from './components/ExcelImportModal';
import { MovementMatrixTable, ServiceMatrixTable } from './components/OfficialMatrixTables';
import { PatientLedgerView } from './components/PatientLedgerView';
import {
  AgeGroupKey,
  ExcelImportSummary,
  OfficialReportState,
  OfficialServiceId,
  PatientDatabaseRecord,
  ServiceCensusBlock,
} from './types/officialReport';
import {
  aggregatePatientsIntoOfficialState,
  computeMovementSectionTotals,
  createInitialOfficialState,
  getDaysInMonth,
  MONTH_NAMES_ES,
  sumDays,
} from './utils/officialCalculations';
import {
  downloadOfficialExcelTemplate,
  exportOfficialReportToExcel,
} from './utils/officialExcelEngine';

type PrimaryTab = 'official' | 'patients';
type OfficialSheetTab =
  | 'movimiento'
  | 'maternidad'
  | 'clinica'
  | 'cirugia'
  | 'pediatria'
  | 'all';

const STORAGE_KEY = 'movhosp_mspybs_v1';
const THEME_KEY = 'movhosp_theme';

function ensureDayArray(arr: unknown, length = 31): number[] {
  const base = Array.from({ length }, () => 0);
  if (!Array.isArray(arr)) return base;
  for (let i = 0; i < length; i++) {
    base[i] = Number(arr[i]) || 0;
  }
  return base;
}

function hydrateService(
  saved: Partial<ServiceCensusBlock> | undefined,
  fallback: ServiceCensusBlock
): ServiceCensusBlock {
  if (!saved) return fallback;
  const demographics: Record<string, number[]> = { ...fallback.demographics };
  if (saved.demographics && typeof saved.demographics === 'object') {
    for (const key of Object.keys(fallback.demographics)) {
      demographics[key] = ensureDayArray(saved.demographics[key]);
    }
  }
  return {
    ...fallback,
    camasDisponibles: ensureDayArray(saved.camasDisponibles),
    delDiaAnteriorDay1: Number(saved.delDiaAnteriorDay1) || 0,
    delDiaAnteriorOverrides: Array.isArray(saved.delDiaAnteriorOverrides)
      ? saved.delDiaAnteriorOverrides.slice(0, 31)
      : fallback.delDiaAnteriorOverrides,
    trasladoDe: ensureDayArray(saved.trasladoDe),
    ingresado: ensureDayArray(saved.ingresado),
    egresados: ensureDayArray(saved.egresados),
    trasladoA: ensureDayArray(saved.trasladoA),
    ingYEgrDia: ensureDayArray(saved.ingYEgrDia),
    diasInternacion: ensureDayArray(saved.diasInternacion),
    fallecidosLt48: ensureDayArray(saved.fallecidosLt48),
    fallecidosGe48: ensureDayArray(saved.fallecidosGe48),
    demographics,
    obstetrics: fallback.obstetrics
      ? {
          areaResp: ensureDayArray(saved.obstetrics?.areaResp),
          fueraAreaResp: ensureDayArray(saved.obstetrics?.fueraAreaResp),
          partoArMedPn: ensureDayArray(saved.obstetrics?.partoArMedPn),
          partoArMedPc: ensureDayArray(saved.obstetrics?.partoArMedPc),
          partoArEnfObst: ensureDayArray(saved.obstetrics?.partoArEnfObst),
          partoBrMedPn: ensureDayArray(saved.obstetrics?.partoBrMedPn),
          partoBrMedPc: ensureDayArray(saved.obstetrics?.partoBrMedPc),
          partoBrEnfObst: ensureDayArray(saved.obstetrics?.partoBrEnfObst),
          nacVivoLt2500: ensureDayArray(saved.obstetrics?.nacVivoLt2500),
          nacVivoGe2500: ensureDayArray(saved.obstetrics?.nacVivoGe2500),
          nacMuertoLt2500: ensureDayArray(saved.obstetrics?.nacMuertoLt2500),
          nacMuertoGe2500: ensureDayArray(saved.obstetrics?.nacMuertoGe2500),
          cesareas: ensureDayArray(saved.obstetrics?.cesareas),
          abortos: ensureDayArray(saved.obstetrics?.abortos),
          legrados: ensureDayArray(saved.obstetrics?.legrados),
        }
      : undefined,
  };
}

function loadInitialState(): OfficialReportState {
  const fallback = createInitialOfficialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<OfficialReportState>;
    if (!parsed || typeof parsed !== 'object') return fallback;

    const areaKeys = Object.keys(fallback.movimiento.area) as AgeGroupKey[];
    const hydratedArea = { ...fallback.movimiento.area };
    const hydratedFa = { ...fallback.movimiento.fueraArea };
    for (const k of areaKeys) {
      hydratedArea[k] = ensureDayArray(parsed.movimiento?.area?.[k]);
      hydratedFa[k] = ensureDayArray(parsed.movimiento?.fueraArea?.[k]);
    }

    return {
      ...fallback,
      header: { ...fallback.header, ...(parsed.header || {}) },
      movimiento: { area: hydratedArea, fueraArea: hydratedFa },
      services: {
        maternidad: hydrateService(parsed.services?.maternidad, fallback.services.maternidad),
        clinica: hydrateService(parsed.services?.clinica, fallback.services.clinica),
        cirugia: hydrateService(parsed.services?.cirugia, fallback.services.cirugia),
        pediatria: hydrateService(parsed.services?.pediatria, fallback.services.pediatria),
      },
      patients: Array.isArray(parsed.patients) ? parsed.patients : [],
      observaciones: typeof parsed.observaciones === 'string' ? parsed.observaciones : '',
      lastImport: parsed.lastImport,
    };
  } catch {
    return fallback;
  }
}

export default function App() {
  const [state, setState] = useState<OfficialReportState>(loadInitialState);
  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>('official');
  const [sheetTab, setSheetTab] = useState<OfficialSheetTab>('movimiento');
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const daysInMonth = getDaysInMonth(state.header.anio, state.header.mes);
  const movTotals = useMemo(
    () => computeMovementSectionTotals(state.movimiento),
    [state.movimiento]
  );

  const summaryStats = useMemo(() => {
    const srvs = Object.values(state.services);
    const ingresos = srvs.reduce((acc, s) => acc + sumDays(s.ingresado, daysInMonth), 0);
    const egresos = srvs.reduce((acc, s) => acc + sumDays(s.egresados, daysInMonth), 0);
    const fallecidos = srvs.reduce(
      (acc, s) =>
        acc +
        sumDays(s.fallecidosLt48, daysInMonth) +
        sumDays(s.fallecidosGe48, daysInMonth),
      0
    );
    const ob = state.services.maternidad.obstetrics;
    const partos = ob
      ? sumDays(ob.partoArMedPn, daysInMonth) +
        sumDays(ob.partoArMedPc, daysInMonth) +
        sumDays(ob.partoArEnfObst, daysInMonth) +
        sumDays(ob.partoBrMedPn, daysInMonth) +
        sumDays(ob.partoBrMedPc, daysInMonth) +
        sumDays(ob.partoBrEnfObst, daysInMonth)
      : 0;
    const cesareas = ob ? sumDays(ob.cesareas, daysInMonth) : 0;

    return { ingresos, egresos, fallecidos, partos, cesareas };
  }, [state.services, daysInMonth]);

  const handleUpdateMovementCell = (
    area: 'area' | 'fueraArea',
    key: AgeGroupKey,
    dayIdx: number,
    value: number
  ) => {
    setState((prev) => {
      const nextArr = [...prev.movimiento[area][key]];
      nextArr[dayIdx] = value;
      return {
        ...prev,
        movimiento: {
          ...prev.movimiento,
          [area]: {
            ...prev.movimiento[area],
            [key]: nextArr,
          },
        },
      };
    });
  };

  const handleUpdateServiceArray = (
    serviceId: OfficialServiceId,
    field:
      | 'camasDisponibles'
      | 'trasladoDe'
      | 'ingresado'
      | 'egresados'
      | 'trasladoA'
      | 'ingYEgrDia'
      | 'diasInternacion'
      | 'fallecidosLt48'
      | 'fallecidosGe48',
    dayIdx: number,
    value: number
  ) => {
    setState((prev) => {
      const block = prev.services[serviceId];
      const nextArr = [...block[field]];
      nextArr[dayIdx] = value;
      return {
        ...prev,
        services: {
          ...prev.services,
          [serviceId]: {
            ...block,
            [field]: nextArr,
          },
        },
      };
    });
  };

  const handleUpdateDay1Start = (serviceId: OfficialServiceId, value: number) => {
    setState((prev) => ({
      ...prev,
      services: {
        ...prev.services,
        [serviceId]: {
          ...prev.services[serviceId],
          delDiaAnteriorDay1: value,
        },
      },
    }));
  };

  const handleUpdateDemographic = (
    serviceId: OfficialServiceId,
    demoKey: string,
    dayIdx: number,
    value: number
  ) => {
    setState((prev) => {
      const block = prev.services[serviceId];
      const current = block.demographics[demoKey] || Array(31).fill(0);
      const nextArr = [...current];
      nextArr[dayIdx] = value;
      return {
        ...prev,
        services: {
          ...prev.services,
          [serviceId]: {
            ...block,
            demographics: {
              ...block.demographics,
              [demoKey]: nextArr,
            },
          },
        },
      };
    });
  };

  const handleUpdateObstetric = (
    field: keyof NonNullable<ServiceCensusBlock['obstetrics']>,
    dayIdx: number,
    value: number
  ) => {
    setState((prev) => {
      const mat = prev.services.maternidad;
      if (!mat.obstetrics) return prev;
      const nextArr = [...mat.obstetrics[field]];
      nextArr[dayIdx] = value;
      return {
        ...prev,
        services: {
          ...prev.services,
          maternidad: {
            ...mat,
            obstetrics: {
              ...mat.obstetrics,
              [field]: nextArr,
            },
          },
        },
      };
    });
  };

  const handleApplyExcel = (nextState: OfficialReportState, summary: ExcelImportSummary) => {
    setState({ ...nextState, lastImport: summary });
    setPrimaryTab('official');
  };

  const handleAddPatient = (record: PatientDatabaseRecord) => {
    setState((prev) => {
      const nextPatients = [record, ...prev.patients];
      return aggregatePatientsIntoOfficialState(nextPatients, prev);
    });
  };

  const handleDeletePatient = (id: string) => {
    setState((prev) => {
      const nextPatients = prev.patients.filter((p) => p.id !== id);
      return aggregatePatientsIntoOfficialState(nextPatients, prev);
    });
  };

  const handleReset = () => {
    const fresh = createInitialOfficialState();
    setState((prev) => ({
      ...fresh,
      header: prev.header,
    }));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: 3 zones */}
      <header className="no-print border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-8 px-6 py-3.5">
          <a
            href="#informe"
            onClick={(e) => {
              e.preventDefault();
              setPrimaryTab('official');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
          >
            Movimiento Hospitalario
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setPrimaryTab('official')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                primaryTab === 'official'
                  ? 'border-teal-700 text-slate-900 dark:border-teal-400 dark:text-slate-100'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Planilla oficial (1–31)
            </button>
            <button
              type="button"
              onClick={() => setPrimaryTab('patients')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                primaryTab === 'patients'
                  ? 'border-teal-700 text-slate-900 dark:border-teal-400 dark:text-slate-100'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              Base de pacientes ({state.patients.length})
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsImportOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              <Upload className="h-3.5 w-3.5" />
              Cargar Excel
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-4 px-4 py-5 sm:px-6">
        {/* Institutional Configuration & Action Bar */}
        <section className="no-print flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <label className="space-y-1">
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">Mes</span>
              <select
                value={state.header.mes}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    header: { ...prev.header, mes: Number(e.target.value) },
                  }))
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
              >
                {MONTH_NAMES_ES.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">Año</span>
              <input
                type="number"
                min={2020}
                max={2040}
                value={state.header.anio}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    header: { ...prev.header, anio: Number(e.target.value) || 2025 },
                  }))
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                Región Sanitaria
              </span>
              <input
                type="text"
                value={state.header.regionNombre}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    header: { ...prev.header, regionNombre: e.target.value },
                  }))
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                Establecimiento
              </span>
              <input
                type="text"
                value={state.header.establecimiento}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    header: { ...prev.header, establecimiento: e.target.value },
                  }))
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                Numeral Región
              </span>
              <input
                type="text"
                value={state.header.regionNumeral}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    header: { ...prev.header, regionNumeral: e.target.value },
                  }))
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </label>

            <label className="space-y-1">
              <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                Responsable
              </span>
              <input
                type="text"
                placeholder="Nombre"
                value={state.header.responsable}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    header: { ...prev.header, responsable: e.target.value },
                  }))
                }
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => downloadOfficialExcelTemplate(state.header.anio, state.header.mes)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              Plantilla Excel
            </button>
            <button
              type="button"
              onClick={() => exportOfficialReportToExcel(state)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Exportar Excel
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir
            </button>
            <button
              type="button"
              onClick={handleReset}
              title="Reiniciar planilla a cero"
              aria-label="Reiniciar planilla"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsDark((v) => !v)}
              aria-label="Cambiar tema"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </section>

        {/* Monthly KPI Strip */}
        <section className="no-print grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Población Asignada', value: movTotals.areaTotal },
            { label: 'Fuera de Área', value: movTotals.faTotal },
            { label: 'Ingresos del mes', value: summaryStats.ingresos },
            { label: 'Egresos del mes', value: summaryStats.egresos },
            { label: 'Fallecidos', value: summaryStats.fallecidos },
            { label: 'Partos / Cesáreas', value: `${summaryStats.partos} / ${summaryStats.cesareas}` },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">{k.label}</span>
              <strong className="font-mono-num text-xl font-bold text-slate-900 dark:text-slate-100">
                {k.value}
              </strong>
            </div>
          ))}
        </section>

        {state.lastImport && (
          <div className="no-print flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Excel cargado: {state.lastImport.fileName}
              </span>
              <span aria-hidden="true">·</span>
              <span>Hoja: {state.lastImport.sheetName}</span>
              <span aria-hidden="true">·</span>
              <span>{state.lastImport.recordCount} registros procesados</span>
            </div>
            {state.patients.length > 0 && primaryTab !== 'patients' && (
              <button
                type="button"
                onClick={() => setPrimaryTab('patients')}
                className="font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                Ver detalle de pacientes
              </button>
            )}
          </div>
        )}

        {primaryTab === 'official' ? (
          <div className="space-y-4">
            {/* Sheet Switcher matching PDF pages */}
            <div className="no-print flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
              {(
                [
                  ['movimiento', '1. Movimiento Hospitalario (1–14)'],
                  ['maternidad', '2. Maternidad y Ginecología (15–37)'],
                  ['clinica', '3. Clínica General (38–47)'],
                  ['cirugia', '4. Cirugía (48–57)'],
                  ['pediatria', '5. Pediatría (62–71)'],
                  ['all', 'Vista completa (Todas las hojas)'],
                ] as [OfficialSheetTab, string][]
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setSheetTab(tabKey)}
                  className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                    sheetTab === tabKey
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(sheetTab === 'movimiento' || sheetTab === 'all') && (
              <div className={sheetTab === 'all' ? 'print:break-after-page' : ''}>
                <MovementMatrixTable
                  header={state.header}
                  movimiento={state.movimiento}
                  onUpdateCell={handleUpdateMovementCell}
                />
              </div>
            )}

            {(sheetTab === 'maternidad' || sheetTab === 'all') && (
              <div className={sheetTab === 'all' ? 'print:break-after-page' : ''}>
                <ServiceMatrixTable
                  header={state.header}
                  block={state.services.maternidad}
                  onUpdateArrayField={handleUpdateServiceArray}
                  onUpdateDay1Start={handleUpdateDay1Start}
                  onUpdateDemographic={handleUpdateDemographic}
                  onUpdateObstetric={handleUpdateObstetric}
                />
              </div>
            )}

            {(sheetTab === 'clinica' || sheetTab === 'all') && (
              <div className={sheetTab === 'all' ? 'print:break-after-page' : ''}>
                <ServiceMatrixTable
                  header={state.header}
                  block={state.services.clinica}
                  onUpdateArrayField={handleUpdateServiceArray}
                  onUpdateDay1Start={handleUpdateDay1Start}
                  onUpdateDemographic={handleUpdateDemographic}
                />
              </div>
            )}

            {(sheetTab === 'cirugia' || sheetTab === 'all') && (
              <div className={sheetTab === 'all' ? 'print:break-after-page' : ''}>
                <ServiceMatrixTable
                  header={state.header}
                  block={state.services.cirugia}
                  onUpdateArrayField={handleUpdateServiceArray}
                  onUpdateDay1Start={handleUpdateDay1Start}
                  onUpdateDemographic={handleUpdateDemographic}
                />
              </div>
            )}

            {(sheetTab === 'pediatria' || sheetTab === 'all') && (
              <div>
                <ServiceMatrixTable
                  header={state.header}
                  block={state.services.pediatria}
                  onUpdateArrayField={handleUpdateServiceArray}
                  onUpdateDay1Start={handleUpdateDay1Start}
                  onUpdateDemographic={handleUpdateDemographic}
                />
              </div>
            )}
          </div>
        ) : (
          <PatientLedgerView
            patients={state.patients}
            anio={state.header.anio}
            mes={state.header.mes}
            onAddPatient={handleAddPatient}
            onDeletePatient={handleDeletePatient}
            onOpenImport={() => setIsImportOpen(true)}
          />
        )}
      </main>

      <ExcelImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        currentState={state}
        onApply={handleApplyExcel}
      />
    </div>
  );
}
