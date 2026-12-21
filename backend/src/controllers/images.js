import { createHash, randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { resolve } from 'node:path'
import multer from 'multer'
import sharp from 'sharp'
import { root, tidb } from '../config/env.js'
import { ApiError, success } from '../utils/http.js'
import { database, withTransaction } from '../config/database.js'
import { audit, requireAdminSchema, requireFeatureSchema } from '../models/admin-store.js'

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
  limits: { files: 1, fileSize: 5 * 1024 * 1024, fields: 2, parts: 3 },
  fileFilter(req, file, done) {
    if (!formats.has(file.mimetype)) return done(invalid())
    done(null, true)
  }
}).single('image')

export async function saveImage(req, res) {
  if (!req.file) throw invalid()
  const mediaType=req.body?.mediaType||'product-image'
  const altText=typeof req.body?.altText==='string'?req.body.altText.trim():''
  if(!['product-image','category-image','brand-logo','offer-artwork','homepage-banner'].includes(mediaType))throw new ApiError(400,'INVALID_MEDIA_TYPE','Choose a supported image purpose.')
  if(altText.length>250||(mediaType==='homepage-banner'&&!altText))throw new ApiError(400,'INVALID_ALT_TEXT','Provide descriptive alternative text of 1 to 250 characters for this image.')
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
  if(mediaType==='homepage-banner')await requireFeatureSchema()
  const identifier=randomUUID()
  const filename = identifier + '.webp'
  if (!tidb) await writeFile(join(root, 'backend/uploads', filename), bytes, { flag: 'wx', mode: 0o600 })
  const id=await withTransaction(database(),async connection=>{
    const tidbBanner=tidb&&mediaType==='homepage-banner'
    const storedType=tidbBanner?'offer-artwork':mediaType
    const columns=tidbBanner
      ? '(filename,media_type,media_purpose,storage_path,original_name,mime_type,size_bytes,sha256,uploaded_by,alt_text)'
      : '(filename,media_type,storage_path,original_name,mime_type,size_bytes,sha256,uploaded_by,alt_text)'
    const values=tidbBanner?'(?,?,?, ?,?,\'image/webp\',?,?,?,?)':'(?,?,?, ?,\'image/webp\',?,?,?,?)'
    const params=tidbBanner
      ? [identifier,storedType,'homepage-banner',filename,[...req.file.originalname].map(char=>char.charCodeAt(0)<32||char==='/'||char==='\\'?'_':char).join('').slice(0,180),bytes.length,createHash('sha256').update(bytes).digest('hex'),req.user.id,altText||null]
      : [identifier,storedType,filename,[...req.file.originalname].map(char=>char.charCodeAt(0)<32||char==='/'||char==='\\'?'_':char).join('').slice(0,180),bytes.length,createHash('sha256').update(bytes).digest('hex'),req.user.id,altText||null]
    const [result]=await connection.execute(`INSERT INTO media_assets ${columns} VALUES ${values}`,params)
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
    UNION ALL SELECT 1 FROM categories WHERE image_path=? AND status='active'
  ) AS visible`,[filename,filename,filename,filename,filename])
  let isVisible=Boolean(reference.visible)
  if (!isVisible) {
    const [[cover]] = await database().execute(`SELECT EXISTS(SELECT 1 FROM business_settings s JOIN media_assets m
      ON m.id=JSON_UNQUOTE(JSON_EXTRACT(s.setting_value,'$.published.coverAssetId'))
      WHERE s.setting_key='digitalCatalogue' AND JSON_UNQUOTE(JSON_EXTRACT(s.setting_value,'$.published.enabled'))='true'
      AND CONCAT(m.filename,'.webp')=? AND m.mime_type='image/webp') AS visible`,[filename])
    isVisible=Boolean(cover.visible)
  }
  if(!isVisible){
    try{
      await requireFeatureSchema()
      const bannerAssetType=tidb?"m.media_purpose='homepage-banner'":"m.media_type='homepage-banner'"
      const [[banner]]=await database().execute(`SELECT EXISTS(SELECT 1 FROM homepage_banners b JOIN media_assets m ON m.id=b.media_asset_id
        WHERE CONCAT(m.filename,'.webp')=? AND ${bannerAssetType} AND b.is_enabled=1
          AND (b.starts_at IS NULL OR b.starts_at<=UTC_TIMESTAMP(3)) AND (b.ends_at IS NULL OR b.ends_at>=UTC_TIMESTAMP(3))) AS visible`,[filename])
      isVisible=Boolean(banner.visible)
    }catch{isVisible=false}
  }
  if(!isVisible)return next(new ApiError(404,'IMAGE_NOT_FOUND','Image not found.'))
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
  const oldProductId=req.body?.productId
  const entityType=req.body?.entityType||(oldProductId?'product':'')
  const entityId=Number(req.body?.entityId??oldProductId)
  const {altText,sortOrder,isPrimary}=req.body
  const targets={product:['products','product-image'],variant:['product_variants','product-image'],category:['categories','category-image'],brand:['brands','brand-logo'],offer:['offers','offer-artwork']}
  const target=targets[entityType]
  if(!/^[1-9]\d*$/.test(id)||!target||!Number.isSafeInteger(entityId)||entityId<1||typeof altText!=='string'||!altText.trim()||altText.length>250||!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>65535||typeof isPrimary!=='boolean')throw new ApiError(400,'INVALID_MEDIA_LINK','Provide a valid target, alternative text, order and primary-image choice.')
  const saved=await withTransaction(database(),async connection=>{
    const [[asset]]=await connection.execute("SELECT id,filename,media_type FROM media_assets WHERE id=? FOR UPDATE",[id])
    const [[entity]]=await connection.execute(`SELECT id FROM ${target[0]} WHERE id=? FOR UPDATE`,[entityId])
    if(!asset||!entity||asset.media_type!==target[1])throw new ApiError(404,'MEDIA_TARGET_UNAVAILABLE','Choose an available image and compatible content record.')
    const effectiveOrder=isPrimary?0:sortOrder
    if(isPrimary){
      await connection.execute('UPDATE media_asset_links SET is_primary=0 WHERE entity_type=? AND entity_id=?',[entityType,entityId])
      if(entityType==='product')await connection.execute('UPDATE product_images SET sort_order=sort_order+1 WHERE product_id=? AND sort_order<65535',[entityId])
    }
    await connection.execute(`INSERT INTO media_asset_links(media_asset_id,entity_type,entity_id,sort_order,is_primary,alt_text)
      VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE sort_order=VALUES(sort_order),is_primary=VALUES(is_primary),alt_text=VALUES(alt_text)`,[asset.id,entityType,entityId,effectiveOrder,Number(isPrimary),altText.trim()])
    const file = asset.filename + '.webp'
    if(entityType==='product'){
      const [[linked]]=await connection.execute('SELECT id FROM product_images WHERE product_id=? AND image_path=? LIMIT 1 FOR UPDATE',[entityId,file])
      if(linked)await connection.execute('UPDATE product_images SET alt_text=?,sort_order=? WHERE id=?',[altText.trim(),effectiveOrder,linked.id])
      else {
        const [legacy]=await connection.execute("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='product_images' AND COLUMN_NAME='image_url'")
        if(legacy.length)await connection.execute('INSERT INTO product_images(product_id,image_path,alt_text,sort_order,image_url) VALUES (?,?,?,?,?)',[entityId,file,altText.trim(),effectiveOrder,'/api/media/'+file])
        else await connection.execute('INSERT INTO product_images(product_id,image_path,alt_text,sort_order) VALUES (?,?,?,?)',[entityId,file,altText.trim(),effectiveOrder])
      }
    }else if(entityType==='brand'){
      const [columns]=await connection.execute("SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='brands' AND COLUMN_NAME IN ('logo_path','approved_logo_path')")
      if(!columns.length)throw new ApiError(503,'MEDIA_TARGET_UNAVAILABLE','Brand image fields are not configured.')
      for(const {name} of columns)await connection.execute(`UPDATE brands SET ${name}=? WHERE id=?`,[file,entityId])
    }else{
      const column=entityType==='variant'?'image_path':entityType==='category'?'image_path':'image_path'
      await connection.execute(`UPDATE ${target[0]} SET ${column}=? WHERE id=?`,[file,entityId])
    }
    await audit(connection,req.user.id,'media_associated',entityType,entityId,{assetId:String(asset.id),sortOrder,isPrimary})
    return {assetId:String(asset.id),entityType,entityId:String(entityId),filename:file,sortOrder:effectiveOrder,isPrimary}
  })
  success(res,saved)
}

export async function removeImageAssociation(req,res){
  await requireAdminSchema()
  const {id}=req.params,oldProductId=req.body?.productId,entityType=req.body?.entityType||(oldProductId?'product':''),entityId=Number(req.body?.entityId??oldProductId)
  if(!/^[1-9]\d*$/.test(id)||!['product','variant','category','brand','offer'].includes(entityType)||!Number.isSafeInteger(entityId)||entityId<1)throw new ApiError(400,'INVALID_MEDIA_LINK','Choose a valid image association.')
  await withTransaction(database(),async connection=>{
    const [[asset]]=await connection.execute('SELECT id,filename FROM media_assets WHERE id=? FOR UPDATE',[id])
    if(!asset)throw new ApiError(404,'MEDIA_TARGET_UNAVAILABLE','Choose an available image.')
    if(entityType==='product')await connection.execute('DELETE FROM product_images WHERE product_id=? AND image_path=?',[entityId,asset.filename+'.webp'])
    else if(entityType==='brand'){
      const [columns]=await connection.execute("SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='brands' AND COLUMN_NAME IN ('logo_path','approved_logo_path')")
      const assignments=columns.map(({name})=>`${name}=IF(${name}=?,NULL,${name})`).join(',')
      if(assignments)await connection.execute(`UPDATE brands SET ${assignments} WHERE id=?`,[...columns.map(()=>asset.filename+'.webp'),entityId])
    }else{
      const table=entityType==='variant'?'product_variants':entityType==='category'?'categories':entityType==='offer'?'offers':null
      if(table)await connection.execute(`UPDATE ${table} SET image_path=NULL WHERE id=? AND image_path=?`,[entityId,asset.filename+'.webp'])
    }
    await connection.execute('DELETE FROM media_asset_links WHERE media_asset_id=? AND entity_type=? AND entity_id=?',[id,entityType,entityId])
    await audit(connection,req.user.id,'media_disassociated',entityType,entityId,{assetId:String(id),filePreserved:true})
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
