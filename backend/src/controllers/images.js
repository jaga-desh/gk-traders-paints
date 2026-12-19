import { createHash, randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { resolve } from 'node:path'
import multer from 'multer'
import sharp from 'sharp'
import { root, tidb } from '../config/env.js'
import { ApiError, success } from '../utils/http.js'
import { database, withTransaction } from '../config/database.js'
import { audit, requireAdminSchema } from '../models/admin-store.js'

// Keep cloud media in the same transaction as its metadata. Render's local disk is ephemeral.
const chunkSize = 1024 * 1024
async function saveChunks(connection, assetId, bytes) {
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    await connection.execute('INSERT INTO media_chunks(asset_id,part,payload) VALUES (?,?,?)',
      [assetId, offset / chunkSize, bytes.subarray(offset, offset + chunkSize)])
  }
}

async function sendCloudMedia(res, filename, preview = false) {
  const [rows] = await database().execute(`SELECT m.mime_type,m.sha256,m.size_bytes,c.part,c.payload
    FROM media_assets m JOIN media_chunks c ON c.asset_id=m.id
    WHERE m.storage_path=? ORDER BY c.part`, [filename])
  const type = filename.endsWith('.pdf') ? 'application/pdf' : 'image/webp'
  const asset = rows[0]
  if (!asset || asset.mime_type !== type) throw new ApiError(404,'MEDIA_NOT_FOUND','Media unavailable.')
  const bytes = Buffer.concat(rows.map(row => row.payload))
  if (rows.some((row,i) => Number(row.part) !== i) || bytes.length !== Number(asset.size_bytes) ||
      createHash('sha256').update(bytes).digest('hex') !== asset.sha256) {
    throw new ApiError(503,'MEDIA_INTEGRITY','Media unavailable.')
  }
  if (type === 'application/pdf') res.attachment('manufacturer-document.pdf')
  res.set('Cache-Control',preview ? 'no-store' : 'public, max-age=3600').type(type).send(bytes)
}

const formats = new Map([['image/jpeg','jpeg'], ['image/png','png'], ['image/webp','webp']])
const documentInvalid=()=>new ApiError(400,'INVALID_DOCUMENT','Select a valid PDF document up to 15 MB.')
export const receiveDocument=multer({storage:multer.memoryStorage(),limits:{files:1,fileSize:15*1024*1024,fields:3,parts:5},fileFilter(req,file,done){if(file.mimetype!=='application/pdf')return done(documentInvalid());done(null,true)}}).single('document')
const invalid = () => new ApiError(400, 'INVALID_IMAGE', 'Select one valid JPEG, PNG or WebP image up to 5 MB.')
export const receiveImage = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 5 * 1024 * 1024, fields: 0, parts: 2 },
  fileFilter(req, file, done) {
    if (!formats.has(file.mimetype)) return done(invalid())
    done(null, true)
  }
}).single('image')

export async function saveImage(req, res) {
  if (!req.file) throw invalid()
  let bytes
  try {
    const image = sharp(req.file.buffer, { limitInputPixels: 16000000, failOn: 'warning' })
    const { format, pages } = await image.metadata()
    if (format !== formats.get(req.file.mimetype) || pages > 1) throw invalid()
    bytes = await image.rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 85 }).toBuffer()
  } catch {
    throw invalid()
  }
  await requireAdminSchema()
  const identifier=randomUUID()
  const filename = identifier + '.webp'
  if (!tidb) await writeFile(join(root, 'backend/uploads', filename), bytes, { flag: 'wx', mode: 0o600 })
  const id=await withTransaction(database(),async connection=>{
    const [result]=await connection.execute(`INSERT INTO media_assets
      (filename,media_type,storage_path,original_name,mime_type,size_bytes,sha256,uploaded_by)
      VALUES (?,'product-image',?,?,'image/webp',?,?,?)`,
    [identifier,filename,[...req.file.originalname].map(char=>char.charCodeAt(0)<32||char==='/'||char==='\\'?'_':char).join('').slice(0,180),bytes.length,createHash('sha256').update(bytes).digest('hex'),req.user.id])
    if (tidb) await saveChunks(connection, result.insertId, bytes)
    await audit(connection,req.user.id,'media_uploaded','media_assets',result.insertId,{format:'image/webp',sizeBytes:bytes.length})
    return String(result.insertId)
  })
  success(res, { id,filename }, 201)
}

export async function serveProductImage(req, res, next) {
  const filename = req.params.filename
  if (!/^[a-f0-9-]{36}\.webp$/i.test(filename)) return next(new ApiError(404,'IMAGE_NOT_FOUND','Image not found.'))
  const [[reference]]=await database().execute(`SELECT EXISTS(
    SELECT 1 FROM product_images i JOIN products p ON p.id=i.product_id
      JOIN brands b ON b.id=p.brand_id JOIN categories c ON c.id=p.category_id
      WHERE i.image_path=? AND p.status='published' AND b.status='active' AND c.status='active'
    UNION ALL SELECT 1 FROM product_variants v JOIN products p ON p.id=v.product_id
      JOIN brands b ON b.id=p.brand_id JOIN categories c ON c.id=p.category_id
      WHERE v.image_path=? AND v.status='published' AND p.status='published' AND b.status='active' AND c.status='active'
    UNION ALL SELECT 1 FROM brands WHERE approved_logo_path=? AND status='active'
    UNION ALL SELECT 1 FROM offers WHERE image_path=? AND status='published'
  ) AS visible`,[filename,filename,filename,filename])
  if(!reference.visible)return next(new ApiError(404,'IMAGE_NOT_FOUND','Image not found.'))
  if (tidb) return sendCloudMedia(res,filename)
  res.sendFile(filename,{root:resolve(root,'backend/uploads'),dotfiles:'deny',headers:{'Cache-Control':'public, max-age=3600'}},error=>{
    if(error) next(new ApiError(404,'IMAGE_NOT_FOUND','Image not found.'))
  })
}

export async function previewImage(req,res,next){
  if(!/^[1-9]\d*$/.test(req.params.id))throw new ApiError(400,'INVALID_ID','Choose a valid image.')
  const [[asset]]=await database().execute('SELECT filename,mime_type FROM media_assets WHERE id=?',[req.params.id])
  if(!asset||asset.mime_type!=='image/webp'||!/^[a-f0-9-]{36}$/i.test(asset.filename))throw new ApiError(404,'IMAGE_NOT_FOUND','Image not found.')
  if (tidb) return sendCloudMedia(res,asset.filename+'.webp',true)
  res.sendFile(asset.filename+'.webp',{root:resolve(root,'backend/uploads'),dotfiles:'deny',headers:{'Cache-Control':'no-store'}},error=>{
    if(error)next(new ApiError(404,'IMAGE_NOT_FOUND','Image not found.'))
  })
}

export async function associateImage(req,res){
  await requireAdminSchema()
  const {id}=req.params
  const {productId,altText,sortOrder,isPrimary}=req.body
  if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(productId)||productId<1||typeof altText!=='string'||!altText.trim()||altText.length>250||!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>65535||typeof isPrimary!=='boolean')throw new ApiError(400,'INVALID_MEDIA_LINK','Provide a product, alternative text, order and primary-image choice.')
  const saved=await withTransaction(database(),async connection=>{
    const [[asset]]=await connection.execute("SELECT id,filename,media_type FROM media_assets WHERE id=? FOR UPDATE",[id])
    const [[product]]=await connection.execute('SELECT id FROM products WHERE id=? FOR UPDATE',[productId])
    if(!asset||!product||asset.media_type!=='product-image')throw new ApiError(404,'MEDIA_TARGET_UNAVAILABLE','Choose an available image and product.')
    const effectiveOrder=isPrimary?0:sortOrder
    if(isPrimary){
      await connection.execute('UPDATE media_asset_links SET is_primary=0 WHERE entity_type=\'product\' AND entity_id=?',[productId])
      await connection.execute('UPDATE product_images SET sort_order=sort_order+1 WHERE product_id=? AND sort_order<65535',[productId])
    }
    await connection.execute(`INSERT INTO media_asset_links(media_asset_id,entity_type,entity_id,sort_order,is_primary,alt_text)
      VALUES (?, 'product', ?, ?, ?, ?) ON DUPLICATE KEY UPDATE sort_order=VALUES(sort_order),is_primary=VALUES(is_primary),alt_text=VALUES(alt_text)`,[asset.id,productId,effectiveOrder,Number(isPrimary),altText.trim()])
    const file = asset.filename + '.webp'
    const [[linked]]=await connection.execute('SELECT id FROM product_images WHERE product_id=? AND image_path=? LIMIT 1 FOR UPDATE',[productId,file])
    if (linked) {
      await connection.execute('UPDATE product_images SET alt_text=?,sort_order=? WHERE id=?',[altText.trim(),effectiveOrder,linked.id])
    } else {
      const [legacy]=await connection.execute("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='product_images' AND COLUMN_NAME='image_url'")
      if (legacy.length) await connection.execute('INSERT INTO product_images(product_id,image_path,alt_text,sort_order,image_url) VALUES (?,?,?,?,?)',[productId,file,altText.trim(),effectiveOrder,'/api/media/'+file])
      else await connection.execute('INSERT INTO product_images(product_id,image_path,alt_text,sort_order) VALUES (?,?,?,?)',[productId,file,altText.trim(),effectiveOrder])
    }
    await audit(connection,req.user.id,'media_associated','products',productId,{assetId:String(asset.id),sortOrder,isPrimary})
    return {assetId:String(asset.id),productId:String(productId),filename:asset.filename+'.webp',sortOrder:effectiveOrder,isPrimary}
  })
  success(res,saved)
}

export async function removeImageAssociation(req,res){
  await requireAdminSchema()
  const {id}=req.params,productId=Number(req.body?.productId)
  if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(productId)||productId<1)throw new ApiError(400,'INVALID_MEDIA_LINK','Choose a valid image and product.')
  await withTransaction(database(),async connection=>{
    const [[asset]]=await connection.execute('SELECT id,filename FROM media_assets WHERE id=? FOR UPDATE',[id])
    if(!asset)throw new ApiError(404,'MEDIA_TARGET_UNAVAILABLE','Choose an available image.')
    await connection.execute('DELETE FROM product_images WHERE product_id=? AND image_path=?',[productId,asset.filename+'.webp'])
    await connection.execute("DELETE FROM media_asset_links WHERE media_asset_id=? AND entity_type='product' AND entity_id=?",[id,productId])
    await audit(connection,req.user.id,'media_disassociated','products',productId,{assetId:String(id)})
  })
  success(res,{removed:true,filePreserved:true})
}

export async function saveProductDocument(req,res){
  await requireAdminSchema()
  const {productId,title,kind}=req.body||{}
  const kinds=['technical-data','safety-data','brochure','application-guide','warranty']
  if(!req.file||!/^\d+$/.test(String(productId))||Number(productId)<1||typeof title!=='string'||!title.trim()||title.length>180||!kinds.includes(kind)||req.file.buffer.subarray(0,5).toString('ascii')!=='%PDF-')throw documentInvalid()
  const id=randomUUID(),filename=id+'.pdf',path=join(root,'backend/uploads',filename)
  if (!tidb) await writeFile(path,req.file.buffer,{flag:'wx',mode:0o600})
  try{
    const digest=createHash('sha256').update(req.file.buffer).digest('hex')
    const documentId=await withTransaction(database(),async connection=>{
      const [[product]]=await connection.execute('SELECT id FROM products WHERE id=? FOR UPDATE',[productId])
      if(!product)throw new ApiError(404,'PRODUCT_NOT_FOUND','Choose an existing product.')
      const [[duplicate]]=await connection.execute(`SELECT d.id FROM product_documents d JOIN media_assets m ON m.storage_path=SUBSTRING_INDEX(d.document_path,'/',-1)
        WHERE d.product_id=? AND m.sha256=? LIMIT 1`,[productId,digest])
      if(duplicate)throw new ApiError(409,'DUPLICATE_DOCUMENT','This PDF is already attached to the product.')
      const documentPath='/api/documents/'+filename
      const [asset]=await connection.execute(`INSERT INTO media_assets(filename,media_type,storage_path,original_name,mime_type,size_bytes,sha256,uploaded_by)
        VALUES (?,'document',?,'manufacturer-document.pdf','application/pdf',?,?,?)`,[id,filename,req.file.size,digest,req.user.id])
      if (tidb) await saveChunks(connection,asset.insertId,req.file.buffer)
      const [record]=await connection.execute(`INSERT INTO product_documents(product_id,title,kind,document_path,status,sort_order)
        VALUES (?,?,?,?,'draft',0)`,[productId,title.trim(),kind,documentPath])
      await connection.execute(`INSERT INTO media_asset_links(media_asset_id,entity_type,entity_id,sort_order,is_primary,alt_text)
        VALUES (?,'document',?,0,0,?)`,[asset.insertId,record.insertId,title.trim()])
      await audit(connection,req.user.id,'manufacturer_document_uploaded','product_documents',record.insertId,{productId:Number(productId),kind,sizeBytes:req.file.size})
      const [[saved]]=await connection.execute('SELECT id,updated_at FROM product_documents WHERE id=?',[record.insertId])
      return {id:String(record.insertId),updated_at:saved.updated_at}
    })
    success(res,{id:documentId.id,productId:String(productId),title:title.trim(),kind,status:'draft',updated_at:documentId.updated_at},201)
  }catch(error){
    // Keep an unlinked file out of service if its metadata transaction failed.
    if (!tidb) {
      const {unlink}=await import('node:fs/promises')
      await unlink(path).catch(()=>{})
    }
    throw error
  }
}

export async function serveProductDocument(req,res,next){
  const filename=req.params.filename
  if(!/^[a-f0-9-]{36}\.pdf$/i.test(filename))return next(new ApiError(404,'DOCUMENT_NOT_FOUND','Document not found.'))
  const documentPath='/api/documents/'+filename
  const [[visible]]=await database().execute(`SELECT EXISTS(SELECT 1 FROM product_documents d JOIN products p ON p.id=d.product_id
    JOIN brands b ON b.id=p.brand_id JOIN categories c ON c.id=p.category_id
    WHERE d.document_path=? AND d.status='published' AND p.status='published' AND b.status='active' AND c.status='active') AS visible`,[documentPath])
  if(!visible.visible)return next(new ApiError(404,'DOCUMENT_NOT_FOUND','Document not found.'))
  if (tidb) return sendCloudMedia(res,filename)
  res.sendFile(filename,{root:resolve(root,'backend/uploads'),dotfiles:'deny',headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="manufacturer-document.pdf"','X-Content-Type-Options':'nosniff','Cache-Control':'public, max-age=3600'}},error=>{if(error)next(new ApiError(404,'DOCUMENT_NOT_FOUND','Document not found.'))})
}

export async function updateProductDocument(req,res){
  await requireAdminSchema()
  const id=Number(req.params.id),{status,title,kind,expectedUpdatedAt}=req.body||{}
  if(!Number.isSafeInteger(id)||id<1||!['draft','published','archived'].includes(status)||typeof title!=='string'||!title.trim()||title.length>180||!['technical-data','safety-data','brochure','application-guide','warranty'].includes(kind)||typeof expectedUpdatedAt!=='string')throw new ApiError(400,'INVALID_DOCUMENT','Review the document details and version.')
  const updatedAt=await withTransaction(database(),async connection=>{
    const [[current]]=await connection.execute('SELECT id,updated_at FROM product_documents WHERE id=? FOR UPDATE',[id])
    if(!current)throw new ApiError(404,'DOCUMENT_NOT_FOUND','Document unavailable.')
    if(new Date(current.updated_at).getTime()!==new Date(expectedUpdatedAt).getTime())throw new ApiError(409,'UPDATE_CONFLICT','The document changed. Reload it before saving.')
    await connection.execute(`UPDATE product_documents SET title=?,kind=?,status=?,updated_at=GREATEST(UTC_TIMESTAMP(3),updated_at+INTERVAL 1 SECOND) WHERE id=?`,[title.trim(),kind,status,id])
    await audit(connection,req.user.id,status==='archived'?'manufacturer_document_archived':'manufacturer_document_updated','product_documents',id,{status,kind})
    const [[saved]]=await connection.execute('SELECT updated_at FROM product_documents WHERE id=?',[id])
    return saved.updated_at
  })
  success(res,{id:String(id),status,title:title.trim(),kind,updated_at:updatedAt})
}
