import { http, type RequestOptions } from '../http'
import type { AttachmentCreate } from '../types'

/** Файлы. Роутер бэкенда: api/v1/media.py */
export const mediaApi = {
  /**
   * Загрузить вложение (до 50 МБ). Ответ передаётся в messagesApi.send({ attachments: [...] }) как есть.
   * Прикрепить файл может только загрузивший его и только к одному сообщению
   * @throws 413 — слишком большой файл
   */
  uploadAttachment: (file: File, options?: RequestOptions) => {
    const form = new FormData()
    form.append('file', file)
    return http.post<AttachmentCreate>('/media/attachment', { form, ...options })
  },
}
