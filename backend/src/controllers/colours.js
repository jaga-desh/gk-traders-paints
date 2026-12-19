import { z } from 'zod'
import { ApiError, success } from '../utils/http.js'
const slugSchema=z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(160)
const pageSchema=z.object({page:z.coerce.number().int().min(1).max(100000).default(1),pageSize:z.coerce.number().int().min(1).max(48).default(24)})
const searchSchema=pageSchema.extend({q:z.string().trim().max(100).default(''),sort:z.enum(['name-asc','name-desc','newest']).default('name-asc')})
const shadeSchema=searchSchema.extend({family:z.string().trim().max(120).default(''),brand:z.string().trim().max(140).default(''),finish:z.string().trim().max(100).default('')})
export async function colours(req,res){success(res,await req.app.locals.store.colours(shadeSchema.parse(req.query)))}
export async function colour(req,res){const item=await req.app.locals.store.colour(slugSchema.parse(req.params.slug));if(!item)throw new ApiError(404,'COLOUR_NOT_FOUND','This published shade could not be found.');success(res,item)}
export async function colourProducts(req,res){const slug=slugSchema.parse(req.params.slug),query=pageSchema.parse(req.query);if(!await req.app.locals.store.colour(slug))throw new ApiError(404,'COLOUR_NOT_FOUND','This published shade could not be found.');success(res,await req.app.locals.store.colourProducts(slug,query))}
export async function palettes(req,res){success(res,await req.app.locals.store.palettes(searchSchema.parse(req.query)))}
export async function palette(req,res){const item=await req.app.locals.store.palette(slugSchema.parse(req.params.slug));if(!item)throw new ApiError(404,'PALETTE_NOT_FOUND','This published palette could not be found.');success(res,item)}
