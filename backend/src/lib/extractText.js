// Formats dont on sait lire le texte
const EXTRACTABLE = ['.pdf', '.docx', '.txt'];

// buffer : contenu du fichier ; ext : extension (« .pdf »). Les bibliothèques sont chargées à la demande.
async function extractText(buffer, ext) {
  if (ext === '.txt') return buffer.toString('utf8');
  if (ext === '.pdf') {
    const pdfParse = require('pdf-parse');
    return (await pdfParse(buffer)).text;
  }
  if (ext === '.docx') {
    const mammoth = require('mammoth');
    return (await mammoth.extractRawText({ buffer })).value;
  }
  return '';
}

module.exports = { extractText, EXTRACTABLE };
