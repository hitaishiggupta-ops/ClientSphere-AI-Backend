const { z } = require('zod');

const optionalDateStr = z.string().datetime().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional().nullable();

// Auth
const registerSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  timezone: z.string().min(1).max(64).optional(),
  phone: z.string().max(40).optional().nullable(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(20),
  newPassword: z.string().min(8).max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

// Clients
const createClientSchema = z.object({
  companyName: z.string().trim().min(1).max(180),
  country: z.string().trim().min(1).max(80),
  countryCode: z.string().trim().min(2).max(8),
  timezone: z.string().trim().min(1).max(64).default('UTC'),
  industry: z.string().max(100).optional().nullable(),
  tier: z.enum(['enterprise', 'growth', 'starter']).optional(),
  status: z.enum(['active', 'onboarding', 'at_risk', 'churned', 'inactive']).optional(),
  email: z.string().email().optional().nullable(),
  phone: z.string().max(40).optional().nullable(),
  currency: z.string().max(10).optional(),
  mrr: z.coerce.number().min(0).optional(),
  ownerId: z.coerce.number().int().positive().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const updateClientSchema = createClientSchema.partial();

// Contacts
const createContactSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(150),
  email: z.string().trim().email(),
  phone: z.string().max(40).optional().nullable(),
  designation: z.string().max(120).optional().nullable(),
  timezone: z.string().max(64).optional().nullable(),
  isPrimary: z.boolean().optional(),
});

const updateContactSchema = createContactSchema.partial();
const createClientContactSchema = createContactSchema.omit({ clientId: true });

const snoozeAlertSchema = z.object({
  hours: z.coerce.number().int().min(1).max(720).default(24),
});

// Projects & Milestones
const createProjectSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  managerId: z.coerce.number().int().positive().optional().nullable(),
  name: z.string().trim().min(1).max(180),
  description: z.string().optional().nullable(),
  status: z.enum(['planning', 'active', 'on_hold', 'completed', 'cancelled']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  budget: z.coerce.number().min(0).optional(),
  progress: z.coerce.number().int().min(0).max(100).optional(),
  startDate: optionalDateStr,
  dueDate: optionalDateStr,
});

const updateProjectSchema = createProjectSchema.partial();

const createMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().optional().nullable(),
  status: z.enum(['pending', 'in_progress', 'completed', 'delayed']).optional(),
  dueDate: optionalDateStr,
  weight: z.coerce.number().int().min(1).max(100).optional(),
});

const updateMilestoneSchema = createMilestoneSchema.partial();

// Interactions
const createInteractionSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  contactId: z.coerce.number().int().positive().optional().nullable(),
  channel: z.enum(['email', 'call', 'meeting', 'slack', 'whatsapp', 'note']).optional(),
  subject: z.string().trim().min(1).max(220),
  summary: z.string().trim().min(1),
  occurredAt: optionalDateStr,
});

const updateInteractionSchema = createInteractionSchema.partial();

// Promises
const createPromiseSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  ownerId: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(1).max(220),
  description: z.string().optional().nullable(),
  dueDateUtc: z.string().min(1),
  status: z.enum(['open', 'fulfilled', 'overdue', 'cancelled']).optional(),
});

const updatePromiseSchema = createPromiseSchema.partial();

// Scheduler & Meetings
const slotFinderSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  managerTimezone: z.string().min(1).max(64).optional(),
  daysAhead: z.coerce.number().int().min(1).max(30).optional(),
});

const createMeetingSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  title: z.string().trim().min(1).max(200),
  agenda: z.string().optional().nullable(),
  meetingLink: z.string().max(400).optional().nullable(),
  timezone: z.string().max(64).optional(),
  startTimeUtc: z.string().min(1),
  endTimeUtc: z.string().min(1),
  status: z.enum(['scheduled', 'completed', 'cancelled', 'no_show']).optional(),
});

const updateMeetingSchema = createMeetingSchema.partial();

// Issues & Comments
const createIssueSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  assigneeId: z.coerce.number().int().positive().optional().nullable(),
  title: z.string().trim().min(1).max(220),
  description: z.string().trim().min(1),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
});

const updateIssueSchema = z.object({
  assigneeId: z.coerce.number().int().positive().optional().nullable(),
  title: z.string().trim().min(1).max(220).optional(),
  description: z.string().trim().min(1).optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  status: z.enum(['open', 'in_progress', 'waiting_client', 'resolved', 'closed']).optional(),
});

const createIssueCommentSchema = z.object({
  body: z.string().trim().min(1),
  isInternal: z.boolean().optional(),
});

// Invoices
const createInvoiceSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  projectId: z.coerce.number().int().positive().optional().nullable(),
  currency: z.string().max(10).optional(),
  amount: z.coerce.number().positive(),
  dueDate: z.string().min(1),
  status: z.enum(['draft', 'sent', 'partial', 'paid', 'overdue', 'void']).optional(),
  notes: z.string().optional().nullable(),
});

const updateInvoiceSchema = createInvoiceSchema.partial();

const payInvoiceSchema = z.object({
  amount: z.coerce.number().positive().optional(),
});

// AI
const aiEmailDraftSchema = z.object({
  clientId: z.coerce.number().int().positive(),
  purpose: z.string().max(200).optional(),
  tone: z.string().max(50).optional(),
});

const aiAskSchema = z.object({
  question: z.string().trim().min(2).max(1000),
});

// Admin
const createUserSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  role: z.enum(['admin', 'manager', 'client']),
  clientId: z.coerce.number().int().positive().optional().nullable(),
  timezone: z.string().max(64).optional(),
  phone: z.string().max(40).optional().nullable(),
});

const updateUserSchema = createUserSchema.omit({ password: true }).partial().extend({
  isActive: z.boolean().optional(),
});

const updateSettingSchema = z.object({
  value: z.union([z.string(), z.number(), z.boolean()]),
  description: z.string().max(300).optional(),
});

const createHolidaySchema = z.object({
  countryCode: z.string().trim().min(2).max(8),
  countryName: z.string().trim().min(1).max(80),
  timezone: z.string().min(1).max(64).optional(),
  name: z.string().trim().min(1).max(160),
  holidayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  isNational: z.boolean().optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  snoozeAlertSchema,
  createClientContactSchema,
  createClientSchema,
  updateClientSchema,
  createContactSchema,
  updateContactSchema,
  createProjectSchema,
  updateProjectSchema,
  createMilestoneSchema,
  updateMilestoneSchema,
  createInteractionSchema,
  updateInteractionSchema,
  createPromiseSchema,
  updatePromiseSchema,
  slotFinderSchema,
  createMeetingSchema,
  updateMeetingSchema,
  createIssueSchema,
  updateIssueSchema,
  createIssueCommentSchema,
  createInvoiceSchema,
  updateInvoiceSchema,
  payInvoiceSchema,
  aiEmailDraftSchema,
  aiAskSchema,
  createUserSchema,
  updateUserSchema,
  updateSettingSchema,
  createHolidaySchema,
};
