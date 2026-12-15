export function startOfDay(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function startOfWeek(date: Date = new Date()): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday
  const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as start
  d.setDate(diff);
  return startOfDay(d);
}

export function endOfWeek(date: Date = new Date()): Date {
  const d = startOfWeek(date);
  d.setDate(d.getDate() + 6);
  return endOfDay(d);
}

export function isToday(date: Date): boolean {
  const today = startOfDay();
  const check = startOfDay(date);
  return today.getTime() === check.getTime();
}

export function isThisWeek(date: Date): boolean {
  const weekStart = startOfWeek();
  const weekEnd = endOfWeek();
  const check = new Date(date);
  return check >= weekStart && check <= weekEnd;
}

export function startOfMonth(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setDate(1);
  return startOfDay(d);
}

export function endOfMonth(date: Date = new Date()): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + 1, 0);
  return endOfDay(d);
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function isSameMonth(date1: Date, date2: Date): boolean {
  return date1.getMonth() === date2.getMonth() && date1.getFullYear() === date2.getFullYear();
}

export function daysBetween(date1: Date, date2: Date): number {
  const d1 = startOfDay(date1);
  const d2 = startOfDay(date2);
  const diffTime = Math.abs(d2.getTime() - d1.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function getStreak(completionDates: number[]): { current: number; longest: number } {
  if (completionDates.length === 0) return { current: 0, longest: 0 };
  
  const sorted = [...completionDates].sort((a, b) => b - a); // Most recent first
  const today = startOfDay().getTime();
  const yesterday = today - 86400000;
  
  let current = 0;
  let longest = 0;
  let tempStreak = 0;
  let lastDate: number | null = null;
  
  for (const timestamp of sorted) {
    const date = startOfDay(new Date(timestamp)).getTime();
    
    if (lastDate === null) {
      // First (most recent) completion
      if (date === today || date === yesterday) {
        current = 1;
        tempStreak = 1;
      } else {
        current = 0;
        tempStreak = 0;
      }
    } else {
      const diff = (lastDate - date) / 86400000;
      if (diff === 1) {
        tempStreak++;
        if (date === today || date === yesterday) {
          current = tempStreak;
        }
      } else {
        longest = Math.max(longest, tempStreak);
        tempStreak = 1;
        if (date === today || date === yesterday) {
          current = 1;
        } else {
          current = 0;
        }
      }
    }
    lastDate = date;
  }
  
  longest = Math.max(longest, tempStreak);
  
  return { current, longest };
}

export function getCompletionsThisWeek(completionDates: number[]): number {
  const weekStart = startOfWeek().getTime();
  const weekEnd = endOfWeek().getTime();
  return completionDates.filter(d => d >= weekStart && d <= weekEnd).length;
}

export function getCompletionsToday(completionDates: number[]): number {
  const todayStart = startOfDay().getTime();
  const todayEnd = endOfDay().getTime();
  return completionDates.filter(d => d >= todayStart && d <= todayEnd).length;
}

export function formatTimeAgo(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return 'Just now';
}

export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}