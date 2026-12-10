import { WorkoutLog } from '../types/gym';

export const LIMA_TIMEZONE = 'America/Lima';
export const LIMA_UTC_OFFSET = '-05:00'; // Perú mantiene UTC-5 todo el año (sin horario de verano)

export interface LimaDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
}

export function getLimaDateParts(dateInput: Date | string = new Date()): LimaDateParts {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const safeDate = isNaN(d.getTime()) ? new Date() : d;

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: LIMA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(safeDate);
  const getPart = (type: string) => {
    const found = parts.find((p) => p.type === type)?.value || '0';
    return parseInt(found, 10);
  };

  return {
    year: getPart('year'),
    month: getPart('month'),
    day: getPart('day'),
    hour: getPart('hour') === 24 ? 0 : getPart('hour'),
    minute: getPart('minute'),
    second: getPart('second'),
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Returns YYYY-MM-DD in America/Lima timezone
 */
export function getLimaDateKey(dateInput: Date | string = new Date()): string {
  const p = getLimaDateParts(dateInput);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/**
 * Returns HH:mm (24h) in America/Lima timezone
 */
export function getLimaTime24(dateInput: Date | string = new Date()): string {
  const p = getLimaDateParts(dateInput);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/**
 * Formats a Date or ISO string into YYYY-MM-DDTHH:mm in America/Lima for <input type="datetime-local">
 */
export function toLimaDateTimeLocal(dateInput: Date | string = new Date()): string {
  const p = getLimaDateParts(dateInput);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}`;
}

/**
 * Converts a YYYY-MM-DDTHH:mm value entered in Lima local time into an ISO UTC string
 */
export function fromLimaDateTimeLocal(localDateTimeStr: string): string {
  if (!localDateTimeStr) return new Date().toISOString();
  const normalized = localDateTimeStr.length === 16 ? `${localDateTimeStr}:00` : localDateTimeStr;
  const parsed = new Date(`${normalized}${LIMA_UTC_OFFSET}`);
  if (isNaN(parsed.getTime())) {
    const fallback = new Date(localDateTimeStr);
    return isNaN(fallback.getTime()) ? new Date().toISOString() : fallback.toISOString();
  }
  return parsed.toISOString();
}

/**
 * Creates a Date representing 00:00:00.000 or 23:59:59.999 in America/Lima for a given Y/M/D
 */
export function createLimaDate(
  year: number,
  month: number, // 1-12
  day: number,
  endOfDay = false
): Date {
  // Normalize overflow/underflow days cleanly via UTC calendar math
  const utcNorm = new Date(Date.UTC(year, month - 1, day));
  const y = utcNorm.getUTCFullYear();
  const m = utcNorm.getUTCMonth() + 1;
  const d = utcNorm.getUTCDate();
  const timePart = endOfDay ? '23:59:59.999' : '00:00:00.000';
  return new Date(`${y}-${pad2(m)}-${pad2(d)}T${timePart}${LIMA_UTC_OFFSET}`);
}

export function addLimaDays(date: Date, deltaDays: number, endOfDay = false): Date {
  const p = getLimaDateParts(date);
  return createLimaDate(p.year, p.month, p.day + deltaDays, endOfDay);
}

/**
 * Returns day of week in Lima: 0 = Sunday, 1 = Monday ... 6 = Saturday
 */
export function getLimaDayOfWeek(dateInput: Date | string = new Date()): number {
  const p = getLimaDateParts(dateInput);
  return new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
}

export function formatDuration(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '0 min';
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  if (mins > 0) {
    return `${mins}m ${secs > 0 ? `${secs}s` : ''}`.trim();
  }
  return `${secs}s`;
}

export function formatStopwatch(seconds: number): string {
  if (isNaN(seconds) || seconds < 0) return '00:00:00';
  const totalSec = Math.floor(seconds);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function formatDateSpanish(dateString: string): string {
  try {
    const d = new Date(dateString);
    return d.toLocaleDateString('es-PE', {
      timeZone: LIMA_TIMEZONE,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}

export function formatTimeSpanish(dateString: string): string {
  try {
    const d = new Date(dateString);
    return d.toLocaleTimeString('es-PE', {
      timeZone: LIMA_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

// Get the Monday 00:00:00 America/Lima of a given date's week
export function getStartOfWeek(d: Date): Date {
  const p = getLimaDateParts(d);
  const day = getLimaDayOfWeek(d); // 0 = Sun, 1 = Mon...
  const diff = (day === 0 ? -6 : 1) - day;
  return createLimaDate(p.year, p.month, p.day + diff, false);
}

export function getEndOfWeek(startOfWeek: Date): Date {
  return addLimaDays(startOfWeek, 6, true);
}

export function getStartOfMonth(d: Date): Date {
  const p = getLimaDateParts(d);
  return createLimaDate(p.year, p.month, 1, false);
}

export function getEndOfMonth(d: Date): Date {
  const p = getLimaDateParts(d);
  const lastDay = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
  return createLimaDate(p.year, p.month, lastDay, true);
}

export interface DayStats {
  dayName: string; // 'Lun', 'Mar', 'Mié', etc.
  dateString: string; // YYYY-MM-DD (Lima)
  workouts: WorkoutLog[];
  totalDurationMinutes: number;
  totalVolumeKg: number;
}

export interface WeeklyStats {
  weekStart: Date;
  weekEnd: Date;
  weekLabel: string;
  totalSessions: number;
  totalDurationSeconds: number;
  totalVolumeKg: number;
  totalSets: number;
  totalReps: number;
  workouts: WorkoutLog[];
  days: DayStats[];
}

export function computeWeeklySummary(logs: WorkoutLog[], referenceDate: Date): WeeklyStats {
  const weekStart = getStartOfWeek(referenceDate);
  const weekEnd = getEndOfWeek(weekStart);

  const weekLogs = logs.filter((log) => {
    const logDate = new Date(log.startTime);
    return logDate >= weekStart && logDate <= weekEnd;
  });

  const dayNames = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const days: DayStats[] = [];

  for (let i = 0; i < 7; i++) {
    const currentDayDate = addLimaDays(weekStart, i, false);
    const dateStr = getLimaDateKey(currentDayDate);

    const dayWorkouts = weekLogs.filter((log) => {
      return getLimaDateKey(log.startTime) === dateStr;
    });

    const dayDurationMin = Math.round(
      dayWorkouts.reduce((acc, curr) => acc + curr.durationSeconds, 0) / 60
    );
    const dayVolume = dayWorkouts.reduce((acc, curr) => acc + curr.totalVolumeKg, 0);

    days.push({
      dayName: dayNames[i],
      dateString: dateStr,
      workouts: dayWorkouts,
      totalDurationMinutes: dayDurationMin,
      totalVolumeKg: dayVolume,
    });
  }

  const totalSessions = weekLogs.length;
  const totalDurationSeconds = weekLogs.reduce((acc, curr) => acc + curr.durationSeconds, 0);
  const totalVolumeKg = weekLogs.reduce((acc, curr) => acc + curr.totalVolumeKg, 0);
  const totalSets = weekLogs.reduce((acc, curr) => acc + curr.totalSetsCompleted, 0);
  const totalReps = weekLogs.reduce((acc, curr) => acc + curr.totalRepsCompleted, 0);

  const startFormatted = weekStart.toLocaleDateString('es-PE', {
    timeZone: LIMA_TIMEZONE,
    day: 'numeric',
    month: 'short',
  });
  const endFormatted = weekEnd.toLocaleDateString('es-PE', {
    timeZone: LIMA_TIMEZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const weekLabel = `${startFormatted} – ${endFormatted}`;

  return {
    weekStart,
    weekEnd,
    weekLabel,
    totalSessions,
    totalDurationSeconds,
    totalVolumeKg,
    totalSets,
    totalReps,
    workouts: weekLogs,
    days,
  };
}

export interface MonthlyWeekItem {
  weekNum: number;
  label: string;
  totalDurationMinutes: number;
  totalVolumeKg: number;
  sessionCount: number;
}

export interface MonthlyStats {
  monthDate: Date;
  monthName: string;
  monthIndex: number; // 0-11 in Lima
  year: number;
  totalSessions: number;
  totalDurationSeconds: number;
  totalVolumeKg: number;
  totalSets: number;
  totalReps: number;
  averageDurationMinutes: number;
  dayDistribution: { [key: string]: number }; // 'Día 1': 4, 'Día 2': 3
  workouts: WorkoutLog[];
  weeks: MonthlyWeekItem[];
}

export function computeMonthlySummary(logs: WorkoutLog[], referenceDate: Date): MonthlyStats {
  const start = getStartOfMonth(referenceDate);
  const end = getEndOfMonth(referenceDate);
  const startParts = getLimaDateParts(start);
  const endParts = getLimaDateParts(end);

  const monthLogs = logs.filter((log) => {
    const logDate = new Date(log.startTime);
    return logDate >= start && logDate <= end;
  });

  const totalSessions = monthLogs.length;
  const totalDurationSeconds = monthLogs.reduce((acc, curr) => acc + curr.durationSeconds, 0);
  const totalVolumeKg = monthLogs.reduce((acc, curr) => acc + curr.totalVolumeKg, 0);
  const totalSets = monthLogs.reduce((acc, curr) => acc + curr.totalSetsCompleted, 0);
  const totalReps = monthLogs.reduce((acc, curr) => acc + curr.totalRepsCompleted, 0);
  const averageDurationMinutes = totalSessions > 0 ? Math.round(totalDurationSeconds / totalSessions / 60) : 0;

  const dayDistribution: { [key: string]: number } = {
    'Día 1': 0,
    'Día 2': 0,
    'Día 3': 0,
    'Otro': 0,
  };

  monthLogs.forEach((l) => {
    if (l.routineDayName.includes('1')) dayDistribution['Día 1']++;
    else if (l.routineDayName.includes('2')) dayDistribution['Día 2']++;
    else if (l.routineDayName.includes('3')) dayDistribution['Día 3']++;
    else dayDistribution['Otro']++;
  });

  // Calculate 4-5 weeks of the month in Lima time
  const weeks: MonthlyWeekItem[] = [];
  const daysInMonth = endParts.day;
  const weekChunkSize = 7;
  let weekIndex = 1;

  for (let d = 1; d <= daysInMonth; d += weekChunkSize) {
    const endD = Math.min(d + weekChunkSize - 1, daysInMonth);
    const chunkStart = createLimaDate(startParts.year, startParts.month, d, false);
    const chunkEnd = createLimaDate(startParts.year, startParts.month, endD, true);

    const chunkLogs = monthLogs.filter((l) => {
      const dt = new Date(l.startTime);
      return dt >= chunkStart && dt <= chunkEnd;
    });

    const durationMin = Math.round(chunkLogs.reduce((a, b) => a + b.durationSeconds, 0) / 60);
    const volume = chunkLogs.reduce((a, b) => a + b.totalVolumeKg, 0);

    weeks.push({
      weekNum: weekIndex,
      label: `Sem ${weekIndex} (${d}-${endD})`,
      totalDurationMinutes: durationMin,
      totalVolumeKg: volume,
      sessionCount: chunkLogs.length,
    });
    weekIndex++;
  }

  const monthName = start.toLocaleDateString('es-PE', {
    timeZone: LIMA_TIMEZONE,
    month: 'long',
  });
  const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);

  return {
    monthDate: start,
    monthName: capitalizedMonth,
    monthIndex: startParts.month - 1,
    year: startParts.year,
    totalSessions,
    totalDurationSeconds,
    totalVolumeKg,
    totalSets,
    totalReps,
    averageDurationMinutes,
    dayDistribution,
    workouts: monthLogs,
    weeks,
  };
}

export interface ExerciseProgressionPoint {
  date: string;
  workoutName: string;
  maxWeightKg: number;
  totalVolumeKg: number;
  setsCount: number;
  totalReps: number;
}

export interface WeeklyVolumeEvolutionPoint {
  weekKey: string;
  weekStart: string;
  weekEnd: string;
  label: string;
  shortRange: string;
  fullLabel: string;
  volumeKg: number;
  volumeTons: number;
  sessionsCount: number;
  setsCount: number;
  repsCount: number;
  durationMinutes: number;
  avgVolumePerSession: number;
  isCurrentWeek: boolean;
}

export function computeWeeklyVolumeEvolution(
  logs: WorkoutLog[],
  numberOfWeeks: number | 'all' = 8,
  referenceDate: Date = new Date()
): {
  data: WeeklyVolumeEvolutionPoint[];
  maxVolumeKg: number;
  avgWeeklyVolumeKg: number;
  totalVolumeKg: number;
  totalSessions: number;
  percentageChangeLastWeek: number | null;
  bestWeek: WeeklyVolumeEvolutionPoint | null;
} {
  const now = new Date(referenceDate);
  const currentWeekMonday = getStartOfWeek(now);

  let weeksCount = typeof numberOfWeeks === 'number' ? numberOfWeeks : 8;
  if (numberOfWeeks === 'all' && logs.length > 0) {
    const oldestTimestamp = Math.min(...logs.map((l) => new Date(l.startTime).getTime()));
    const oldestMonday = getStartOfWeek(new Date(oldestTimestamp));
    const diffWeeks = Math.ceil(
      (currentWeekMonday.getTime() - oldestMonday.getTime()) / (7 * 24 * 60 * 60 * 1000)
    ) + 1;
    weeksCount = Math.max(4, Math.min(52, diffWeeks));
  }

  const result: WeeklyVolumeEvolutionPoint[] = [];

  for (let i = weeksCount - 1; i >= 0; i--) {
    const wStart = addLimaDays(currentWeekMonday, -i * 7, false);
    const wEnd = addLimaDays(wStart, 6, true);

    const weekWorkouts = logs.filter((log) => {
      const logDate = new Date(log.startTime);
      return logDate >= wStart && logDate <= wEnd;
    });

    const volumeKg = weekWorkouts.reduce((sum, w) => sum + (w.totalVolumeKg || 0), 0);
    const setsCount = weekWorkouts.reduce((sum, w) => sum + (w.totalSetsCompleted || 0), 0);
    const repsCount = weekWorkouts.reduce((sum, w) => sum + (w.totalRepsCompleted || 0), 0);
    const durationMinutes = Math.round(
      weekWorkouts.reduce((sum, w) => sum + (w.durationSeconds || 0), 0) / 60
    );
    const sessionsCount = weekWorkouts.length;
    const avgVolumePerSession = sessionsCount > 0 ? Math.round(volumeKg / sessionsCount) : 0;

    const startParts = getLimaDateParts(wStart);
    const endParts = getLimaDateParts(wEnd);
    const startMonth = wStart.toLocaleDateString('es-PE', {
      timeZone: LIMA_TIMEZONE,
      month: 'short',
    });
    const endMonth = wEnd.toLocaleDateString('es-PE', {
      timeZone: LIMA_TIMEZONE,
      month: 'short',
    });

    const label = `${startParts.day} ${startMonth}`;
    const shortRange =
      startMonth === endMonth
        ? `${startParts.day} - ${endParts.day} ${startMonth}`
        : `${startParts.day} ${startMonth} - ${endParts.day} ${endMonth}`;

    const isCurrentWeek = i === 0;
    const wStartKey = getLimaDateKey(wStart);
    const wEndKey = getLimaDateKey(wEnd);

    result.push({
      weekKey: wStartKey,
      weekStart: wStartKey,
      weekEnd: wEndKey,
      label,
      shortRange,
      fullLabel: `Semana ${shortRange}`,
      volumeKg: Math.round(volumeKg * 10) / 10,
      volumeTons: Math.round((volumeKg / 1000) * 10) / 10,
      sessionsCount,
      setsCount,
      repsCount,
      durationMinutes,
      avgVolumePerSession,
      isCurrentWeek,
    });
  }

  const maxVolumeKg = Math.max(...result.map((r) => r.volumeKg), 0);
  const totalVolumeKg = result.reduce((sum, r) => sum + r.volumeKg, 0);
  const totalSessions = result.reduce((sum, r) => sum + r.sessionsCount, 0);

  const activeWeeks = result.filter((r) => r.volumeKg > 0);
  const avgWeeklyVolumeKg =
    activeWeeks.length > 0 ? Math.round(totalVolumeKg / activeWeeks.length) : 0;

  let percentageChangeLastWeek: number | null = null;
  if (result.length >= 2) {
    const currentWeekVol = result[result.length - 1].volumeKg;
    const prevWeekVol = result[result.length - 2].volumeKg;
    if (prevWeekVol > 0) {
      percentageChangeLastWeek = Math.round(((currentWeekVol - prevWeekVol) / prevWeekVol) * 100);
    } else if (currentWeekVol > 0) {
      percentageChangeLastWeek = 100;
    }
  }

  let bestWeek: WeeklyVolumeEvolutionPoint | null = null;
  if (result.length > 0 && maxVolumeKg > 0) {
    bestWeek = [...result].sort((a, b) => b.volumeKg - a.volumeKg)[0];
  }

  return {
    data: result,
    maxVolumeKg,
    avgWeeklyVolumeKg,
    totalVolumeKg,
    totalSessions,
    percentageChangeLastWeek,
    bestWeek,
  };
}

export function getExerciseProgression(logs: WorkoutLog[], exerciseName: string): ExerciseProgressionPoint[] {
  const points: ExerciseProgressionPoint[] = [];

  const sorted = [...logs].sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  sorted.forEach((log) => {
    const ex = log.exercises.find((e) => e.name.toLowerCase().trim() === exerciseName.toLowerCase().trim());
    if (ex && ex.sets.some((s) => s.completed)) {
      const completedSets = ex.sets.filter((s) => s.completed);
      const maxWeight = Math.max(...completedSets.map((s) => s.weightKg), 0);
      const vol = completedSets.reduce((sum, s) => sum + s.weightKg * s.reps, 0);
      const totalReps = completedSets.reduce((sum, s) => sum + s.reps, 0);

      points.push({
        date: formatDateSpanish(log.startTime),
        workoutName: log.routineDayName,
        maxWeightKg: maxWeight,
        totalVolumeKg: vol,
        setsCount: completedSets.length,
        totalReps,
      });
    }
  });

  return points;
}
