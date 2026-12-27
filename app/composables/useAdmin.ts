/**
 * The admin panel's connection to /api/admin: who is signed in, and one function for every request.
 * The session itself is an httpOnly cookie the browser sends by itself; nothing secret is kept in JavaScript.
 */
export interface AdminUser { id: number; email: string; name: string; dealerId: number }

/** What the server said, in words for the person at the panel. */
const MESSAGES: Record<string, string> = {
  WRONG_LOGIN: 'Email-i ose fjalëkalimi nuk është i saktë.',
  TOO_MANY_ATTEMPTS: 'Shumë tentime të gabuara. Provoni përsëri pas 15 minutash.',
  NOT_SIGNED_IN: 'Sesioni ka skaduar. Kyçuni përsëri.',
  IMPORT_BAD_URL: 'Ky nuk është link i një shpalljeje në autoscout24.com, .de ose .at. Hapni shpalljen dhe kopjoni adresën e saj.',
  IMPORT_NOT_FOUND: 'Shpallja nuk u gjet. Ndoshta është hequr, ose faqja ka ndryshuar.',
  IMPORT_REFUSED: 'AutoScout24 e refuzoi kërkesën. Plotësojeni veturën me dorë.',
  IMPORT_UNREACHABLE: 'AutoScout24 nuk u përgjigj. Provoni përsëri pas pak.',
  INVALID_PRICING: 'Numrat nuk janë të saktë: përqindja 0–100, transporti 0–20,000 € pa presje.',
  NO_DATABASE: 'Paneli nuk është i disponueshëm në këtë server (nuk ka bazë të dhënash).',
  NOT_FOUND: 'Kjo veturë nuk u gjet. Ndoshta është fshirë.',
  INVALID_CAR: 'Disa fusha nuk janë të sakta. Shikoni mesazhet te fushat.',
  NOT_A_PHOTO: 'Ky skedar nuk është foto (JPG, PNG ose WebP).',
  TOO_MANY_PHOTOS: 'Kjo veturë e ka arritur numrin më të madh të fotove.',
  TOO_LARGE: 'Skedari është shumë i madh (më së shumti 20 MB).',
  FOREIGN_REQUEST: 'Kërkesa u refuzua. Rifreskoni faqen dhe provoni përsëri.',
}

export interface AdminError { status: number; code: string; message: string; fields: Record<string, string> }

/** Any failed request → one shape: a message to show and, for a refused car, the message of each field. */
export function adminError(err: unknown): AdminError {
  const e = err as { statusCode?: number; statusMessage?: string; data?: { statusMessage?: string; data?: { errors?: Record<string, string> } } }
  const code = e?.data?.statusMessage ?? e?.statusMessage ?? ''
  return {
    status: e?.statusCode ?? 0,
    code,
    message: MESSAGES[code] ?? (e?.statusCode ? 'Diçka shkoi keq në server. Provoni përsëri.' : 'Nuk ka lidhje me serverin. Kontrolloni internetin dhe provoni përsëri.'),
    fields: e?.data?.data?.errors ?? {},
  }
}

export function useAdmin() {
  /** undefined = not asked yet, null = nobody is signed in. */
  const user = useState<AdminUser | null | undefined>('admin-user', () => undefined)
  const available = useState('admin-available', () => true)

  /** Asks the server who is signed in (once per page load unless `again`). */
  async function load(again = false): Promise<AdminUser | null> {
    if (user.value !== undefined && !again) return user.value
    try {
      const me = await $fetch<{ user: AdminUser | null; available: boolean }>('/api/admin/me')
      user.value = me.user
      available.value = me.available
    } catch {
      user.value = null
    }
    return user.value ?? null
  }

  /** A request to /api/admin. A session that ended sends the person to the sign-in page. */
  async function api<T>(path: string, options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: Record<string, unknown> | FormData } = {}): Promise<T> {
    try {
      return await $fetch<T>(`/api/admin${path}`, options)
    } catch (err) {
      if (adminError(err).status === 401 && path !== '/login') {
        user.value = null
        await navigateTo('/admin/login')
      }
      throw err
    }
  }

  async function signIn(email: string, password: string) {
    const res = await api<{ user: AdminUser }>('/login', { method: 'POST', body: { email, password } })
    user.value = res.user
  }
  async function signOut() {
    await api('/logout', { method: 'POST' }).catch(() => {})
    user.value = null
    await navigateTo('/admin/login')
  }
  return { user, available, load, api, signIn, signOut }
}
