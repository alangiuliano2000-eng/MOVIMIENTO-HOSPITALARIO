import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import {
  ExcelImportSummary,
  OfficialPatientColumnMapping,
  OfficialReportState,
  OfficialServiceId,
  ParsedWorkbook,
} from '../types/officialReport';
import {
  computeMovementSectionTotals,
  getDaysInMonth,
  MONTH_NAMES_ES,
  sumDays,
} from '../utils/officialCalculations';
import {
  buildOfficialStateFromMatrixWorkbook,
  buildOfficialStateFromPatientSheet,
  detectSheetFormat,
  downloadOfficialExcelTemplate,
  parseOfficialExcelFile,
} from '../utils/officialExcelEngine';

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentState: OfficialReportState;
  onApply: (nextState: OfficialReportState, summary: ExcelImportSummary) => void;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  isOpen,
  onClose,
  currentState,
  onApply,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [selectedSheetName, setSelectedSheetName] = useState('');
  const [mode, setMode] = useState<'patients' | 'matrix'>('patients');
  const [filterByMonth, setFilterByMonth] = useState(false);
  const [mapping, setMapping] = useState<OfficialPatientColumnMapping>({
    fecha: '',
    servicio: '',
    movimiento: '',
    paciente: '',
    documento: '',
    edad: '',
    unidadEdad: '',
    sexo: '',
    procedencia: '',
    cama: '',
    diagnostico: '',
    eventoObstetrico: '',
    diasInternacion: '',
  });

  const selectedSheet = useMemo(
    () => workbook?.sheets.find((s) => s.name === selectedSheetName) ?? null,
    [workbook, selectedSheetName]
  );

  useEffect(() => {
    if (!selectedSheet) return;
    const detected = detectSheetFormat(selectedSheet);
    setMode(detected.mode);
    setMapping(detected.mapping);
  }, [selectedSheet]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const preview = useMemo(() => {
    if (!workbook || !selectedSheet) return null;

    if (mode === 'matrix') {
      const nextState = buildOfficialStateFromMatrixWorkbook(workbook, currentState);
      return {
        nextState,
        skippedRows: [] as { rowNumber: number; paciente: string; motivo: string }[],
      };
    }

    return buildOfficialStateFromPatientSheet({
      sheet: selectedSheet,
      mapping,
      workbook,
      baseState: currentState,
      filterBySelectedMonth: filterByMonth,
    });
  }, [workbook, selectedSheet, mode, mapping, currentState, filterByMonth]);

  if (!isOpen) return null;

  const daysInMonth = getDaysInMonth(currentState.header.anio, currentState.header.mes);
  const monthLabel = `${MONTH_NAMES_ES[(currentState.header.mes - 1 + 12) % 12]} ${currentState.header.anio}`;

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setIsLoading(true);
    try {
      const parsed = await parseOfficialExcelFile(file);
      if (parsed.sheets.length === 0) {
        setErrorMsg('No se encontraron hojas con datos legibles en el archivo.');
        setWorkbook(null);
        return;
      }
      setWorkbook(parsed);
      setSelectedSheetName(parsed.sheets[0].name);
    } catch {
      setErrorMsg('No se pudo leer el archivo. Verificá que sea un libro Excel (.xlsx, .xls o .csv) válido.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirm = () => {
    if (!workbook || !selectedSheet || !preview) return;
    const summary: ExcelImportSummary = {
      fileName: workbook.fileName,
      sheetName: selectedSheet.name,
      mode,
      importedAt: new Date().toISOString(),
      recordCount: mode === 'patients' ? preview.nextState.patients.length : selectedSheet.rows.length,
      skippedCount: preview.skippedRows.length,
    };
    onApply({ ...preview.nextState, lastImport: summary }, summary);
    onClose();
  };

  const canApply =
    Boolean(workbook && selectedSheet && preview) &&
    (mode === 'matrix' || Boolean(mapping.movimiento));

  const previewMovTotals = preview
    ? computeMovementSectionTotals(preview.nextState.movimiento)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="official-excel-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 id="official-excel-modal-title" className="text-lg font-semibold tracking-tight">
              Cargar base de datos Excel al Informe Oficial
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Importá una base de pacientes del mes (para generar automáticamente la matriz 1–31) o una planilla mensual ya tabulada.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFile(f);
            }}
            className={`flex flex-col items-center justify-between gap-4 rounded-xl border border-dashed p-5 sm:flex-row transition-colors ${
              isDragging
                ? 'border-teal-600 bg-teal-50/70 dark:border-teal-400 dark:bg-teal-950/30'
                : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-800/40'
            }`}
          >
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-teal-400">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-medium">
                  {workbook ? workbook.fileName : 'Arrastrá tu archivo Excel (.xlsx, .xls, .csv) o seleccionalo'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {workbook
                    ? `${workbook.sheets.length} hojas detectadas · Período activo: ${monthLabel}`
                    : 'Clasifica automáticamente edad, sexo, área asignada vs fuera de área, servicio y eventos obstétricos.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  downloadOfficialExcelTemplate(currentState.header.anio, currentState.header.mes)
                }
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Plantilla Excel
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap dark:bg-teal-600 dark:hover:bg-teal-500"
              >
                <Upload className="h-3.5 w-3.5" />
                {isLoading ? 'Leyendo...' : workbook ? 'Cambiar archivo' : 'Seleccionar Excel'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {workbook && selectedSheet && (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <label className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Hoja del libro Excel
                  </span>
                  <select
                    value={selectedSheetName}
                    onChange={(e) => setSelectedSheetName(e.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
                  >
                    {workbook.sheets.map((s) => (
                      <option key={s.name} value={s.name}>
                        {s.name} ({s.rows.length} filas)
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                    Tipo de archivo detectado
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setMode('patients')}
                      className={`min-h-[32px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        mode === 'patients'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                      }`}
                    >
                      Base de pacientes
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('matrix')}
                      className={`min-h-[32px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        mode === 'matrix'
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                      }`}
                    >
                      Planilla mensual 1–31
                    </button>
                  </div>
                </div>
              </div>

              {mode === 'patients' && (
                <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold">Mapeo de columnas de la base</h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Los registros se agrupan por día (1–31), servicio, grupo etario, sexo y procedencia.
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={filterByMonth}
                        onChange={(e) => setFilterByMonth(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-700"
                      />
                      <span>Solo registros de {monthLabel}</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {(
                      [
                        ['fecha', 'Fecha *'],
                        ['servicio', 'Servicio *'],
                        ['movimiento', 'Tipo movimiento *'],
                        ['edad', 'Edad'],
                        ['unidadEdad', 'Unidad edad (años/meses/días)'],
                        ['sexo', 'Sexo (M/F)'],
                        ['procedencia', 'Área / Fuera de Área'],
                        ['paciente', 'Nombre paciente'],
                        ['documento', 'Cédula / HC'],
                        ['eventoObstetrico', 'Evento obstétrico'],
                      ] as [keyof OfficialPatientColumnMapping, string][]
                    ).map(([key, label]) => (
                      <label key={key} className="space-y-1">
                        <span className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                          {label}
                        </span>
                        <select
                          value={mapping[key]}
                          onChange={(e) =>
                            setMapping((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
                        >
                          <option value="">— No asignar —</option>
                          {selectedSheet.headers.map((h) => (
                            <option key={h} value={h}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {preview && preview.skippedRows.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
                  <div className="flex items-center gap-2 font-medium">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      {preview.skippedRows.length} filas omitidas por tipo de movimiento no reconocido:
                    </span>
                  </div>
                  <p className="mt-1">
                    {preview.skippedRows
                      .slice(0, 4)
                      .map((s) => `Fila ${s.rowNumber} (${s.paciente}): ${s.motivo}`)
                      .join(' · ')}
                  </p>
                </div>
              )}

              {/* Preview Summary */}
              {preview && previewMovTotals && (
                <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                  <h3 className="text-sm font-semibold">Vista previa del cálculo mensual ({monthLabel})</h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
                      <span className="block text-[11px] text-slate-500">Población Asignada</span>
                      <strong className="font-mono-num text-base font-bold">
                        {previewMovTotals.areaTotal}
                      </strong>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50">
                      <span className="block text-[11px] text-slate-500">Fuera de Área</span>
                      <strong className="font-mono-num text-base font-bold">
                        {previewMovTotals.faTotal}
                      </strong>
                    </div>
                    {(
                      [
                        ['maternidad', 'Maternidad'],
                        ['clinica', 'Clínica Gral.'],
                        ['cirugia', 'Cirugía'],
                        ['pediatria', 'Pediatría'],
                      ] as [OfficialServiceId, string][]
                    ).map(([sid, title]) => {
                      const srv = preview.nextState.services[sid];
                      return (
                        <div
                          key={sid}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/50"
                        >
                          <span className="block text-[11px] text-slate-500">{title}</span>
                          <span className="font-mono-num text-xs font-semibold">
                            Ing: {sumDays(srv.ingresado, daysInMonth)} · Egr: {sumDays(srv.egresados, daysInMonth)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-900">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Todas las celdas de los días 1 al 31 siguen siendo editables manualmente después de importar.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!canApply}
              onClick={handleConfirm}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-45 whitespace-nowrap dark:bg-teal-600"
            >
              <Check className="h-3.5 w-3.5" />
              Aplicar al informe oficial
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
