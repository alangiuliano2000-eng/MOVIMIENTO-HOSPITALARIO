import React from 'react';
import {
  AgeGroupKey,
  DayArray,
  MovementMatrixSection,
  OfficialHospitalHeader,
  OfficialServiceId,
  ServiceCensusBlock,
} from '../types/officialReport';
import {
  AGE_GROUP_ROWS,
  computeMovementSectionTotals,
  computeServiceDailySeries,
  getDaysInMonth,
  MONTH_NAMES_ES,
  sumDays,
} from '../utils/officialCalculations';
import { OfficialInstitutionalBanner } from './OfficialInstitutionalBanner';

const DAYS = Array.from({ length: 31 }, (_, i) => i);

interface CellInputProps {
  value: number;
  disabled?: boolean;
  onChange: (val: number) => void;
  ariaLabel: string;
}

const CellInput: React.FC<CellInputProps> = ({ value, disabled, onChange, ariaLabel }) => (
  <input
    type="number"
    min={0}
    disabled={disabled}
    value={value === 0 ? 0 : value}
    aria-label={ariaLabel}
    onFocus={(e) => e.currentTarget.select()}
    onChange={(e) => onChange(Math.max(0, Number.parseInt(e.target.value, 10) || 0))}
    className="h-[22px] w-full min-w-[26px] border-0 bg-transparent p-0 text-center font-mono-num text-[11px] text-slate-900 focus:bg-teal-50 focus:outline-none disabled:text-slate-300 dark:text-slate-100 dark:focus:bg-teal-950/60 dark:disabled:text-slate-700 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
  />
);

interface MovementMatrixTableProps {
  header: OfficialHospitalHeader;
  movimiento: MovementMatrixSection;
  onUpdateCell: (area: 'area' | 'fueraArea', key: AgeGroupKey, dayIdx: number, value: number) => void;
}

export const MovementMatrixTable: React.FC<MovementMatrixTableProps> = ({
  header,
  movimiento,
  onUpdateCell,
}) => {
  const daysInMonth = getDaysInMonth(header.anio, header.mes);
  const monthLabel = `${MONTH_NAMES_ES[(header.mes - 1 + 12) % 12]} ${header.anio}`;
  const totals = computeMovementSectionTotals(movimiento);

  const renderSection = (
    sectionKey: 'area' | 'fueraArea',
    sectionTitle: string,
    sectionTotalsByDay: DayArray,
    sectionGrandTotal: number
  ) => (
    <>
      <tr>
        <td className="border-r border-slate-900 bg-white dark:border-slate-600 dark:bg-slate-900" />
        <td
          colSpan={34}
          className="border border-slate-900 bg-slate-100 px-2 py-1 text-left text-[11px] font-bold tracking-wide uppercase text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          {sectionTitle}
        </td>
      </tr>

      {AGE_GROUP_ROWS.map((rowDef) => {
        const rowNum = sectionKey === 'area' ? rowDef.rowArea : rowDef.rowFa;
        const arr = movimiento[sectionKey][rowDef.key];
        const rowSum = sumDays(arr, daysInMonth);
        const isFirst50 = rowDef.subLabel === 'M';
        const isSecond50 = rowDef.subLabel === 'F';

        return (
          <tr
            key={`${sectionKey}_${rowDef.key}`}
            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
          >
            {/* Row index column */}
            <td className="w-7 border border-slate-900 bg-slate-50 px-1 py-0.5 text-center font-mono-num text-[10px] font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
              {isSecond50 ? '' : rowNum}
            </td>

            {/* Label columns */}
            {!rowDef.subLabel ? (
              <td
                colSpan={2}
                className="sticky left-0 z-10 min-w-[195px] border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                {rowDef.label}
              </td>
            ) : (
              <>
                {isFirst50 && (
                  <td
                    rowSpan={2}
                    className="sticky left-0 z-10 w-[135px] border border-slate-900 bg-white px-2 py-0.5 text-center text-[10px] font-semibold leading-tight text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {rowDef.label}
                  </td>
                )}
                <td className="w-[45px] border border-slate-900 bg-white px-1.5 py-0.5 text-center text-[10px] font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
                  {rowDef.subLabel}
                </td>
              </>
            )}

            {/* TOTAL column */}
            <td className="w-12 border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
              {rowSum}
            </td>

            {/* Days 1..31 */}
            {DAYS.map((d) => (
              <td
                key={d}
                className={`w-[28px] border border-slate-900 p-0 text-center dark:border-slate-600 ${
                  d >= daysInMonth ? 'bg-slate-100/70 dark:bg-slate-800/40' : ''
                }`}
              >
                <CellInput
                  value={arr[d] || 0}
                  disabled={d >= daysInMonth}
                  ariaLabel={`${rowDef.label} ${rowDef.subLabel || ''} día ${d + 1}`}
                  onChange={(val) => onUpdateCell(sectionKey, rowDef.key, d, val)}
                />
              </td>
            ))}
          </tr>
        );
      })}

      {/* Section TOTAL */}
      <tr className="bg-slate-100 font-bold dark:bg-slate-800">
        <td className="border-r border-slate-900 bg-white dark:border-slate-600 dark:bg-slate-900" />
        <td
          colSpan={2}
          className="sticky left-0 z-10 border border-slate-900 bg-slate-100 px-2 py-1 text-center text-[11px] font-bold uppercase text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          TOTAL
        </td>
        <td className="border border-slate-900 px-1.5 py-1 text-center font-mono-num text-[11px] font-bold text-slate-900 dark:border-slate-600 dark:text-slate-100">
          {sectionGrandTotal}
        </td>
        {DAYS.map((d) => (
          <td
            key={d}
            className="border border-slate-900 px-0.5 py-1 text-center font-mono-num text-[11px] font-bold text-slate-900 dark:border-slate-600 dark:text-slate-100"
          >
            {d < daysInMonth ? sectionTotalsByDay[d] : ''}
          </td>
        ))}
      </tr>
    </>
  );

  return (
    <div className="print-surface rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      <OfficialInstitutionalBanner header={header} />

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1060px] border-collapse">
          <thead>
            <tr>
              <th className="w-7 border-b border-slate-900 dark:border-slate-600" />
              <th
                colSpan={2}
                className="border border-slate-900 bg-slate-200 px-2 py-1 text-center text-[11px] font-bold uppercase text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                {monthLabel}
              </th>
              <th colSpan={32} className="border-b border-slate-900 dark:border-slate-600" />
            </tr>
            <tr className="bg-slate-50 dark:bg-slate-800/80">
              <th className="w-7 border-r border-slate-900 bg-white dark:border-slate-600 dark:bg-slate-900" />
              <th
                colSpan={2}
                className="sticky left-0 z-10 border border-slate-900 bg-slate-50 px-2 py-1 text-center text-[11px] font-bold uppercase text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                MOVIMIENTO HOSPITALARIO
              </th>
              <th className="w-12 border border-slate-900 px-1.5 py-1 text-center text-[10px] font-bold uppercase text-slate-900 dark:border-slate-600 dark:text-slate-100">
                TOTAL
              </th>
              {DAYS.map((d) => (
                <th
                  key={d}
                  className="w-[28px] border border-slate-900 px-0.5 py-1 text-center font-mono-num text-[10px] font-bold text-slate-900 dark:border-slate-600 dark:text-slate-100"
                >
                  {d + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {renderSection(
              'area',
              'PACIENTES HOSPITALIZADOS DE POBLACION ASIGNADA',
              totals.areaByDay,
              totals.areaTotal
            )}
            {renderSection(
              'fueraArea',
              'PACIENTES HOSPITALIZADOS PROCEDENTES DE FUERA DE AREA',
              totals.faByDay,
              totals.faTotal
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface ServiceMatrixTableProps {
  header: OfficialHospitalHeader;
  block: ServiceCensusBlock;
  showInstitutionalBanner?: boolean;
  onUpdateArrayField: (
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
  ) => void;
  onUpdateDay1Start: (serviceId: OfficialServiceId, value: number) => void;
  onUpdateDemographic: (
    serviceId: OfficialServiceId,
    demoKey: string,
    dayIdx: number,
    value: number
  ) => void;
  onUpdateObstetric?: (
    field: keyof NonNullable<ServiceCensusBlock['obstetrics']>,
    dayIdx: number,
    value: number
  ) => void;
}

export const ServiceMatrixTable: React.FC<ServiceMatrixTableProps> = ({
  header,
  block,
  showInstitutionalBanner = true,
  onUpdateArrayField,
  onUpdateDay1Start,
  onUpdateDemographic,
  onUpdateObstetric,
}) => {
  const daysInMonth = getDaysInMonth(header.anio, header.mes);
  const monthLabel = `${MONTH_NAMES_ES[(header.mes - 1 + 12) % 12]} ${header.anio}`;
  const computed = computeServiceDailySeries(block);

  const renderEditableRow = (
    rowNum: number | string,
    labelMain: string,
    labelSub: string | null,
    arr: DayArray,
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
    shaded = false
  ) => (
    <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
      <td className="w-7 border border-slate-900 bg-slate-50 px-1 py-0.5 text-center font-mono-num text-[10px] font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
        {rowNum}
      </td>
      {labelSub !== null ? (
        <td className="border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-medium text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
          {labelSub}
        </td>
      ) : (
        <td
          colSpan={2}
          className="sticky left-0 z-10 border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        >
          {labelMain}
        </td>
      )}
      <td className="w-12 border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
        {sumDays(arr, daysInMonth)}
      </td>
      {DAYS.map((d) => (
        <td
          key={d}
          className={`w-[28px] border border-slate-900 p-0 text-center dark:border-slate-600 ${
            shaded
              ? 'bg-slate-200/80 dark:bg-slate-800'
              : d >= daysInMonth
              ? 'bg-slate-100/70 dark:bg-slate-800/40'
              : ''
          }`}
        >
          <CellInput
            value={arr[d] || 0}
            disabled={d >= daysInMonth}
            ariaLabel={`${block.title} ${labelSub || labelMain} día ${d + 1}`}
            onChange={(val) => onUpdateArrayField(block.id, field, d, val)}
          />
        </td>
      ))}
    </tr>
  );

  const renderComputedRow = (
    rowNum: number | string,
    labelMain: string,
    labelSub: string | null,
    arr: DayArray,
    firstDayEditable = false
  ) => (
    <tr className="bg-slate-50/50 dark:bg-slate-800/30">
      <td className="w-7 border border-slate-900 bg-slate-50 px-1 py-0.5 text-center font-mono-num text-[10px] font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
        {rowNum}
      </td>
      {labelSub !== null ? (
        <td className="border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-medium text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
          {labelSub}
        </td>
      ) : (
        <td
          colSpan={2}
          className="sticky left-0 z-10 border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
        >
          {labelMain}
        </td>
      )}
      <td className="w-12 border border-slate-900 bg-slate-100 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
        {sumDays(arr, daysInMonth)}
      </td>
      {DAYS.map((d) => (
        <td
          key={d}
          className={`w-[28px] border border-slate-900 p-0 text-center font-mono-num text-[11px] dark:border-slate-600 ${
            arr[d] < 0 ? 'text-red-700 font-bold dark:text-red-400' : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {firstDayEditable && d === 0 ? (
            <CellInput
              value={block.delDiaAnteriorDay1}
              ariaLabel={`${block.title} Del día anterior día 1`}
              onChange={(val) => onUpdateDay1Start(block.id, val)}
            />
          ) : d < daysInMonth ? (
            arr[d]
          ) : (
            ''
          )}
        </td>
      ))}
    </tr>
  );

  const pacientesRowSpan = block.hasTransfers ? 7 : 5;

  const demographicRows: { key: string; label: string; sub?: string }[] =
    block.ageBreakdownMode === 'maternidad'
      ? [
          { key: 'm15_49_area', label: '15 A 49 AÑOS MUJERES - AREA' },
          { key: 'm15_49_fa', label: '15 A 49 AÑOS MUJERES - FA' },
          { key: 'm50_area', label: '50 Y + AÑOS - AREA' },
          { key: 'm50_fa', label: '50 Y + AÑOS - FA' },
        ]
      : block.ageBreakdownMode === 'clinica'
      ? [
          { key: 'h15_49_area', label: '15 A 49 AÑOS HOMBRES - AREA' },
          { key: 'm15_49_area', label: '15 A 49 AÑOS MUJERES - AREA' },
          { key: 'h50_area', label: '50 Y MAS AÑOS - AREA', sub: 'M' },
          { key: 'm50_area', label: '50 Y MAS AÑOS - AREA', sub: 'F' },
          { key: 'h15_49_fa', label: '15 A 49 AÑOS HOMBRES - FA' },
          { key: 'm15_49_fa', label: '15 A 49 AÑOS MUJERES - FA' },
          { key: 'h50_fa', label: '50 Y MAS AÑOS - FA', sub: 'M' },
          { key: 'm50_fa', label: '50 Y MAS AÑOS - FA', sub: 'F' },
        ]
      : block.ageBreakdownMode === 'pediatria'
      ? [
          { key: 'd28_11m_area', label: '28 DIAS A 11 MESES - AREA' },
          { key: 'y1_4_area', label: '1 A 4 AÑOS - AREA' },
          { key: 'y5_14_area', label: '5 - 14 AÑOS - AREA' },
          { key: 'h15_49_area', label: '15-49 HOMBRES' },
          { key: 'm15_49_area', label: '15-49 MUJERES' },
          { key: 'd28_11m_fa', label: '28 DIAS A 11 MESES - FA' },
          { key: 'y1_4_fa', label: '1 A 4 AÑOS - FA' },
          { key: 'y5_14_fa', label: '5 - 14 AÑOS - FA' },
          { key: 'h15_49_fa', label: '15-49 HOMBRES - FA' },
          { key: 'm15_49_fa', label: '15-49 MUJERES - FA' },
        ]
      : [];

  return (
    <div className="print-surface rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
      {showInstitutionalBanner && (
        <OfficialInstitutionalBanner
          header={header}
          subtitle={block.id === 'maternidad' ? 'MATERNIDAD Y GINECOLOGIA' : header.areaTitulo}
        />
      )}

      <div className="overflow-x-auto space-y-4">
        <table className="w-full min-w-[1060px] border-collapse">
          <thead>
            <tr>
              <th className="w-7 border-b border-slate-900 dark:border-slate-600" />
              <th
                colSpan={2}
                className="border border-slate-900 bg-slate-200 px-2 py-1 text-center text-[11px] font-bold uppercase text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                {monthLabel}
              </th>
              <th colSpan={32} className="border-b border-slate-900 dark:border-slate-600" />
            </tr>
            <tr className="bg-slate-50 dark:bg-slate-800/80">
              <th className="w-7 border-r border-slate-900 bg-white dark:border-slate-600 dark:bg-slate-900" />
              <th
                colSpan={2}
                className="sticky left-0 z-10 border border-slate-900 bg-slate-50 px-2 py-1 text-center text-[11px] font-bold uppercase text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              >
                {block.title}
              </th>
              <th className="w-12 border border-slate-900 px-1.5 py-1 text-center text-[10px] font-bold uppercase text-slate-900 dark:border-slate-600 dark:text-slate-100">
                TOTAL
              </th>
              {DAYS.map((d) => (
                <th
                  key={d}
                  className="w-[28px] border border-slate-900 px-0.5 py-1 text-center font-mono-num text-[10px] font-bold text-slate-900 dark:border-slate-600 dark:text-slate-100"
                >
                  {d + 1}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {renderEditableRow(
              block.rowNumbers.camas,
              'CAMAS DISPONIBLES',
              null,
              block.camasDisponibles,
              'camasDisponibles'
            )}
            {renderComputedRow(
              block.rowNumbers.pacientesDias,
              'PACIENTES DIAS',
              null,
              computed.pacientesDias
            )}

            {/* DEL DIA ANTERIOR (row 1 of PACIENTES group) */}
            <tr className="bg-slate-50/50 dark:bg-slate-800/30">
              <td className="w-7 border border-slate-900 bg-slate-50 px-1 py-0.5 text-center font-mono-num text-[10px] font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                {block.rowNumbers.delDiaAnterior}
              </td>
              <td
                rowSpan={pacientesRowSpan}
                className="sticky left-0 z-10 w-[86px] border border-slate-900 bg-white px-1.5 py-1 text-center text-[10px] font-bold uppercase text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                PACIENTES
              </td>
              <td className="w-[140px] border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-medium text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
                DEL DIA ANTERIOR
              </td>
              <td className="w-12 border border-slate-900 bg-slate-100 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                {sumDays(computed.delDiaAnterior, daysInMonth)}
              </td>
              {DAYS.map((d) => (
                <td
                  key={d}
                  className="w-[28px] border border-slate-900 p-0 text-center font-mono-num text-[11px] dark:border-slate-600"
                >
                  {d === 0 ? (
                    <CellInput
                      value={block.delDiaAnteriorDay1}
                      ariaLabel={`${block.title} Del día anterior día 1`}
                      onChange={(val) => onUpdateDay1Start(block.id, val)}
                    />
                  ) : d < daysInMonth ? (
                    computed.delDiaAnterior[d]
                  ) : (
                    ''
                  )}
                </td>
              ))}
            </tr>

            {block.hasTransfers &&
              renderEditableRow('', '', 'TRASLADO DE', block.trasladoDe, 'trasladoDe', true)}
            {renderEditableRow(
              block.rowNumbers.ingresado,
              '',
              'INGRESADO',
              block.ingresado,
              'ingresado'
            )}
            {renderEditableRow(
              block.rowNumbers.egresados,
              '',
              'EGRESADOS',
              block.egresados,
              'egresados'
            )}
            {block.hasTransfers &&
              renderEditableRow('', '', 'TRASLADO A', block.trasladoA, 'trasladoA', true)}
            {renderComputedRow(
              block.rowNumbers.paraElDiaSiguiente,
              '',
              'PARA EL DIA SIGUIENTE',
              computed.paraElDiaSiguiente
            )}
            {renderEditableRow(
              block.rowNumbers.ingYEgrDia,
              '',
              'ING. Y EGR. DEL DIA',
              block.ingYEgrDia,
              'ingYEgrDia'
            )}

            {renderEditableRow(
              block.rowNumbers.diasInternacion,
              'DIAS DE INTERNACION',
              null,
              block.diasInternacion,
              'diasInternacion'
            )}

            {/* EGRESOS FALLECIDOS */}
            <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td className="w-7 border border-slate-900 bg-slate-50 px-1 py-0.5 text-center font-mono-num text-[10px] font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                {block.rowNumbers.fallecidosLt48}
              </td>
              <td
                rowSpan={2}
                className="sticky left-0 z-10 border border-slate-900 bg-white px-1.5 py-0.5 text-center text-[10px] font-bold uppercase leading-tight text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
              >
                EGRESOS FALLECIDOS
              </td>
              <td className="border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-medium text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
                ANTES DE 48 HORAS
              </td>
              <td className="border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                {sumDays(block.fallecidosLt48, daysInMonth)}
              </td>
              {DAYS.map((d) => (
                <td key={d} className="border border-slate-900 p-0 text-center dark:border-slate-600">
                  <CellInput
                    value={block.fallecidosLt48[d] || 0}
                    disabled={d >= daysInMonth}
                    ariaLabel={`${block.title} Fallecidos antes 48h día ${d + 1}`}
                    onChange={(val) => onUpdateArrayField(block.id, 'fallecidosLt48', d, val)}
                  />
                </td>
              ))}
            </tr>

            <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              <td className="w-7 border border-slate-900 bg-slate-50 px-1 py-0.5 text-center font-mono-num text-[10px] font-semibold text-slate-700 dark:border-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                {block.rowNumbers.fallecidosGe48}
              </td>
              <td className="border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-medium text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
                48 HORAS Y MAS
              </td>
              <td className="border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                {sumDays(block.fallecidosGe48, daysInMonth)}
              </td>
              {DAYS.map((d) => (
                <td key={d} className="border border-slate-900 p-0 text-center dark:border-slate-600">
                  <CellInput
                    value={block.fallecidosGe48[d] || 0}
                    disabled={d >= daysInMonth}
                    ariaLabel={`${block.title} Fallecidos 48h y más día ${d + 1}`}
                    onChange={(val) => onUpdateArrayField(block.id, 'fallecidosGe48', d, val)}
                  />
                </td>
              ))}
            </tr>

            {/* Demographic breakdown rows */}
            {demographicRows.map((dRow, idx) => {
              const arr = block.demographics[dRow.key] || Array(31).fill(0);
              const isM = dRow.sub === 'M';
              const isF = dRow.sub === 'F';

              return (
                <tr key={dRow.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="border-r border-slate-900 bg-white dark:border-slate-600 dark:bg-slate-900" />
                  {!dRow.sub ? (
                    <td
                      colSpan={2}
                      className="sticky left-0 z-10 border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {dRow.label}
                    </td>
                  ) : (
                    <>
                      {isM && (
                        <td
                          rowSpan={2}
                          className="sticky left-0 z-10 border border-slate-900 bg-white px-2 py-0.5 text-left text-[10px] font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                        >
                          {dRow.label}
                        </td>
                      )}
                      {isM || isF ? (
                        <td className="border border-slate-900 bg-white px-2 py-0.5 text-center text-[10px] font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100">
                          {dRow.sub}
                        </td>
                      ) : null}
                    </>
                  )}
                  <td className="border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
                    {sumDays(arr, daysInMonth)}
                  </td>
                  {DAYS.map((d) => (
                    <td key={`${idx}_${d}`} className="border border-slate-900 p-0 text-center dark:border-slate-600">
                      <CellInput
                        value={arr[d] || 0}
                        disabled={d >= daysInMonth}
                        ariaLabel={`${block.title} ${dRow.label} día ${d + 1}`}
                        onChange={(val) => onUpdateDemographic(block.id, dRow.key, d, val)}
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Maternidad y Ginecología Partos / Nacimientos / Cesáreas / Curetajes (Rows 25..37) */}
        {block.id === 'maternidad' && block.obstetrics && onUpdateObstetric && (
          <table className="w-full min-w-[1060px] border-collapse">
            <tbody>
              {(
                [
                  { num: 25, label: 'Del Área de Responsabilidad', field: 'areaResp', colSpan: 3 },
                  { num: 26, label: 'Fuera del Área de Responsabilidad', field: 'fueraAreaResp', colSpan: 3 },
                ] as const
              ).map((r) => {
                const arr = block.obstetrics![r.field];
                return (
                  <tr key={r.field}>
                    <td className="w-7 border border-slate-900 bg-slate-50 px-1 py-0.5 text-center font-mono-num text-[10px] font-semibold dark:border-slate-600 dark:bg-slate-800">
                      {r.num}
                    </td>
                    <td
                      colSpan={3}
                      className="sticky left-0 z-10 w-[226px] border border-slate-900 bg-white px-2 py-0.5 text-center text-[10px] font-semibold text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {r.label}
                    </td>
                    <td className="w-12 border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold dark:border-slate-600 dark:bg-slate-800">
                      {sumDays(arr, daysInMonth)}
                    </td>
                    {DAYS.map((d) => (
                      <td key={d} className="w-[28px] border border-slate-900 p-0 text-center dark:border-slate-600">
                        <CellInput
                          value={arr[d] || 0}
                          disabled={d >= daysInMonth}
                          ariaLabel={`${r.label} día ${d + 1}`}
                          onChange={(val) => onUpdateObstetric(r.field, d, val)}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}

              {/* PARTOS Alto Riesgo & Bajo Riesgo */}
              {(
                [
                  { num: 27, group: 'PARTOS', risk: 'Alto Riesgo', prof: 'Medico PN', field: 'partoArMedPn', badge: 'bg-green-600 text-white' },
                  { num: 28, group: 'PARTOS', risk: 'Alto Riesgo', prof: 'Medico PC', field: 'partoArMedPc', badge: 'bg-yellow-300 text-slate-950' },
                  { num: 29, group: 'PARTOS', risk: 'Alto Riesgo', prof: 'Enf. y Obst.', field: 'partoArEnfObst', badge: '' },
                  { num: 30, group: 'PARTOS', risk: 'Bajo Riesgo', prof: 'Medico PN', field: 'partoBrMedPn', badge: 'bg-green-600 text-white' },
                  { num: 31, group: 'PARTOS', risk: 'Bajo Riesgo', prof: 'Medico PC', field: 'partoBrMedPc', badge: 'bg-yellow-300 text-slate-950' },
                  { num: 32, group: 'PARTOS', risk: 'Bajo Riesgo', prof: 'Enf. y Obst.', field: 'partoBrEnfObst', badge: '' },
                ] as const
              ).map((r, idx) => {
                const arr = block.obstetrics![r.field];
                return (
                  <tr key={r.field}>
                    <td className="w-7 border border-slate-900 bg-slate-50 px-1 py-0.5 text-center font-mono-num text-[10px] font-semibold dark:border-slate-600 dark:bg-slate-800">
                      {r.num}
                    </td>
                    {idx === 0 && (
                      <td
                        rowSpan={6}
                        className="w-[64px] border border-slate-900 bg-white px-1 py-1 text-center text-[10px] font-bold uppercase dark:border-slate-600 dark:bg-slate-900"
                      >
                        PARTOS
                      </td>
                    )}
                    {(idx === 0 || idx === 3) && (
                      <td
                        rowSpan={3}
                        className="w-[72px] border border-slate-900 bg-white px-1 py-1 text-center text-[10px] font-semibold dark:border-slate-600 dark:bg-slate-900"
                      >
                        {r.risk}
                      </td>
                    )}
                    <td
                      className={`w-[90px] border border-slate-900 px-1.5 py-0.5 text-center text-[10px] font-semibold dark:border-slate-600 ${
                        r.badge || 'bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {r.prof}
                    </td>
                    <td className="w-12 border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold dark:border-slate-600 dark:bg-slate-800">
                      {sumDays(arr, daysInMonth)}
                    </td>
                    {DAYS.map((d) => (
                      <td key={d} className="w-[28px] border border-slate-900 p-0 text-center dark:border-slate-600">
                        <CellInput
                          value={arr[d] || 0}
                          disabled={d >= daysInMonth}
                          ariaLabel={`${r.risk} ${r.prof} día ${d + 1}`}
                          onChange={(val) => onUpdateObstetric(r.field, d, val)}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}

              {/* NACIMIENTOS */}
              {(
                [
                  { num: 34, status: 'VIVOS', weight: '< 2.500 grs.', field: 'nacVivoLt2500' },
                  { num: 35, status: 'VIVOS', weight: '> 2.500 grs.', field: 'nacVivoGe2500' },
                  { num: 36, status: 'MUERTOS', weight: '< 2.500 grs.', field: 'nacMuertoLt2500' },
                  { num: 37, status: 'MUERTOS', weight: '> 2.500 grs.', field: 'nacMuertoGe2500' },
                ] as const
              ).map((r, idx) => {
                const arr = block.obstetrics![r.field];
                return (
                  <tr key={r.field}>
                    <td className="w-7 border border-slate-900 bg-slate-50 px-1 py-0.5 text-center font-mono-num text-[10px] font-semibold dark:border-slate-600 dark:bg-slate-800">
                      {r.num}
                    </td>
                    {idx === 0 && (
                      <td
                        rowSpan={4}
                        className="border border-slate-900 bg-white px-1 py-1 text-center text-[10px] font-bold uppercase dark:border-slate-600 dark:bg-slate-900"
                      >
                        NACIMIENTOS
                      </td>
                    )}
                    {(idx === 0 || idx === 2) && (
                      <td
                        rowSpan={2}
                        className="border border-slate-900 bg-white px-1 py-1 text-center text-[10px] font-semibold dark:border-slate-600 dark:bg-slate-900"
                      >
                        {r.status}
                      </td>
                    )}
                    <td className="border border-slate-900 bg-white px-1.5 py-0.5 text-center text-[10px] font-medium dark:border-slate-600 dark:bg-slate-900">
                      {r.weight}
                    </td>
                    <td className="w-12 border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold dark:border-slate-600 dark:bg-slate-800">
                      {sumDays(arr, daysInMonth)}
                    </td>
                    {DAYS.map((d) => (
                      <td key={d} className="w-[28px] border border-slate-900 p-0 text-center dark:border-slate-600">
                        <CellInput
                          value={arr[d] || 0}
                          disabled={d >= daysInMonth}
                          ariaLabel={`Nacimiento ${r.status} ${r.weight} día ${d + 1}`}
                          onChange={(val) => onUpdateObstetric(r.field, d, val)}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}

              {/* CESAREAS */}
              <tr>
                <td className="border-r border-slate-900 bg-white dark:border-slate-600 dark:bg-slate-900" />
                <td
                  colSpan={3}
                  className="border border-slate-900 bg-white px-2 py-0.5 text-center text-[10px] font-bold uppercase dark:border-slate-600 dark:bg-slate-900"
                >
                  NÚMERO DE CESAREAS
                </td>
                <td className="w-12 border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold dark:border-slate-600 dark:bg-slate-800">
                  {sumDays(block.obstetrics.cesareas, daysInMonth)}
                </td>
                {DAYS.map((d) => (
                  <td key={d} className="w-[28px] border border-slate-900 p-0 text-center dark:border-slate-600">
                    <CellInput
                      value={block.obstetrics!.cesareas[d] || 0}
                      disabled={d >= daysInMonth}
                      ariaLabel={`Número de cesáreas día ${d + 1}`}
                      onChange={(val) => onUpdateObstetric('cesareas', d, val)}
                    />
                  </td>
                ))}
              </tr>

              {/* CURETAJES */}
              {(
                [
                  { label: 'ABORTOS', field: 'abortos' },
                  { label: 'LEGRADOS', field: 'legrados' },
                ] as const
              ).map((r, idx) => {
                const arr = block.obstetrics![r.field];
                return (
                  <tr key={r.field}>
                    <td className="border-r border-slate-900 bg-white dark:border-slate-600 dark:bg-slate-900" />
                    {idx === 0 && (
                      <td
                        rowSpan={2}
                        colSpan={2}
                        className="border border-slate-900 bg-white px-2 py-0.5 text-center text-[10px] font-bold uppercase dark:border-slate-600 dark:bg-slate-900"
                      >
                        NUMERO DE CURETAJES
                      </td>
                    )}
                    <td className="border border-slate-900 bg-white px-1.5 py-0.5 text-center text-[10px] font-semibold dark:border-slate-600 dark:bg-slate-900">
                      {r.label}
                    </td>
                    <td className="w-12 border border-slate-900 bg-slate-50 px-1.5 py-0.5 text-center font-mono-num text-[11px] font-bold dark:border-slate-600 dark:bg-slate-800">
                      {sumDays(arr, daysInMonth)}
                    </td>
                    {DAYS.map((d) => (
                      <td key={d} className="w-[28px] border border-slate-900 p-0 text-center dark:border-slate-600">
                        <CellInput
                          value={arr[d] || 0}
                          disabled={d >= daysInMonth}
                          ariaLabel={`${r.label} día ${d + 1}`}
                          onChange={(val) => onUpdateObstetric(r.field, d, val)}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
