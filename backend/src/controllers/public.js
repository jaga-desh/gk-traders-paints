import { credentials } from '../validators/credentials.js'
import { signIn } from '../services/session.js'
import { ApiError, success } from '../utils/http.js'
import { publicBusiness } from '../services/business.js'

export async function settings(req, res) {
  const { store } = req.app.locals
  let directory = 'reference'
  let values
  try {
    await store.ready()
    directory = 'database'
    values = await store.settings()
  } catch {
    // The public layout can use configured environment fields during an outage.
  }
  success(res, { business: publicBusiness(values), directory })
}

export async function ready(req, res) {
  await req.app.locals.store.ready()
  success(res, { status: 'ready', database: 'connected' })
}

export async function login(req, res) {
  const token = await signIn(req.app.locals.store, credentials.parse(req.body), req.app.locals.sessions)
  success(res, { token })
}

export function list(resource) {
  return async (req, res) => success(res, await req.app.locals.store[resource]())
}

export function homeFeed(resource) {
  return async (req, res) => {
    try {
      const items = await req.app.locals.store['home' + resource]()
      success(res, { status: 'ready', items })
    } catch {
      // Optional homepage sections remain independent when the database is offline.
      success(res, { status: 'unavailable', items: [] })
    }
  }
}

export async function blogs(req, res) {
  success(res, { items: await req.app.locals.store.blogs() })
}

export async function blog(req, res) {
  const article = await req.app.locals.store.blog(req.params.slug)
  if (!article) throw new ApiError(404, 'BLOG_NOT_FOUND', 'This published article is not available.')
  success(res, { article })
}
