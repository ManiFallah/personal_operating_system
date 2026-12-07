import 'express-session';
declare module 'express-session' {
  interface SessionData { userId?: string; csrfToken?: string; authVersion?: number; originalAuthVersion?: number; role?: 'owner' | 'editor'; originalUserId?: string; originalRole?: 'owner' | 'editor'; impersonatingUserId?: string }
}
