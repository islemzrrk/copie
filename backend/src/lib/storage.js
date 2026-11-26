// Stockage des fichiers : disque local (par défaut) ou cloud compatible S3
// (AWS S3, Cloudflare R2, Supabase Storage, MinIO, Backblaze B2, DigitalOcean Spaces...).
// Chaque fichier garde le nom de son stockage en base : on peut changer de mode sans perdre les anciens fichiers.
//
//   STORAGE_DRIVER=local            (par défaut : dossier backend/uploads)
//   STORAGE_DRIVER=s3  + S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY
//                      + S3_REGION (défaut « auto »), S3_ENDPOINT (R2, Supabase, MinIO...), S3_FORCE_PATH_STYLE=true

const fs = require('fs');
const path = require('path');
const { UPLOAD_DIR } = require('../middlewares/upload');

const DRIVER = (process.env.STORAGE_DRIVER || 'local').toLowerCase();
const cloud = DRIVER === 's3';
let s3;

function s3Context() {
  if (!s3) {
    if (!process.env.S3_BUCKET || !process.env.S3_ACCESS_KEY_ID || !process.env.S3_SECRET_ACCESS_KEY) {
      throw new Error('Stockage cloud mal configuré : S3_BUCKET, S3_ACCESS_KEY_ID et S3_SECRET_ACCESS_KEY sont obligatoires.');
    }
    const sdk = require('@aws-sdk/client-s3'); // chargé à la demande : inutile en mode local
    s3 = {
      sdk,
      bucket: process.env.S3_BUCKET,
      client: new sdk.S3Client({
        region: process.env.S3_REGION || 'auto',
        endpoint: process.env.S3_ENDPOINT || undefined,
        forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
        credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY },
      }),
    };
  }
  return s3;
}

const localPath = (key) => path.join(UPLOAD_DIR, path.basename(key));

// Fichier reçu par multer (déjà dans UPLOAD_DIR) : envoyé dans le cloud si le mode cloud est actif.
// Renvoie le nom du stockage à enregistrer en base.
async function save(file, contentType) {
  if (!cloud) return 'local';
  const { sdk, client, bucket } = s3Context();
  await client.send(new sdk.PutObjectCommand({
    Bucket: bucket,
    Key: file.filename,
    Body: await fs.promises.readFile(file.path),
    ContentType: contentType,
  }));
  await fs.promises.unlink(file.path).catch(() => {});
  return 's3';
}

// Contenu complet (pour extraire le texte d'un cours)
async function read(key, stockage) {
  if (stockage === 's3') {
    const { sdk, client, bucket } = s3Context();
    const out = await client.send(new sdk.GetObjectCommand({ Bucket: bucket, Key: key }));
    return Buffer.from(await out.Body.transformToByteArray());
  }
  return fs.promises.readFile(localPath(key));
}

// Flux de lecture + taille (pour envoyer le fichier au navigateur)
async function open(key, stockage) {
  if (stockage === 's3') {
    const { sdk, client, bucket } = s3Context();
    const out = await client.send(new sdk.GetObjectCommand({ Bucket: bucket, Key: key }));
    return { stream: out.Body, size: out.ContentLength };
  }
  const file = localPath(key);
  const stat = await fs.promises.stat(file);
  return { stream: fs.createReadStream(file), size: stat.size };
}

// Suppression : sans erreur si le fichier n'existe plus
async function remove(key, stockage) {
  if (!key) return;
  try {
    if (stockage === 's3') {
      const { sdk, client, bucket } = s3Context();
      await client.send(new sdk.DeleteObjectCommand({ Bucket: bucket, Key: key }));
    } else {
      await fs.promises.unlink(localPath(key));
    }
  } catch {
    /* déjà supprimé ou inaccessible : on ignore */
  }
}

// Envoie un fichier stocké dans la réponse HTTP (téléchargement protégé par le jeton).
async function send(res, { key, stockage, nom, mime, inline = false }) {
  let opened;
  try {
    opened = await open(key, stockage);
  } catch {
    return res.status(404).json({ message: 'Fichier introuvable.' });
  }
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(nom)}`);
  if (opened.size) res.setHeader('Content-Length', opened.size);
  opened.stream.on('error', () => res.destroy());
  return opened.stream.pipe(res);
}

module.exports = { save, read, open, remove, send, driver: DRIVER, cloud };
