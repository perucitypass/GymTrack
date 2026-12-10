import React, { useState } from 'react';
import { WorkoutLog, ActiveTab } from '../types/gym';
import {
  formatDateSpanish,
  formatTimeSpanish,
  formatDuration,
  toLimaDateTimeLocal,
  fromLimaDateTimeLocal,
} from '../utils/dateAndStats';
import {
  deleteWorkoutLog,
  clearAllWorkoutLogs,
  updateWorkoutLog,
} from '../utils/storage';
import {
  syncLogsToSupabase,
  deleteLogFromSupabase,
} from '../utils/supabase';
import {
  Calendar,
  Clock,
  Trash2,
  ChevronDown,
  ChevronUp,
  Search,
  Plus,
  Filter,
  FileSpreadsheet,
  Edit2,
  Edit3,
  Check,
  X,
  AlertTriangle,
} from 'lucide-react';
import { EditWorkoutModal } from './EditWorkoutModal';

interface WorkoutHistoryProps {
  logs: WorkoutLog[];
  onLogsChanged: () => void;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenManualModal: () => void;
  onOpenDatabaseModal?: () => void;
}

export const WorkoutHistory: React.FC<WorkoutHistoryProps> = ({
  logs,
  onLogsChanged,
  setActiveTab,
  onOpenManualModal,
  onOpenDatabaseModal,
}) => {
  const [filterDay, setFilterDay] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Inline Date Editor State
  const [editingDateLogId, setEditingDateLogId] = useState<string | null>(null);
  const [editingDateTime, setEditingDateTime] = useState<string>('');

  // Inline Duration Editor State
  const [editingDurationLogId, setEditingDurationLogId] = useState<string | null>(null);
  const [editingHours, setEditingHours] = useState<number>(1);
  const [editingMinutes, setEditingMinutes] = useState<number>(0);

  // Full Workout Modal Editor
  const [editingWorkout, setEditingWorkout] = useState<WorkoutLog | null>(null);

  // In-UI Delete Confirmations (mobile & iframe safe — never blocked like window.confirm)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);

  const handleSaveEditedWorkout = (updatedLog: WorkoutLog) => {
    updateWorkoutLog(updatedLog);
    syncLogsToSupabase([updatedLog]).catch(() => {});
    onLogsChanged();
    setEditingWorkout(null);
  };

  const handleStartEditDate = (log: WorkoutLog) => {
    setEditingDurationLogId(null);
    setConfirmDeleteId(null);
    setEditingDateLogId(log.id);
    setEditingDateTime(toLimaDateTimeLocal(log.startTime));
  };

  const handleSaveDate = (log: WorkoutLog) => {
    if (!editingDateTime) return;
    const newStartISO = fromLimaDateTimeLocal(editingDateTime);
    const newStartMs = new Date(newStartISO).getTime();
    if (isNaN(newStartMs)) return;

    const duration = log.durationSeconds || 60;
    const newEndISO = new Date(newStartMs + duration * 1000).toISOString();

    const updatedLog: WorkoutLog = {
      ...log,
      startTime: newStartISO,
      endTime: newEndISO,
    };

    updateWorkoutLog(updatedLog);
    syncLogsToSupabase([updatedLog]).catch(() => {});
    setEditingDateLogId(null);
    onLogsChanged();
  };

  const handleStartEditDuration = (log: WorkoutLog) => {
    setEditingDateLogId(null);
    setConfirmDeleteId(null);
    setEditingDurationLogId(log.id);
    const totalMins = Math.max(1, Math.round((log.durationSeconds || 60) / 60));
    setEditingHours(Math.floor(totalMins / 60));
    setEditingMinutes(totalMins % 60);
  };

  const handleSaveDuration = (log: WorkoutLog) => {
    const safeH = Math.max(0, Math.min(23, isNaN(editingHours) ? 0 : editingHours));
    const safeM = Math.max(0, Math.min(59, isNaN(editingMinutes) ? 0 : editingMinutes));
    const newDurationSeconds = Math.max(60, safeH * 3600 + safeM * 60);

    const startMs = new Date(log.startTime).getTime();
    const newEndISO = isNaN(startMs)
      ? log.endTime
      : new Date(startMs + newDurationSeconds * 1000).toISOString();

    const updatedLog: WorkoutLog = {
      ...log,
      durationSeconds: newDurationSeconds,
      endTime: newEndISO,
    };

    updateWorkoutLog(updatedLog);
    syncLogsToSupabase([updatedLog]).catch(() => {});
    setEditingDurationLogId(null);
    onLogsChanged();
  };

  const handleConfirmDelete = (logId: string) => {
    deleteWorkoutLog(logId);
    deleteLogFromSupabase(logId).catch(() => {});
    setConfirmDeleteId(null);
    onLogsChanged();
  };

  const handleConfirmClearAll = () => {
    logs.forEach((l) => {
      deleteLogFromSupabase(l.id).catch(() => {});
    });
    clearAllWorkoutLogs();
    setConfirmClearAll(false);
    onLogsChanged();
  };

  // Sort logs by date descending
  const sortedLogs = [...logs].sort(
    (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
  );

  // Filter logs
  const filteredLogs = sortedLogs.filter((log) => {
    if (filterDay !== 'all') {
      if (filterDay === 'dia-1' && !log.routineDayName.includes('1')) return false;
      if (filterDay === 'dia-2' && !log.routineDayName.includes('2')) return false;
      if (filterDay === 'dia-3' && !log.routineDayName.includes('3')) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchDay = log.routineDayName.toLowerCase().includes(q);
      const matchNotes = (log.notes || '').toLowerCase().includes(q);
      const matchEx = log.exercises.some((e) => e.name.toLowerCase().includes(q));
      if (!matchDay && !matchNotes && !matchEx) return false;
    }
    return true;
  });

  return (
    <div className="pb-32 pt-3 sm:pt-4 max-w-5xl mx-auto px-3 sm:px-6 w-full max-w-full overflow-x-clip">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
              Hora de Lima, Perú
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-xs text-slate-400 font-mono-nums">
              {logs.length} sesiones guardadas
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white tracking-tight">
            Historial de Entrenamientos
          </h1>
        </div>

        <div className="flex items-center flex-wrap gap-2 w-full sm:w-auto">
          {logs.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="flex items-center gap-1.5 px-3 min-h-[40px] text-xs font-semibold text-slate-400 hover:text-rose-400 bg-slate-900/80 hover:bg-slate-900 border border-slate-800 rounded-xl transition-all cursor-pointer"
              title="Vaciar todo el historial"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Vaciar</span>
            </button>
          )}

          {onOpenDatabaseModal && (
            <button
              type="button"
              onClick={onOpenDatabaseModal}
              className="flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              <span>Excel / Nube</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenManualModal}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl shadow-md shadow-emerald-500/10 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Registrar Pasado</span>
          </button>
        </div>
      </div>

      {/* Clear All Confirmation Banner */}
      {confirmClearAll && (
        <div className="mb-5 bg-slate-900 border border-rose-500/40 rounded-2xl p-4 shadow-xl">
          <div className="flex items-start gap-2.5 mb-3">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-slate-200 font-medium">
              ¿Vaciar todos los registros del historial? Esta acción eliminará las sesiones guardadas y no se puede deshacer.
            </p>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmClearAll(false)}
              className="px-3.5 min-h-[40px] rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirmClearAll}
              className="px-4 min-h-[40px] rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer"
            >
              Sí, vaciar todo
            </button>
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3 sm:p-4 mb-5 flex flex-col md:flex-row gap-3 items-center justify-between">
        {/* Search */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por ejercicio o nota..."
            className="w-full pl-9 pr-3 py-2.5 sm:py-2 bg-slate-950/80 border border-slate-800 rounded-xl text-sm sm:text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Day Filter */}
        <div className="grid grid-cols-4 md:flex items-center gap-1 w-full md:w-auto p-1 bg-slate-950/60 rounded-xl border border-slate-800/80">
          <Filter className="hidden md:block w-3.5 h-3.5 text-slate-400 ml-2 mr-1 shrink-0" />
          {[
            { id: 'all', label: 'Todos' },
            { id: 'dia-1', label: 'Día 1' },
            { id: 'dia-2', label: 'Día 2' },
            { id: 'dia-3', label: 'Día 3' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterDay(tab.id)}
              className={`px-2.5 py-2 sm:py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                filterDay === tab.id
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filteredLogs.length === 0 && (
        <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-8 sm:p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-800/80 text-emerald-400 flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">
            {logs.length === 0
              ? 'Aún no tienes entrenamientos registrados'
              : 'No se encontraron entrenamientos'}
          </h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
            {logs.length === 0
              ? 'Los entrenamientos que realices aparecerán aquí automáticamente al finalizar tu sesión en "Entrenar". También puedes agregar una sesión anterior pulsando "Registrar Pasado".'
              : 'No hay entrenamientos que coincidan con los filtros aplicados.'}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('entrenar')}
              className="px-5 min-h-[44px] rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              Iniciar Entrenamiento Ahora
            </button>
            <button
              type="button"
              onClick={onOpenManualModal}
              className="px-4 min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition-all cursor-pointer"
            >
              Registrar Pasado
            </button>
          </div>
        </div>
      )}

      {/* Workout Logs List */}
      <div className="space-y-4">
        {filteredLogs.map((log) => {
          const isExpanded = expandedLogId === log.id;
          const isConfirmingDelete = confirmDeleteId === log.id;

          return (
            <div
              key={log.id}
              className="bg-slate-900/80 border border-slate-800/90 rounded-2xl overflow-hidden shadow-lg transition-all hover:border-slate-700/80"
            >
              {/* Card Header */}
              <div className="p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    {editingDateLogId === log.id ? (
                      <div className="flex flex-wrap items-center gap-2 p-2.5 bg-slate-950 border border-emerald-500/40 rounded-xl mb-2.5 shadow-inner">
                        <div className="flex items-center gap-1.5 text-xs text-slate-300 w-full sm:w-auto">
                          <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="font-semibold text-white">Fecha y hora (Lima):</span>
                        </div>
                        <input
                          type="datetime-local"
                          value={editingDateTime}
                          onChange={(e) => setEditingDateTime(e.target.value)}
                          className="w-full sm:w-auto bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 sm:py-1 text-sm sm:text-xs text-white focus:outline-none focus:border-emerald-500 font-mono-nums"
                        />
                        <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end">
                          <button
                            type="button"
                            onClick={() => handleSaveDate(log)}
                            className="flex items-center gap-1 px-3 min-h-[36px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold rounded-lg cursor-pointer transition-colors shadow-sm"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                            <span>Guardar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingDateLogId(null)}
                            className="flex items-center gap-1 px-2.5 min-h-[36px] text-xs text-slate-400 hover:text-white rounded-lg cursor-pointer transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Cancelar</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-slate-400 mb-1 flex-wrap">
                        <span className="font-semibold text-emerald-400">
                          {log.routineDayName}
                        </span>
                        <span>·</span>
                        <span className="text-white font-medium">{formatDateSpanish(log.startTime)}</span>
                        <span>·</span>
                        <span>{formatTimeSpanish(log.startTime)}</span>
                        <button
                          type="button"
                          onClick={() => handleStartEditDate(log)}
                          className="text-slate-400 hover:text-emerald-400 px-1.5 py-0.5 rounded-lg hover:bg-slate-800 transition-colors inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                          title="Editar fecha y hora del entrenamiento"
                        >
                          <Edit2 className="w-3 h-3 text-emerald-400" />
                          <span>Fecha</span>
                        </button>
                      </div>
                    )}

                    <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                      {log.routineDayName === 'Día 1'
                        ? 'Día 1: Pecho, Espalda y Abdomen'
                        : log.routineDayName === 'Día 2'
                        ? 'Día 2: Pierna y Pantorrillas'
                        : log.routineDayName === 'Día 3'
                        ? 'Día 3: Hombros, Brazos y Abdomen'
                        : log.routineDayName}
                    </h2>
                  </div>

                  {/* Summary Metrics Bar (Duration is directly tappable to edit!) */}
                  <div className="flex items-center flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-300 bg-slate-950/60 px-3 py-2 rounded-xl border border-slate-800/80 w-full sm:w-auto justify-between sm:justify-start">
                    <button
                      type="button"
                      onClick={() => handleStartEditDuration(log)}
                      className="flex items-center gap-1.5 hover:text-emerald-300 transition-colors cursor-pointer group"
                      title="Toca para editar la duración total"
                    >
                      <Clock className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="font-mono-nums font-semibold text-white group-hover:text-emerald-300 underline decoration-emerald-500/40 underline-offset-2">
                        {formatDuration(log.durationSeconds)}
                      </span>
                    </button>
                    <span className="text-slate-600">·</span>
                    <div>
                      <span className="text-slate-400">Vol: </span>
                      <span className="font-mono-nums font-bold text-emerald-400">
                        {log.totalVolumeKg.toLocaleString()} Kg
                      </span>
                    </div>
                    <span className="text-slate-600">·</span>
                    <div>
                      <span className="text-slate-400">Series: </span>
                      <span className="font-mono-nums font-semibold text-white">
                        {log.totalSetsCompleted}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Inline Duration Editor */}
                {editingDurationLogId === log.id && (
                  <div className="mt-3 p-3 bg-slate-950 border border-emerald-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-white font-semibold">
                      <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Editar duración total:</span>
                    </div>

                    <div className="flex items-center flex-wrap gap-2">
                      <div className="flex items-center bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 w-24 focus-within:border-emerald-500">
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={23}
                          value={editingHours}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            setEditingHours(Math.max(0, Math.min(23, parseInt(e.target.value, 10) || 0)))
                          }
                          className="w-full bg-transparent text-sm text-white font-mono-nums font-bold focus:outline-none text-center"
                        />
                        <span className="text-xs text-slate-400 font-semibold">h</span>
                      </div>

                      <div className="flex items-center bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 w-24 focus-within:border-emerald-500">
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={59}
                          value={editingMinutes}
                          onFocus={(e) => e.currentTarget.select()}
                          onChange={(e) =>
                            setEditingMinutes(Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0)))
                          }
                          className="w-full bg-transparent text-sm text-white font-mono-nums font-bold focus:outline-none text-center"
                        />
                        <span className="text-xs text-slate-400 font-semibold">min</span>
                      </div>

                      <div className="flex items-center gap-1.5 ml-auto sm:ml-1">
                        <button
                          type="button"
                          onClick={() => handleSaveDuration(log)}
                          className="flex items-center gap-1 px-3 min-h-[38px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold rounded-lg cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                          <span>Guardar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDurationLogId(null)}
                          className="flex items-center gap-1 px-2.5 min-h-[38px] text-xs text-slate-400 hover:text-white rounded-lg cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Cancelar</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {log.notes && (
                  <p className="text-xs text-slate-300 mt-2.5 bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/60 italic">
                    "{log.notes}"
                  </p>
                )}

                {/* Inline Delete Confirmation Bar */}
                {isConfirmingDelete && (
                  <div className="mt-3 p-3 bg-rose-950/30 border border-rose-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2 text-xs text-rose-200 font-medium">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>
                        ¿Eliminar {log.routineDayName} ({formatDateSpanish(log.startTime)}) del historial?
                      </span>
                    </div>
                    <div className="flex items-center gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 min-h-[38px] rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(log.id)}
                        className="px-3.5 min-h-[38px] rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold cursor-pointer"
                      >
                        Sí, eliminar
                      </button>
                    </div>
                  </div>
                )}

                {/* Footer Controls of the card */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mt-3 pt-3 border-t border-slate-800/60">
                  <button
                    type="button"
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer min-h-[36px] self-start"
                  >
                    <span>{isExpanded ? 'Ocultar ejercicios' : 'Ver detalle de ejercicios'}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  <div className="grid grid-cols-3 sm:flex items-center gap-1.5 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => handleStartEditDuration(log)}
                      className="flex items-center justify-center gap-1 text-xs font-semibold text-slate-200 hover:text-emerald-300 bg-slate-800/90 hover:bg-slate-800 border border-slate-700/80 px-2.5 min-h-[38px] rounded-xl transition-colors cursor-pointer"
                      title="Editar duración total de esta rutina"
                    >
                      <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Duración</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditingWorkout(log)}
                      className="flex items-center justify-center gap-1 text-xs font-semibold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 px-2.5 min-h-[38px] rounded-xl transition-colors cursor-pointer shadow-sm"
                      title="Editar series, pesos, fecha y duración"
                    >
                      <Edit3 className="w-3.5 h-3.5 shrink-0" />
                      <span>Editar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingDateLogId(null);
                        setEditingDurationLogId(null);
                        setConfirmDeleteId(isConfirmingDelete ? null : log.id);
                      }}
                      className="flex items-center justify-center gap-1 text-xs font-semibold text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 px-2.5 min-h-[38px] rounded-xl transition-colors cursor-pointer"
                      title="Eliminar esta rutina del historial"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Collapsible Exercise Details */}
              {isExpanded && (
                <div className="bg-slate-950/70 border-t border-slate-800/80 p-3.5 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Detalle de Ejercicios y Series
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingWorkout(log)}
                      className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Modificar series</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {log.exercises.map((ex, idx) => {
                      const completedSets = ex.sets.filter((s) => s.completed);
                      const maxWeight = Math.max(...completedSets.map((s) => s.weightKg), 0);
                      return (
                        <div
                          key={idx}
                          className="bg-slate-900/90 border border-slate-800 rounded-xl p-3"
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="min-w-0">
                              <span className="font-semibold text-sm text-white block truncate">
                                {ex.name}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {ex.category}
                              </span>
                            </div>
                            <span className="text-xs font-mono-nums font-bold text-emerald-400 shrink-0">
                              {maxWeight > 0 ? `${maxWeight} Kg máx` : 'Peso corp.'}
                            </span>
                          </div>

                          {/* Sets list */}
                          <div className="flex flex-wrap gap-1.5">
                            {ex.sets.map((s, sIdx) => (
                              <div
                                key={sIdx}
                                className={`text-[11px] font-mono-nums px-2 py-1 rounded-md border flex items-center gap-1 ${
                                  s.completed
                                    ? 'bg-slate-950 border-emerald-500/30 text-emerald-300'
                                    : 'bg-slate-950/50 border-slate-800 text-slate-500 line-through'
                                }`}
                              >
                                <span className="font-bold text-slate-400">S{s.setNumber}:</span>
                                <span>{s.weightKg > 0 ? `${s.weightKg}k` : 'PC'}</span>
                                <span className="text-slate-500">×</span>
                                <span>{s.reps}</span>
                              </div>
                            ))}
                          </div>

                          {ex.notes && (
                            <p className="text-[11px] text-slate-400 mt-2 italic">
                              Nota: {ex.notes}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Edit Workout Sets, Reps, Weights, Date & Duration Modal */}
      <EditWorkoutModal
        isOpen={!!editingWorkout}
        workoutLog={editingWorkout}
        onClose={() => setEditingWorkout(null)}
        onSave={handleSaveEditedWorkout}
      />
    </div>
  );
};
