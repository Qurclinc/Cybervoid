// Смоук-тест слоя src/shared/api против живого бэкенда: проходит все модули API и WebSocket.
// Запуск: VITE_API_URL=http://localhost:8001 NO_PROXY=localhost npm run smoke:api
// Создаёт пользователей с уникальным суффиксом и удаляет их в конце. Гонять на тестовом бэкенде (БД cybervoid_test).
// Модули грузятся через Vite SSR, чтобы работали алиас @/ и import.meta.env.
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
if (!process.env.VITE_API_URL) {
  console.error('Нужен VITE_API_URL — абсолютный адрес бэкенда, например http://localhost:8001')
  process.exit(1)
}
const realFetch = globalThis.fetch
let jar = ''
// Простой cookie-jar на одного «пользователя»: Node fetch куки не хранит
globalThis.fetch = async (url, init = {}) => {
  const headers = new Headers(init.headers)
  if (jar) headers.set('cookie', jar)
  const res = await realFetch(url, { ...init, headers })
  const set = res.headers.getSetCookie()
  for (const c of set) {
    const pair = c.split(';')[0]
    jar = pair.endsWith('=""') || /Max-Age=0/i.test(c) ? '' : pair
  }
  return res
}
const as = async (cookie, fn) => { const prev = jar; jar = cookie; try { return await fn() } finally { jar = prev } }

const vite = await createServer({ root, configFile: `${root}/vite.config.ts`, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const api = await vite.ssrLoadModule('/src/shared/api/index.ts')
const { authApi, usersApi, friendsApi, blocksApi, chatsApi, membersApi, messagesApi, postsApi, likesApi, commentsApi, mediaApi,
        toMessageAccess, toCursor, isApiError, isFullProfile, ChatType, ChatMemberRole, createRealtimeConnection } = api

const ok = (cond, label) => { console.log(`${cond ? 'OK  ' : 'FAIL'} ${label}`); if (!cond) process.exitCode = 1 }
const expectErr = async (p, status, label) => { try { await p; ok(false, label) } catch (e) { ok(isApiError(e, status), `${label} -> ${e.status} ${e.detail}`) } }

const sfx = Date.now().toString(36)
async function signup(name) {
  jar = ''
  await authApi.register({ email: `${name}${sfx}@t.ru`, username: `${name}${sfx}`, password: 'pass12345', password2: 'pass12345', display_name: name })
  await authApi.login({ login: `${name}${sfx}`, password: 'pass12345' })
  const me = await usersApi.me()
  return { cookie: jar, me }
}

try {
  const A = await signup('alice'), B = await signup('bob'), C = await signup('carl')
  ok(A.me.username === `alice${sfx}`, 'auth.register/login + users.me')
  await expectErr(as('', () => usersApi.me()), 401, 'users.me без куки')
  await expectErr(authApi.login({ login: 'nobody_x', password: 'pass12345' }), 403, 'auth.login неизвестный логин')

  await as(A.cookie, async () => {
    ok((await usersApi.updateMe({ bio: 'hi' })).bio === 'hi', 'users.updateMe')
    ok((await usersApi.list({ search_query: `bob${sfx}` })).length === 1, 'users.list поиск')
    ok(isFullProfile(await usersApi.getById(B.me.id)), 'users.getById полный профиль')
    const f = await friendsApi.sendRequest(B.me.id); ok(f.status === 0, 'friends.sendRequest')
  })
  await as(B.cookie, async () => {
    const r = await friendsApi.requests(); ok(r.incoming.length === 1 && r.outgoing.length === 0, 'friends.requests')
    ok((await friendsApi.acceptRequest(r.incoming[0].id)).status === 1, 'friends.acceptRequest')
    ok((await friendsApi.list()).length === 1, 'friends.list')
  })

  // Посты, лайки, комментарии
  const post = await as(A.cookie, () => postsApi.create({ title: 'T', content: 'C' }))
  await as(B.cookie, async () => {
    ok((await postsApi.feed()).some(p => p.id === post.id), 'posts.feed')
    ok(await likesApi.toggle(post.id) === true, 'likes.toggle')
    ok((await postsApi.byUser(A.me.id))[0].is_liked === true, 'posts.byUser is_liked')
    const c = await commentsApi.create({ post_id: post.id, content: 'nice' })
    ok((await commentsApi.update(c.id, { content: 'nicer' })).content === 'nicer', 'comments.create/update')
    ok((await commentsApi.list(post.id))[0].content === 'nicer', 'comments.list')
    ok(await commentsApi.remove(c.id) === true, 'comments.remove')
  })
  await as(A.cookie, async () => {
    ok((await postsApi.update(post.id, { title: 'T2' })).title === 'T2', 'posts.update')
    ok(await postsApi.remove(post.id) === true, 'posts.remove')
  })

  // Чаты и участники
  const group = await as(A.cookie, () => chatsApi.create({ type: ChatType.GROUP, users: [B.me.id], title: 'G' }))
  await as(A.cookie, async () => {
    ok((await chatsApi.list()).some(c => c.id === group.id && c.type === ChatType.GROUP), 'chats.create/list')
    ok((await chatsApi.update(group.id, { title: 'G2' })).title === 'G2', 'chats.update')
    ok((await chatsApi.getById(group.id)).title === 'G2', 'chats.getById')
    ok((await membersApi.add({ chat_id: group.id, user_id: C.me.id })).role === ChatMemberRole.USER, 'members.add')
    ok((await membersApi.changeRole({ chat_id: group.id, user_id: B.me.id }, ChatMemberRole.ADMIN)).role === ChatMemberRole.ADMIN, 'members.changeRole')
    ok(await membersApi.remove({ chat_id: group.id, user_id: C.me.id }) === true, 'members.remove')
    ok((await membersApi.list(group.id)).length === 2, 'members.list')
  })

  // Сообщения + WebSocket (Node-WebSocket с кукой B)
  const NativeWS = globalThis.WebSocket
  const events = []
  globalThis.WebSocket = class extends NativeWS { constructor(url) { super(url, { headers: { cookie: B.cookie } }) } }
  const rt = createRealtimeConnection()
  rt.on('NEW_MESSAGE', d => events.push(['NEW', d.payload]))
  rt.on('EDIT_MESSAGE', d => events.push(['EDIT', d.payload]))
  rt.on('DELETE_MESSAGE', d => events.push(['DEL', d.message_id]))
  rt.connect()
  for (let i = 0; i < 50 && rt.status !== 'open'; i++) await new Promise(r => setTimeout(r, 100))
  ok(rt.status === 'open', 'realtime: соединение открыто по куке')

  await as(A.cookie, async () => {
    const file = new File(['hello'], 'note.txt', { type: 'text/plain' })
    const att = await mediaApi.uploadAttachment(file); ok(att.size_bytes === 5, 'media.uploadAttachment')
    const m1 = await messagesApi.send({ chat_id: group.id, payload: 'first', attachments: [att] })
    ok(m1.attachments.length === 1 && m1.attachments[0].url, 'messages.send с вложением')
    const m2 = await messagesApi.send({ chat_id: group.id, payload: 'second' })
    ok((await messagesApi.edit(toMessageAccess(m2), { payload: 'second!' })).payload === 'second!', 'messages.edit')
    const page1 = await messagesApi.history(group.id)
    const older = await messagesApi.history(group.id, toCursor(page1.at(-1)))
    ok(page1.length === 2 && older.length === 0, 'messages.history + курсор')
    ok(await messagesApi.remove(toMessageAccess(m1)) === true, 'messages.remove')
  })
  await new Promise(r => setTimeout(r, 500))
  ok(JSON.stringify(events.map(e => e[0])) === '["NEW","NEW","EDIT","DEL"]', `realtime события: ${JSON.stringify(events)}`)
  rt.disconnect()
  globalThis.WebSocket = NativeWS

  await as(B.cookie, async () => ok(await membersApi.leave(group.id) === true, 'members.leave'))
  await as(A.cookie, async () => ok(await chatsApi.remove(group.id) === true, 'chats.remove'))

  // Личный чат, блокировка
  await as(A.cookie, async () => {
    const dm = await chatsApi.create({ type: ChatType.PRIVATE, users: [C.me.id] })
    ok(dm.title === null && dm.type === ChatType.PRIVATE, 'chats.create PRIVATE')
    ok((await blocksApi.block(C.me.id)).blocked_user_id === C.me.id, 'blocks.block')
    ok((await blocksApi.list()).length === 1, 'blocks.list')
    await as(C.cookie, async () => {
      ok(!isFullProfile(await usersApi.getById(A.me.id)), 'users.getById краткий профиль при блокировке')
      await expectErr(messagesApi.send({ chat_id: dm.id, payload: 'hi' }), 400, 'messages.send заблокированным')
    })
    ok(await blocksApi.unblock(C.me.id) === true, 'blocks.unblock')
    await expectErr(usersApi.uploadAvatar(new File(['x'], 'a.txt', { type: 'text/plain' })), 415, 'users.uploadAvatar не картинка')
    await expectErr(chatsApi.getById('00000000-0000-0000-0000-000000000000'), 404, 'ApiError 404 + detail')
  })

  // Очистка: удаление аккаунтов, выход
  for (const u of [A, B, C]) await as(u.cookie, async () => ok(await usersApi.deleteMe() === true, `users.deleteMe ${u.me.display_name}`))
  jar = (await signup('dave')).cookie
  ok((await authApi.logout()).message.length > 0, 'auth.logout')
  await expectErr(usersApi.me(), 401, 'после logout кука сброшена')
  await as((await (async () => { await authApi.login({ login: `dave${sfx}`, password: 'pass12345' }); return jar })()), () => usersApi.deleteMe())
} finally {
  await vite.close()
}
