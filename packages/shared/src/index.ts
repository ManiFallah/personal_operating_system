import { z } from 'zod';
export const locales = ['fa-IR', 'en-US'] as const;
export type Locale = typeof locales[number];
export type Direction = 'rtl' | 'ltr';
export const taskStatuses = ['inbox', 'planned', 'in_progress', 'blocked', 'done', 'archived'] as const;
export const taskPriorities = ['low', 'medium', 'high', 'critical'] as const;
export type TaskStatus = typeof taskStatuses[number];
export type TaskPriority = typeof taskPriorities[number];
export type GoalStatus = 'draft' | 'active' | 'paused' | 'completed' | 'archived';
export type GoalHorizon = 'someday' | 'quarter' | 'month' | 'week' | 'day';
export const localizedSchema = z.object({ 'fa-IR': z.string().trim().max(2000), 'en-US': z.string().trim().max(2000) }).refine(value => Boolean(value['fa-IR'] || value['en-US']), 'Enter a title in at least one language.');
export type LocalizedText = z.infer<typeof localizedSchema>;
const optionalDate = z.string().datetime().nullable().optional();
const optionalId = z.string().min(1).nullable().optional();
export const taskInputSchema = z.object({
  title: localizedSchema, description: z.string().max(10000).default(''), reason: z.string().max(2000).default(''),
  status: z.enum(taskStatuses).default('inbox'), priority: z.enum(taskPriorities).default('medium'),
  areaId: optionalId, goalId: optionalId, deadline: optionalDate, scheduledStartAt: optionalDate, scheduledEndAt: optionalDate,
  estimatedMinutes: z.number().int().min(1).max(10080).nullable().optional(),
}).refine(value => (!value.scheduledStartAt && !value.scheduledEndAt) || (Boolean(value.scheduledStartAt && value.scheduledEndAt) && Date.parse(value.scheduledEndAt!) > Date.parse(value.scheduledStartAt!)), { message: 'The end of a schedule must follow its start.', path: ['scheduledEndAt'] });
export const goalInputSchema = z.object({
  title: localizedSchema, description: z.string().max(10000).default(''),
  status: z.enum(['draft', 'active', 'paused', 'completed', 'archived']).default('active'),
  horizon: z.enum(['someday', 'quarter', 'month', 'week', 'day']).default('month'),
  parentId: optionalId, areaId: optionalId, targetDate: optionalDate, nextActionId: optionalId,
});
export const areaInputSchema = z.object({ name: localizedSchema, color: z.string().regex(/^#[0-9a-fA-F]{6}$/), archived: z.boolean().default(false) });
export const preferencesSchema = z.object({
  locale: z.enum(locales), direction: z.enum(['rtl', 'ltr']), timeZone: z.string().max(80).refine(value => { try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; } }, 'Invalid time zone'),
  calendar: z.enum(['persian', 'gregorian']), weekStartsOn: z.union([z.literal(0), z.literal(1), z.literal(6)]), reducedMotion: z.boolean(),
});
export type TaskInput = z.infer<typeof taskInputSchema>;
export type GoalInput = z.infer<typeof goalInputSchema>;
export type AreaInput = z.infer<typeof areaInputSchema>;
export type UserPreferences = z.infer<typeof preferencesSchema>;
export const defaultPreferences: UserPreferences = { locale: 'fa-IR', direction: 'rtl', timeZone: 'Asia/Tehran', calendar: 'persian', weekStartsOn: 6, reducedMotion: false };
export interface Area { id: string; name: LocalizedText; color: string; archived: boolean }
export interface Task extends TaskInput { id: string; createdAt: string; updatedAt: string; completedAt: string | null }
export interface Goal extends GoalInput { id: string; progress: number; completedTasks: number; totalTasks: number; needsPlanning: boolean }
export type UserRole = 'owner' | 'editor';
export type UserStatus = 'active' | 'disabled';
export interface User { id: string; email: string; name: string; role: UserRole; status: UserStatus; mustChangePassword: boolean; lastLoginAt?: string | null; impersonating?: boolean }
export interface AdminUser extends User { createdAt: string }
export interface Workspace { tasks: Task[]; goals: Goal[]; areas: Area[]; preferences: UserPreferences }
export const getText = (text: LocalizedText, locale: Locale): string => text[locale] || text[locale === 'fa-IR' ? 'en-US' : 'fa-IR'];
