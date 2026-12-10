import React, { useState, useEffect } from 'react';
import {
  RoutineDay,
  WorkoutLog,
  LoggedExercise,
  LoggedSet,
  ActiveTab,
} from '../types/gym';
import {
  formatStopwatch,
  formatDuration,
  toLimaDateTimeLocal,
  fromLimaDateTimeLocal,
} from '../utils/dateAndStats';
import {
  loadWorkoutLogs,
  saveActiveWorkout,
  loadActiveWorkout,
  addWorkoutLog,
} from '../utils/storage';
import { DEFAULT_ROUTINE } from '../data/defaultRoutine';
import { syncLogsToSupabase } from '../utils/supabase';
import { DecimalWeightInput } from './DecimalWeightInput';
import { DirectRepsInput } from './DirectRepsInput';
import {
  Play,
  RotateCcw,
  Check,
  Plus,
  Trash2,
  Calendar,
  Clock,
  Save,
  Info,
  AlertTriangle,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface ActiveWorkoutProps {
  routineDays: RoutineDay[];
  onWorkoutSaved: () => void;
  setActiveTab: (tab: ActiveTab) => void;
  initialDayId?: string;
}

const getElapsedSecondsFromStart = (startIso: string): number => {
  try {
    const startMs = new Date(startIso).getTime();
    if (isNaN(startMs)) return 0;
    return Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  } catch {
    return 0;
  }
};

export const ActiveWorkout: React.FC<ActiveWorkoutProps> = ({
  routineDays,
  onWorkoutSaved,
  setActiveTab,
  initialDayId,
}) => {
  const effectiveDays = routineDays && routineDays.length > 0 ? routineDays : DEFAULT_ROUTINE;
  const [selectedDayId, setSelectedDayId] = useState<string>(initialDayId || 'dia-1');
  const [isStarted, setIsStarted] = useState<boolean>(false);
  const [startTime, setStartTime] = useState<string>(() => new Date().toISOString());
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [workoutDate, setWorkoutDate] = useState<string>(() => toLimaDateTimeLocal(new Date()));
  const [workoutNotes, setWorkoutNotes] = useState<string>('');
  const [exercises, setExercises] = useState<LoggedExercise[]>([]);
  const [newExerciseName, setNewExerciseName] = useState<string>('');
  const [showAddCustomModal, setShowAddCustomModal] = useState<boolean>(false);
  const [pendingAction, setPendingAction] = useState<
    | null
    | { type: 'discard' }
    | { type: 'reset-time' }
    | { type: 'switch-day'; dayId: string }
    | { type: 'save-zero-sets' }
  >(null);

  // Load from local storage if workout was active
  useEffect(() => {
    const saved = loadActiveWorkout();
    if (saved && saved.exercises && saved.exercises.length > 0) {
      setSelectedDayId(saved.routineDayId);
      setIsStarted(true);
      setStartTime(saved.startTime);
      setWorkoutDate(toLimaDateTimeLocal(saved.startTime));
      setWorkoutNotes(saved.notes || '');
      setExercises(saved.exercises);
      setElapsedSeconds(getElapsedSecondsFromStart(saved.startTime));
    } else {
      loadDayTemplate(initialDayId || 'dia-1');
    }
  }, []);

  // Continuous Wall-Clock synchronization (keeps measuring accurately even when phone screen is locked or asleep)
  useEffect(() => {
    if (!isStarted) {
      setElapsedSeconds(0);
      return;
    }

    const syncElapsed = () => {
      setElapsedSeconds(getElapsedSecondsFromStart(startTime));
    };

    syncElapsed();
    const interval = setInterval(syncElapsed, 1000);

    const handleWakeOrFocus = () => {
      syncElapsed();
    };

    document.addEventListener('visibilitychange', handleWakeOrFocus);
    window.addEventListener('focus', handleWakeOrFocus);
    window.addEventListener('pageshow', handleWakeOrFocus);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleWakeOrFocus);
      window.removeEventListener('focus', handleWakeOrFocus);
      window.removeEventListener('pageshow', handleWakeOrFocus);
    };
  }, [isStarted, startTime]);

  // Persist active state to localStorage on changes
  useEffect(() => {
    if (isStarted && exercises.length > 0) {
      const dayObj = effectiveDays.find((d) => d.id === selectedDayId) || effectiveDays[0];
      saveActiveWorkout({
        routineDayId: selectedDayId,
        routineDayName: dayObj ? dayObj.name : 'Entrenamiento',
        startTime,
        elapsedSeconds,
        isRunning: true,
        notes: workoutNotes,
        exercises,
      });
    }
  }, [
    isStarted,
    selectedDayId,
    startTime,
    elapsedSeconds,
    workoutNotes,
    exercises,
    effectiveDays,
  ]);

  const loadDayTemplate = (dayId: string) => {
    const targetDay = effectiveDays.find((d) => d.id === dayId) || effectiveDays[0];
    if (!targetDay) return;

    const pastLogs = loadWorkoutLogs();

    const preparedExercises: LoggedExercise[] = targetDay.exercises.map((template) => {
      let previousWeight = template.defaultWeightKg;
      let previousReps = template.targetReps;

      for (const log of pastLogs) {
        const found = log.exercises.find((e) => e.name.toLowerCase() === template.name.toLowerCase());
        if (found && found.sets.length > 0) {
          const completed = found.sets.filter((s) => s.completed);
          if (completed.length > 0) {
            previousWeight = completed[0].weightKg;
            previousReps = completed[0].reps;
            break;
          }
        }
      }

      const sets: LoggedSet[] = [];
      for (let i = 1; i <= template.targetSets; i++) {
        sets.push({
          setNumber: i,
          weightKg: previousWeight,
          reps: previousReps,
          completed: false,
        });
      }

      return {
        id: template.id,
        name: template.name,
        category: template.category,
        notes: template.notes || template.weightRangeNote || '',
        sets,
      };
    });

    setExercises(preparedExercises);
    setSelectedDayId(dayId);
  };

  const handleDaySelect = (dayId: string) => {
    if (dayId === selectedDayId) return;
    if (isStarted && elapsedSeconds > 30) {
      setPendingAction({ type: 'switch-day', dayId });
      return;
    }
    setSelectedDayId(dayId);
    loadDayTemplate(dayId);
  };

  const startWorkout = () => {
    const now = new Date();
    setStartTime(now.toISOString());
    setWorkoutDate(toLimaDateTimeLocal(now));
    setIsStarted(true);
    setElapsedSeconds(0);
  };

  const confirmResetStartTime = () => {
    const now = new Date();
    setStartTime(now.toISOString());
    setWorkoutDate(toLimaDateTimeLocal(now));
    setElapsedSeconds(0);
    setPendingAction(null);
  };

  // Set management
  const toggleSetCompleted = (exerciseIndex: number, setIndex: number) => {
    const updated = [...exercises];
    const targetSet = updated[exerciseIndex].sets[setIndex];
    targetSet.completed = !targetSet.completed;
    setExercises(updated);

    if (!isStarted) {
      const now = new Date();
      setStartTime(now.toISOString());
      setWorkoutDate(toLimaDateTimeLocal(now));
      setIsStarted(true);
    }
  };

  const updateSetWeight = (
    exerciseIndex: number,
    setIndex: number,
    value: number
  ) => {
    const updated = [...exercises];
    updated[exerciseIndex].sets[setIndex].weightKg = Math.max(0, value);
    setExercises(updated);
  };

  const updateSetReps = (
    exerciseIndex: number,
    setIndex: number,
    value: number
  ) => {
    const updated = [...exercises];
    updated[exerciseIndex].sets[setIndex].reps = Math.max(0, value);
    setExercises(updated);
  };

  const removeSetFromExercise = (exerciseIndex: number, setIndex: number) => {
    const updated = [...exercises];
    if (updated[exerciseIndex].sets.length <= 1) return;
    updated[exerciseIndex].sets.splice(setIndex, 1);
    updated[exerciseIndex].sets.forEach((s, idx) => {
      s.setNumber = idx + 1;
    });
    setExercises(updated);
  };

  const updateExerciseNotes = (exerciseIndex: number, notes: string) => {
    const updated = [...exercises];
    updated[exerciseIndex].notes = notes;
    setExercises(updated);
  };

  const removeExercise = (exerciseIndex: number) => {
    const updated = exercises.filter((_, idx) => idx !== exerciseIndex);
    setExercises(updated);
  };

  const addCustomExercise = () => {
    if (!newExerciseName.trim()) return;
    const newEx: LoggedExercise = {
      id: 'custom-' + Date.now(),
      name: newExerciseName.trim(),
      category: 'General',
      notes: '',
      sets: [
        { setNumber: 1, weightKg: 20, reps: 15, completed: false },
        { setNumber: 2, weightKg: 20, reps: 15, completed: false },
        { setNumber: 3, weightKg: 20, reps: 15, completed: false },
        { setNumber: 4, weightKg: 20, reps: 15, completed: false },
      ],
    };
    setExercises([...exercises, newEx]);
    setNewExerciseName('');
    setShowAddCustomModal(false);
  };

  // Metrics
  let totalSetsCompleted = 0;
  let totalSetsPlanned = 0;
  let totalVolumeKg = 0;
  let totalRepsCompleted = 0;

  exercises.forEach((ex) => {
    totalSetsPlanned += ex.sets.length;
    ex.sets.forEach((s) => {
      if (s.completed) {
        totalSetsCompleted += 1;
        totalVolumeKg += s.weightKg * s.reps;
        totalRepsCompleted += s.reps;
      }
    });
  });

  const completionRate =
    totalSetsPlanned > 0
      ? Math.round((totalSetsCompleted / totalSetsPlanned) * 100)
      : 0;

  const commitFinishAndSave = () => {
    const dayObj = effectiveDays.find((d) => d.id === selectedDayId) || effectiveDays[0];
    const dayName = dayObj ? dayObj.name : 'Entrenamiento';

    const finalStart = workoutDate ? fromLimaDateTimeLocal(workoutDate) : startTime;
    const calculatedDuration = getElapsedSecondsFromStart(finalStart);
    const durationSec = Math.max(calculatedDuration, 60);
    const finalEnd = new Date(
      new Date(finalStart).getTime() + durationSec * 1000
    ).toISOString();

    const newLog: WorkoutLog = {
      id: 'log-' + Date.now(),
      routineDayId: selectedDayId,
      routineDayName: dayName,
      startTime: finalStart,
      endTime: finalEnd,
      durationSeconds: durationSec,
      notes: workoutNotes.trim(),
      exercises: exercises,
      totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
      totalSetsCompleted,
      totalRepsCompleted,
    };

    addWorkoutLog(newLog);
    saveActiveWorkout(null);

    // Silent background sync to Supabase
    syncLogsToSupabase([newLog]).catch(() => {});

    try {
      confetti({
        particleCount: 100,
        spread: 75,
        origin: { y: 0.6 },
      });
    } catch {
      // ignore
    }

    setPendingAction(null);
    setIsStarted(false);
    setElapsedSeconds(0);
    setWorkoutNotes('');
    setWorkoutDate(toLimaDateTimeLocal(new Date()));
    loadDayTemplate(selectedDayId);
    onWorkoutSaved();
    setActiveTab('historial');
  };

  const handleFinishAndSave = () => {
    if (totalSetsCompleted === 0) {
      setPendingAction({ type: 'save-zero-sets' });
      return;
    }
    commitFinishAndSave();
  };

  const confirmDiscard = () => {
    saveActiveWorkout(null);
    setIsStarted(false);
    setElapsedSeconds(0);
    setWorkoutDate(toLimaDateTimeLocal(new Date()));
    loadDayTemplate(selectedDayId);
    setPendingAction(null);
  };

  const currentDayObj = effectiveDays.find((d) => d.id === selectedDayId) || effectiveDays[0];

  return (
    <div className="pb-48 md:pb-28 pt-2 sm:pt-4 max-w-5xl mx-auto px-3 sm:px-6 w-full max-w-full overflow-x-clip">
      {/* Inline Confirmation Banner (replaces window.confirm for reliable mobile/PWA behavior) */}
      {pendingAction && (
        <div className="mb-4 bg-slate-900 border border-amber-500/40 rounded-2xl p-4 shadow-xl">
          <div className="flex items-start gap-2.5 mb-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p className="text-xs sm:text-sm text-slate-200 font-medium">
              {pendingAction.type === 'discard' &&
                '¿Descartar este entrenamiento en curso? Se perderán las series marcadas hoy.'}
              {pendingAction.type === 'reset-time' &&
                '¿Reiniciar la hora de inicio del entrenamiento a este momento (00:00:00)?'}
              {pendingAction.type === 'switch-day' &&
                '¿Cambiar de día de rutina? Se reiniciarán las series del entrenamiento actual.'}
              {pendingAction.type === 'save-zero-sets' &&
                'No has marcado ninguna serie como completada. ¿Guardar el entrenamiento de todas formas?'}
            </p>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setPendingAction(null)}
              className="px-3.5 min-h-[40px] rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                if (pendingAction.type === 'discard') confirmDiscard();
                else if (pendingAction.type === 'reset-time') confirmResetStartTime();
                else if (pendingAction.type === 'switch-day') {
                  setSelectedDayId(pendingAction.dayId);
                  loadDayTemplate(pendingAction.dayId);
                  setPendingAction(null);
                } else if (pendingAction.type === 'save-zero-sets') {
                  commitFinishAndSave();
                }
              }}
              className={`px-4 min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                pendingAction.type === 'discard'
                  ? 'bg-rose-500 text-white'
                  : 'bg-emerald-400 text-slate-950'
              }`}
            >
              {pendingAction.type === 'discard'
                ? 'Sí, descartar'
                : pendingAction.type === 'save-zero-sets'
                ? 'Guardar igualmente'
                : 'Confirmar'}
            </button>
          </div>
        </div>
      )}

      {/* Top Banner / Day Selector */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 mb-5 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                Control de Entrenamiento
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-xs text-slate-400">
                Lima, Perú (UTC-5)
              </span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold font-display text-white tracking-tight">
              {currentDayObj?.name || 'Entrenamiento'}: {currentDayObj?.subtitle}
            </h1>
          </div>

          {/* Routine Day Switcher Tabs & Quick Finish */}
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <div className="grid grid-cols-3 md:flex items-center gap-1 p-1 bg-slate-950/80 rounded-xl border border-slate-800 w-full md:w-auto">
              {effectiveDays.map((day) => (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => handleDaySelect(day.id)}
                  className={`px-3 min-h-[38px] rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    selectedDayId === day.id
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  {day.name}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleFinishAndSave}
              className="hidden md:flex items-center gap-1.5 px-4 min-h-[40px] rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs shadow-md shadow-emerald-500/20 cursor-pointer transition-all active:scale-95"
              title="Guardar sesión y registrar en el historial"
            >
              <Save className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Finalizar Sesión</span>
            </button>
          </div>
        </div>

        {/* Workout Control Bar: Date & Live Stopwatch */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 sm:mt-6 pt-4 sm:pt-5 border-t border-slate-800/80 items-center">
          {/* Date and time picker (America/Lima) */}
          <div className="flex items-center gap-2.5 bg-slate-950/60 px-3.5 py-2.5 rounded-xl border border-slate-800 text-slate-300">
            <Calendar className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="flex-1 min-w-0">
              <label className="block text-[10px] text-slate-400 font-medium uppercase leading-none mb-1">
                Inicio · Hora de Lima, Perú
              </label>
              <input
                type="datetime-local"
                value={workoutDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setWorkoutDate(val);
                  if (val) {
                    const iso = fromLimaDateTimeLocal(val);
                    setStartTime(iso);
                    setElapsedSeconds(getElapsedSecondsFromStart(iso));
                  }
                }}
                className="bg-transparent text-sm sm:text-xs text-white font-medium focus:outline-none w-full font-mono-nums"
              />
            </div>
          </div>

          {/* Live Total Workout Time (Wall-Clock based) */}
          <div className="flex items-center justify-between bg-slate-950/60 px-3.5 sm:px-4 py-2.5 rounded-xl border border-slate-800">
            <div className="flex items-center gap-3 min-w-0">
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
                <Clock className={`w-4 h-4 ${isStarted ? 'text-emerald-400 animate-pulse' : 'text-slate-400'}`} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="block text-[10px] text-slate-400 font-medium uppercase leading-none truncate">
                    Tiempo Total
                  </span>
                  {isStarted && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                      En vivo
                    </span>
                  )}
                </div>
                <span className="text-xl font-bold font-mono-nums text-white tracking-wider">
                  {formatStopwatch(elapsedSeconds)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isStarted ? (
                <button
                  type="button"
                  onClick={startWorkout}
                  className="flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold transition-all cursor-pointer shadow-sm"
                  title="Iniciar cronómetro de entrenamiento"
                >
                  <Play className="w-3.5 h-3.5 fill-slate-950" />
                  <span>Iniciar</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPendingAction({ type: 'reset-time' })}
                  className="p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Reiniciar hora de inicio a este momento"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Global Progress Indicator */}
        <div className="mt-4 pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center flex-wrap gap-x-3 gap-y-1">
            <span>
              Series: <strong className="text-white font-mono-nums">{totalSetsCompleted}</strong> / {totalSetsPlanned}
            </span>
            <span>·</span>
            <span>
              Vol: <strong className="text-emerald-400 font-mono-nums">{totalVolumeKg.toLocaleString()}</strong> Kg
            </span>
            <span>·</span>
            <span>
              Reps: <strong className="text-white font-mono-nums">{totalRepsCompleted}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-44">
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${completionRate}%` }}
              />
            </div>
            <span className="font-mono-nums text-[11px] text-slate-300 font-medium shrink-0">
              {completionRate}%
            </span>
          </div>
        </div>
      </div>

      {/* Exercise Cards List */}
      <div className="space-y-4">
        {exercises.map((exercise, exerciseIdx) => (
          <div
            key={exercise.id + '-' + exerciseIdx}
            className="bg-slate-900/70 border border-slate-800/90 rounded-2xl p-3.5 sm:p-5 shadow-lg hover:border-slate-700/80 transition-all"
          >
            {/* Exercise Header */}
            <div className="flex items-start justify-between gap-2 mb-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-slate-400 font-mono-nums">
                    #{exerciseIdx + 1}
                  </span>
                  <h2 className="text-base sm:text-lg font-bold text-white tracking-tight leading-snug">
                    {exercise.name}
                  </h2>
                  <span className="text-[11px] text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded">
                    {exercise.category}
                  </span>
                </div>
                {exercise.notes && (
                  <p className="text-xs text-slate-400 mt-1 flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{exercise.notes}</span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => removeExercise(exerciseIdx)}
                className="text-slate-500 hover:text-rose-400 p-2 rounded-lg hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                title="Quitar ejercicio"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {/* Sets Grid (Fits cleanly on mobile 360px+ with zero horizontal scroll) */}
            <div className="space-y-2">
              {/* Column Headers */}
              <div className="grid grid-cols-12 gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] uppercase tracking-wider text-slate-400 font-semibold border-b border-slate-800/80 pb-2 px-1">
                <div className="col-span-1 text-center">#</div>
                <div className="col-span-4 text-center">Peso (Kg)</div>
                <div className="col-span-3 text-center">Reps</div>
                <div className="col-span-3 text-center">Estado</div>
                <div className="col-span-1"></div>
              </div>

              {exercise.sets.map((set, setIdx) => (
                <div
                  key={setIdx}
                  className={`grid grid-cols-12 gap-1.5 sm:gap-2 items-center py-2 px-1 rounded-xl transition-colors ${
                    set.completed
                      ? 'bg-emerald-950/20 text-slate-200'
                      : 'hover:bg-slate-800/30 text-slate-300'
                  }`}
                >
                  {/* Set Number */}
                  <div className="col-span-1 flex justify-center">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 rounded-md font-mono-nums text-xs font-bold ${
                        set.completed
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {set.setNumber}
                    </span>
                  </div>

                  {/* Direct Editable Weight Input (No +/- buttons) */}
                  <div className="col-span-4 flex items-center justify-center">
                    <DecimalWeightInput
                      value={set.weightKg}
                      onChange={(val) => updateSetWeight(exerciseIdx, setIdx, val)}
                      placeholder="0"
                      className="w-full max-w-[96px] px-2 py-2 bg-slate-950/90 border border-slate-700 rounded-xl text-center font-mono-nums text-base sm:text-sm font-semibold text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Direct Editable Reps Input (No +/- buttons) */}
                  <div className="col-span-3 flex items-center justify-center">
                    <DirectRepsInput
                      value={set.reps}
                      min={1}
                      onChange={(val) => updateSetReps(exerciseIdx, setIdx, val)}
                      className="w-full max-w-[84px] px-2 py-2 bg-slate-950/90 border border-slate-700 rounded-xl text-center font-mono-nums text-base sm:text-sm font-semibold text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Complete Check Button */}
                  <div className="col-span-3 flex justify-center">
                    <button
                      type="button"
                      onClick={() => toggleSetCompleted(exerciseIdx, setIdx)}
                      className={`w-full max-w-[92px] inline-flex items-center justify-center gap-1 px-2 min-h-[40px] rounded-xl text-xs font-semibold transition-all cursor-pointer active:scale-95 ${
                        set.completed
                          ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                          : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60'
                      }`}
                    >
                      <Check
                        className={`w-3.5 h-3.5 stroke-[3] shrink-0 ${
                          set.completed ? 'text-slate-950' : 'text-slate-400'
                        }`}
                      />
                      <span>{set.completed ? 'Lista' : 'Ok'}</span>
                    </button>
                  </div>

                  {/* Remove Set */}
                  <div className="col-span-1 flex justify-center">
                    {exercise.sets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSetFromExercise(exerciseIdx, setIdx)}
                        className="text-slate-500 hover:text-rose-400 p-1.5 rounded-lg transition-colors cursor-pointer"
                        title="Eliminar serie"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Exercise Footer: Note input */}
            <div className="mt-3 pt-3 border-t border-slate-800/80">
              <input
                type="text"
                placeholder="Añadir nota de sensaciones (opcional)..."
                value={exercise.notes || ''}
                onChange={(e) => updateExerciseNotes(exerciseIdx, e.target.value)}
                className="bg-slate-950/50 border border-slate-800 focus:border-slate-700 text-xs text-slate-300 px-3 py-2 rounded-lg w-full focus:outline-none placeholder:text-slate-600"
              />
            </div>
          </div>
        ))}

        {/* Add custom exercise to today's workout */}
        <div className="pt-2">
          {showAddCustomModal ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-3">
              <input
                type="text"
                value={newExerciseName}
                onChange={(e) => setNewExerciseName(e.target.value)}
                placeholder="Nombre del nuevo ejercicio (ej. Fondos paralelas, Polea alta)..."
                className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500 w-full"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addCustomExercise();
                }}
              />
              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setShowAddCustomModal(false)}
                  className="px-3.5 min-h-[40px] text-xs font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={addCustomExercise}
                  className="px-4 min-h-[40px] text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-xl shadow-md cursor-pointer"
                >
                  Añadir a la sesión
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowAddCustomModal(true)}
              className="w-full py-3.5 border-2 border-dashed border-slate-800 hover:border-slate-700 rounded-2xl text-slate-400 hover:text-slate-200 text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Añadir otro ejercicio a la sesión de hoy</span>
            </button>
          )}
        </div>

        {/* Session General Notes */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 mt-6">
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
            Notas generales de la sesión
          </label>
          <textarea
            value={workoutNotes}
            onChange={(e) => setWorkoutNotes(e.target.value)}
            rows={2}
            placeholder="¿Cómo te sentiste hoy? (ej. Buena fuerza en prensa, hombros descansados, hidratación adecuada)..."
            className="w-full bg-slate-950/80 border border-slate-800 focus:border-emerald-500 rounded-xl p-3 text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none resize-none"
          />
        </div>
      </div>

      {/* Sticky Bottom Bar for Final Action (Positioned cleanly above mobile nav bar) */}
      <div className="fixed bottom-16 md:bottom-0 left-0 right-0 z-30 p-3 sm:p-4 bg-slate-950/95 border-t border-slate-800/90 backdrop-blur-md shadow-2xl">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3">
          {/* Quick Summary Metadata */}
          <div className="flex items-center gap-3 text-xs text-slate-300 w-full sm:w-auto justify-between sm:justify-start">
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono-nums font-semibold text-white">
                {formatDuration(elapsedSeconds)}
              </span>
            </div>
            <span className="text-slate-700">·</span>
            <div>
              <span className="text-slate-400">Series: </span>
              <span className="font-mono-nums font-semibold text-white">
                {totalSetsCompleted}/{totalSetsPlanned}
              </span>
            </div>
            <span className="text-slate-700">·</span>
            <div>
              <span className="text-slate-400">Vol: </span>
              <span className="font-mono-nums font-bold text-emerald-400">
                {totalVolumeKg.toLocaleString()} Kg
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => setPendingAction({ type: 'discard' })}
              className="px-3.5 min-h-[44px] rounded-xl border border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-rose-400 text-xs font-semibold transition-colors cursor-pointer"
            >
              Descartar
            </button>

            <button
              type="button"
              onClick={handleFinishAndSave}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition-all cursor-pointer"
            >
              <Save className="w-4 h-4 stroke-[2.5]" />
              <span>Finalizar y Guardar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
