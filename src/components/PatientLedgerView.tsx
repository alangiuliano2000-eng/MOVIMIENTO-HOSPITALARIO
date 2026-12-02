import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Upload } from 'lucide-react';
import {
  AreaType,
  ObstetricEventType,
  OfficialServiceId,
  PatientDatabaseRecord,
  PatientEventType,
  SexType,
} from '../types/officialReport';
import { classifyAgeGroup } from '../utils/officialCalculations';

interface PatientLedgerViewProps {
  patients: PatientDatabaseRecord[];
  anio: number;
  mes: number;
  onAddPatient: (record: PatientDatabaseRecord) => void;
  onDeletePatient: (id: string) => void;
  onOpenImport: () => void;
}

const SERVICE_NAMES: Record<OfficialServiceId, string> = {
  maternidad: 'Maternidad y Ginecología',
  clinica: 'Clínica General',
  cirugia: 'Cirugía',
  pediatria: 'Pediatría',
};

const EVENT_LABELS: Record<PatientEventType, string> = {
  anterior: 'Del día anterior',
  traslado_de: 'Traslado de',
  ingresado: 'Ingresado',
  egresado: 'Egresado',
  traslado_a: 'Traslado a',
  ing_egr_dia: 'Ing. y Egr. del día',
  fallecido_lt48: 'Fallecido < 48 hs',
  fallecido_ge48: 'Fallecido 48 hs y más',
  internado_dia: 'Internado en censo',
};

export const PatientLedgerView: React.FC<PatientLedgerViewProps> = ({
  patients,
  anio,
  mes,
  onAddPatient,
  onDeletePatient,
  onOpenImport,
}) => {
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState<'all' | OfficialServiceId>('all');
  const [areaFilter, setAreaFilter] = useState<'all' | AreaType>('all');
  const [showForm, setShowForm] = useState(false);

  const defaultDate = `${anio}-${String(mes).padStart(2, '0')}-01`;
  const [form, setForm] = useState({
    fecha: defaultDate,
    paciente: '',
    documento: '',
    servicio: 'clinica' as OfficialServiceId,
    edadAnios: 30,
    sexo: 'M' as SexType,
    procedencia: 'AREA' as AreaType,
    movimiento: 'ingresado' as PatientEventType,
    eventoObstetrico: '' as ObstetricEventType,
    cama: '',
    diagnostico: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      if (serviceFilter !== 'all' && p.servicio !== serviceFilter) return false;
      if (areaFilter !== 'all' && p.procedencia !== areaFilter) return false;
      if (!q) return true;
      return (
        p.paciente.toLowerCase().includes(q) ||
        p.documento.toLowerCase().includes(q) ||
        p.diagnostico.toLowerCase().includes(q) ||
        p.cama.toLowerCase().includes(q)
      );
    });
  }, [patients, search, serviceFilter, areaFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.paciente.trim()) return;
    const dayMatch = form.fecha.match(/-(\d{2})$/);
    const dia = dayMatch ? Math.min(31, Math.max(1, Number.parseInt(dayMatch[1], 10))) : 1;

    onAddPatient({
      id: `pat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      fecha: form.fecha,
      dia,
      paciente: form.paciente.trim(),
      documento: form.documento.trim(),
      servicio: form.servicio,
      servicioOriginal: SERVICE_NAMES[form.servicio],
      edadAnios: Number(form.edadAnios) || 0,
      grupoEtario: classifyAgeGroup(Number(form.edadAnios) || 0, undefined, form.sexo),
      sexo: form.sexo,
      procedencia: form.procedencia,
      procedenciaOriginal: form.procedencia === 'FA' ? 'Fuera de Área' : 'Población Asignada',
      movimiento: form.movimiento,
      movimientoOriginal: EVENT_LABELS[form.movimiento],
      eventoObstetrico: form.eventoObstetrico,
      diagnostico: form.diagnostico.trim(),
      cama: form.cama.trim(),
    });
    setForm((prev) => ({ ...prev, paciente: '', documento: '', cama: '', diagnostico: '' }));
    setShowForm(false);
  };

  if (patients.length === 0 && !showForm) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
        <h3 className="text-base font-semibold">Base de pacientes vacía</h3>
        <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500 dark:text-slate-400">
          Cargá un archivo Excel con el registro mensual de pacientes para poblar automáticamente las tablas oficiales de Movimiento Hospitalario y los censos diarios por servicio.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Cargar base Excel
          </button>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Plus className="h-4 w-4" />
            Registrar paciente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-1 flex-wrap items-center gap-3 min-w-[240px]">
          <div className="relative flex-1 min-w-[210px] max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar paciente, cédula o diagnóstico..."
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:focus:bg-slate-900"
            />
          </div>

          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value as 'all' | OfficialServiceId)}
            className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">Todos los servicios</option>
            <option value="maternidad">Maternidad y Ginecología</option>
            <option value="clinica">Clínica General</option>
            <option value="cirugia">Cirugía</option>
            <option value="pediatria">Pediatría</option>
          </select>

          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value as 'all' | AreaType)}
            className="h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">Toda procedencia</option>
            <option value="AREA">Población Asignada</option>
            <option value="FA">Fuera de Área</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          {showForm ? 'Cerrar formulario' : 'Agregar registro'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5 dark:border-slate-800 dark:bg-slate-900"
        >
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Fecha *</span>
            <input
              required
              type="date"
              value={form.fecha}
              onChange={(e) => setForm((p) => ({ ...p, fecha: e.target.value }))}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Paciente *</span>
            <input
              required
              type="text"
              value={form.paciente}
              onChange={(e) => setForm((p) => ({ ...p, paciente: e.target.value }))}
              placeholder="Apellido y nombre"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Servicio *</span>
            <select
              value={form.servicio}
              onChange={(e) => setForm((p) => ({ ...p, servicio: e.target.value as OfficialServiceId }))}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="maternidad">Maternidad y Ginecología</option>
              <option value="clinica">Clínica General</option>
              <option value="cirugia">Cirugía</option>
              <option value="pediatria">Pediatría</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Movimiento *</span>
            <select
              value={form.movimiento}
              onChange={(e) => setForm((p) => ({ ...p, movimiento: e.target.value as PatientEventType }))}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              {Object.entries(EVENT_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Procedencia *</span>
            <select
              value={form.procedencia}
              onChange={(e) => setForm((p) => ({ ...p, procedencia: e.target.value as AreaType }))}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="AREA">Población Asignada</option>
              <option value="FA">Fuera de Área</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Edad (años)</span>
            <input
              type="number"
              min={0}
              value={form.edadAnios}
              onChange={(e) => setForm((p) => ({ ...p, edadAnios: Number(e.target.value) || 0 }))}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-mono-num text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Sexo</span>
            <select
              value={form.sexo}
              onChange={(e) => setForm((p) => ({ ...p, sexo: e.target.value as SexType }))}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="M">Masculino (M)</option>
              <option value="F">Femenino (F)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Cédula / Doc.</span>
            <input
              type="text"
              value={form.documento}
              onChange={(e) => setForm((p) => ({ ...p, documento: e.target.value }))}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Diagnóstico</span>
            <input
              type="text"
              value={form.diagnostico}
              onChange={(e) => setForm((p) => ({ ...p, diagnostico: e.target.value }))}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs dark:border-slate-700 dark:bg-slate-800"
            />
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="h-9 w-full rounded-lg bg-teal-700 px-3 text-xs font-medium text-white hover:bg-teal-800"
            >
              Guardar y recalcular
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[920px] border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300">
              <th className="px-3 py-2.5">Día / Fecha</th>
              <th className="px-3 py-2.5">Paciente</th>
              <th className="px-3 py-2.5">Doc.</th>
              <th className="px-3 py-2.5">Servicio</th>
              <th className="px-3 py-2.5">Edad / Sexo</th>
              <th className="px-3 py-2.5">Procedencia</th>
              <th className="px-3 py-2.5">Movimiento</th>
              <th className="px-3 py-2.5">Diagnóstico</th>
              <th className="px-3 py-2.5 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.map((p) => (
              <tr key={p.id} className="h-9 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="px-3 py-1.5 font-mono-num whitespace-nowrap">
                  Día {p.dia} · {p.fecha}
                </td>
                <td className="px-3 py-1.5 font-medium text-slate-900 dark:text-slate-100">
                  {p.paciente}
                </td>
                <td className="px-3 py-1.5 font-mono-num text-slate-500">{p.documento || '—'}</td>
                <td className="px-3 py-1.5">{SERVICE_NAMES[p.servicio]}</td>
                <td className="px-3 py-1.5 font-mono-num">
                  {p.edadDias !== undefined ? `${p.edadDias} d` : `${p.edadAnios} a`} · {p.sexo}
                </td>
                <td className="px-3 py-1.5">
                  {p.procedencia === 'FA' ? 'Fuera de Área' : 'Población Asignada'}
                </td>
                <td className="px-3 py-1.5 font-semibold text-teal-700 dark:text-teal-400">
                  {EVENT_LABELS[p.movimiento]}
                </td>
                <td className="px-3 py-1.5 max-w-[200px] truncate text-slate-500">
                  {p.diagnostico || '—'}
                </td>
                <td className="px-3 py-1.5 text-right">
                  <button
                    type="button"
                    onClick={() => onDeletePatient(p.id)}
                    aria-label={`Eliminar ${p.paciente}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
