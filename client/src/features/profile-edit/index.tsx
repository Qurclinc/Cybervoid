import { useRef, useState } from 'react'
import { isApiError, LIMITS, usersApi, MessagePrivacy, StatusPrivacy, type UserUpdate } from '@/shared/api'
import { useSession } from '@/entities/session'
import { UserAvatar } from '@/entities/user'
import { Button, Icon, Input, Textarea, useToast } from '@/shared/ui'
import { errorText, navigate } from '@/shared/lib'

/** Смена аватара: клик по аватару или кнопке, проверка типа и размера до отправки (Figma: Настройки — Аватар) */
export function AvatarEditor() {
  const { user, setUser } = useSession()
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const pick = () => input.current?.click()
  const onFile = async (file: File | undefined) => {
    if (!file) return
    if (!(LIMITS.file.avatarTypes as readonly string[]).includes(file.type)) return toast('error', 'Неподходящий формат', 'Подойдут JPG, PNG, GIF или WebP')
    if (file.size > LIMITS.file.avatarMaxBytes) return toast('error', 'Файл слишком большой', 'Максимум 5 МБ')
    setBusy(true)
    try {
      setUser(await usersApi.uploadAvatar(file))
      toast('success', 'Аватар обновлён')
    } catch (e) {
      toast('error', 'Не удалось загрузить', errorText(e))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  if (!user) return null
  return (
    <div className="flex items-center gap-5">
      <button type="button" onClick={pick} className="group/av relative size-28 shrink-0 rounded-full" aria-label="Сменить аватар">
        <UserAvatar user={user} size="xl" />
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-full bg-bg-void/55 text-fg-default opacity-0 transition-opacity group-hover/av:opacity-100">
          <Icon name={busy ? 'loader-circle' : 'camera'} size={22} className={busy ? 'animate-spin' : undefined} />
          <span className="text-caption font-medium">Сменить</span>
        </span>
      </button>
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <Button variant="secondary" icon="upload" loading={busy} onClick={pick}>Загрузить новый</Button>
        </div>
        <p className="text-caption text-fg-muted">JPG, PNG, GIF или WebP, до 5 МБ. История аватаров не хранится — при замене старый файл удаляется из хранилища.</p>
      </div>
      <input ref={input} type="file" accept={LIMITS.file.avatarTypes.join(',')} hidden onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  )
}

/** Форма основного профиля + плавающая панель сохранения (Figma: SaveBar) */
export function ProfileForm() {
  const { user, setUser } = useSession()
  const toast = useToast()
  const [d, setD] = useState({ display_name: user?.display_name ?? '', username: user?.username ?? '', bio: user?.bio ?? '' })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof d, string>>>({})
  const [saving, setSaving] = useState(false)
  if (!user) return null
  const dirty = d.display_name !== user.display_name || d.username !== user.username || d.bio !== (user.bio ?? '')
  const U = LIMITS.user
  const validate = () => {
    const e: typeof errors = {}
    if (d.display_name.trim().length < U.displayName.min) e.display_name = `Минимум ${U.displayName.min} символа`
    if (!U.username.pattern.test(d.username) || d.username.length < U.username.min) e.username = `${U.username.min}–${U.username.max} символа: латиница, цифры, «.» и «_»`
    setErrors(e)
    return !Object.keys(e).length
  }
  const save = async () => {
    if (!validate()) return
    const patch: UserUpdate = {}
    if (d.display_name.trim() !== user.display_name) patch.display_name = d.display_name.trim()
    if (d.username !== user.username) patch.username = d.username
    if (d.bio !== (user.bio ?? '')) patch.bio = d.bio.trim() ? d.bio : null
    setSaving(true)
    try {
      setUser(await usersApi.updateMe(patch))
      toast('success', 'Профиль сохранён', 'Изменения уже видны другим')
    } catch (e) {
      if (isApiError(e, 400) && /username|имя/i.test(errorText(e))) setErrors({ username: errorText(e) })
      else toast('error', 'Не удалось сохранить', errorText(e))
    } finally {
      setSaving(false)
    }
  }
  const reset = () => {
    setD({ display_name: user.display_name, username: user.username, bio: user.bio ?? '' })
    setErrors({})
  }
  return (
    <>
      <Input label="Отображаемое имя" value={d.display_name} maxLength={U.displayName.max} onChange={(e) => setD({ ...d, display_name: e.target.value })} error={errors.display_name} hint="От 3 до 64 символов" />
      <Input label="Имя пользователя" leftIcon="at-sign" mono value={d.username} maxLength={U.username.max} onChange={(e) => setD({ ...d, username: e.target.value })} error={errors.username} hint="3–32 символа: латиница, цифры, «.» и «_». Должно быть уникальным." />
      <Textarea label="О себе" value={d.bio} maxLength={U.bio.max} counter rows={3} onChange={(e) => setD({ ...d, bio: e.target.value })} placeholder="Пара слов о себе" />
      {dirty && (
        <div className="sticky bottom-4 z-10 flex animate-fade-in items-center gap-3 rounded-[14px] border border-accent-blue/40 bg-bg-elevated py-2.5 pr-2.5 pl-4 shadow-toast">
          <span className="size-2 rounded-full bg-accent-yellow" />
          <span className="flex-1 text-body text-fg-secondary">Есть несохранённые изменения</span>
          <Button variant="ghost" size="sm" onClick={reset}>Отменить</Button>
          <Button size="sm" icon="check" loading={saving} onClick={save}>Сохранить</Button>
        </div>
      )}
    </>
  )
}

/**
 * Приватность. API не отдаёт текущие значения privacy_* в UserPublic, поэтому последнее
 * сохранённое значение запоминается на устройстве (по умолчанию на бэкенде — «Все»)
 */
const STORAGE = 'cv:privacy'
function readStored(userId: string): { privacy_messages: MessagePrivacy; privacy_status: StatusPrivacy } {
  try {
    const raw = localStorage.getItem(`${STORAGE}:${userId}`)
    if (raw) return JSON.parse(raw)
  } catch {
    // недоступно хранилище — значения по умолчанию
  }
  return { privacy_messages: MessagePrivacy.EVERYONE, privacy_status: StatusPrivacy.EVERYONE }
}

export function usePrivacy() {
  const { user } = useSession()
  const toast = useToast()
  const [value, setValue] = useState(() => readStored(user?.id ?? ''))
  const [saving, setSaving] = useState<string | null>(null)
  const update = async (patch: Partial<typeof value>) => {
    const key = Object.keys(patch)[0]
    setSaving(key)
    try {
      await usersApi.updateMe(patch)
      const next = { ...value, ...patch }
      setValue(next)
      try {
        localStorage.setItem(`${STORAGE}:${user?.id}`, JSON.stringify(next))
      } catch {
        // не критично
      }
      toast('success', 'Настройки сохранены')
    } catch (e) {
      toast('error', 'Не удалось сохранить', errorText(e))
    } finally {
      setSaving(null)
    }
  }
  return { value, update, saving }
}

/** Удаление аккаунта */
export function useDeleteAccount() {
  const { clear } = useSession()
  const toast = useToast()
  return async () => {
    try {
      await usersApi.deleteMe()
      clear()
      navigate('/login', { replace: true })
    } catch (e) {
      toast('error', 'Не удалось удалить аккаунт', errorText(e))
    }
  }
}

/** Смена email (текущий email API не возвращает) */
export function useChangeEmail() {
  const { setUser } = useSession()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const change = async (email: string) => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast('error', 'Некорректный email')
    setBusy(true)
    try {
      setUser(await usersApi.updateMe({ email }))
      toast('success', 'Email обновлён', 'Используйте его для входа')
      return true
    } catch (e) {
      toast('error', 'Не удалось сохранить', errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return { change, busy }
}
