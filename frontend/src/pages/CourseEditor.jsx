import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import Field from '../components/Field';
import Choice from '../components/Choice';
import ResourceItem from '../components/ResourceItem';
import QuizSection from '../components/QuizSection';
import { Check } from '../components/Marks';

const TYPES = [
  ['lien', 'Lien'],
  ['pdf', 'PDF'],
  ['video', 'Vidéo'],
];
const FILE_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.odt,.odp,.ods,.rtf,.txt,.csv,.zip,.png,.jpg,.jpeg,.gif,.webp,.mp3,.mp4,.webm';
const MAX_FILE = 50 * 1024 * 1024; // 50 Mo, comme sur le serveur
const EMPTY_FORM = { titre: '', description: '', matiere_id: '', niveau_code: '' };
const EMPTY_RESOURCE = { titre: '', type: 'lien', url: '' };

export default function CourseEditor() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const [options, setOptions] = useState({ matieres: [], niveaux: [] });
  const [form, setForm] = useState(EMPTY_FORM);
  const [course, setCourse] = useState(null);
  const [mode, setMode] = useState('fichier'); // 'fichier' | 'lien'
  const [resource, setResource] = useState(EMPTY_RESOURCE);
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [error, setError] = useState('');
  const [resourceError, setResourceError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadCourse = useCallback(async () => {
    const data = await api.course(id);
    setCourse(data);
    return data;
  }, [id]);

  useEffect(() => {
    api
      .courseOptions()
      .then((o) => {
        setOptions(o);
        // Un enseignant n'a qu'une matière : on la présélectionne pour un nouveau cours.
        if (isNew && o.matieres.length === 1) setForm((f) => ({ ...f, matiere_id: String(o.matieres[0].id) }));
      })
      .catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (isNew) return;
    loadCourse()
      .then((data) => setForm({ titre: data.titre, description: data.description, matiere_id: String(data.matiere_id), niveau_code: data.niveau_code }))
      .catch((err) => setError(err.message));
  }, [isNew, loadCourse]);

  const onChange = (e) => {
    setSaved(false);
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = { ...form, matiere_id: Number(form.matiere_id) };
      if (isNew) {
        const created = await api.createCourse(payload);
        navigate(`/my-courses/${created.id}/edit`, { replace: true });
      } else {
        await api.updateCourse(id, payload);
        await loadCourse();
        setSaved(true);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const onPickFile = (e) => {
    const picked = e.target.files?.[0] || null;
    setResourceError('');
    if (picked && picked.size > MAX_FILE) {
      setFile(null);
      setFileKey((k) => k + 1);
      setResourceError('Fichier trop volumineux (50 Mo maximum).');
      return;
    }
    setFile(picked);
  };

  const onAddResource = async (e) => {
    e.preventDefault();
    setResourceError('');
    setUploading(true);
    try {
      if (mode === 'fichier') {
        if (!file) throw new Error('Choisissez un fichier.');
        const data = new FormData();
        data.append('titre', resource.titre);
        data.append('fichier', file);
        await api.uploadResource(id, data);
        setFile(null);
        setFileKey((k) => k + 1);
      } else {
        await api.addResource(id, resource);
      }
      setResource(EMPTY_RESOURCE);
      await loadCourse();
    } catch (err) {
      setResourceError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const onDeleteResource = async (resourceId) => {
    setResourceError('');
    try {
      await api.deleteResource(id, resourceId);
      await loadCourse();
    } catch (err) {
      setResourceError(err.message);
    }
  };

  const formValid = form.titre.trim().length >= 3 && form.matiere_id && form.niveau_code;
  const resourceValid = mode === 'fichier' ? Boolean(file) : resource.titre.trim().length >= 2 && resource.url.trim();
  const alertClass = 'border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen';

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <Link to="/my-courses" className="font-semibold underline decoration-pen decoration-2 underline-offset-4">Retour à mes cours</Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight">{isNew ? 'Nouveau cours' : 'Modifier le cours'}</h1>
      {!isNew && course && (
        <p className="mt-2 text-ink-soft">
          Statut : <span className={`font-bold ${course.publie ? 'text-ok' : 'text-pen'}`}>{course.publie ? 'Publié' : 'Brouillon'}</span>.
          La publication se gère depuis la page « Mes cours ».
        </p>
      )}

      <form onSubmit={onSubmit} className="sheet mt-6 grid gap-4 py-8 pl-12 pr-5 sm:pl-[76px] sm:pr-8" noValidate>
        <Field label="Titre" id="titre" name="titre" value={form.titre} onChange={onChange} maxLength={150} required />

        <div className="grid gap-1.5">
          <label htmlFor="description" className="font-semibold">Description</label>
          <textarea id="description" name="description" rows={5} className="input" value={form.description} onChange={onChange} maxLength={2000} />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label htmlFor="matiere_id" className="font-semibold">Matière</label>
            <select id="matiere_id" name="matiere_id" className="input" value={form.matiere_id} onChange={onChange} required>
              <option value="">Choisir…</option>
              {options.matieres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
            </select>
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="niveau_code" className="font-semibold">Niveau</label>
            <select id="niveau_code" name="niveau_code" className="input" value={form.niveau_code} onChange={onChange} required>
              <option value="">Choisir…</option>
              {options.niveaux.map((n) => <option key={n.code} value={n.code}>{n.libelle}</option>)}
            </select>
          </div>
        </div>
        <p className="text-sm text-ink-soft">
          Seules vos matières et vos niveaux d’enseignement sont proposés. Vous pouvez les modifier depuis <Link to="/profile" className="font-semibold underline decoration-pen decoration-2 underline-offset-4">Mon profil</Link>.
        </p>

        {error && <p role="alert" className={alertClass}>{error}</p>}
        <div aria-live="polite">
          {saved && <p className="flex items-center gap-2 font-semibold text-ok"><Check className="h-5 w-5" /> Modifications enregistrées.</p>}
        </div>

        <div>
          <button type="submit" className="btn btn-primary" disabled={busy || !formValid}>
            {isNew ? 'Créer le cours' : 'Enregistrer'}
          </button>
        </div>
      </form>

      {isNew ? (
        <p className="mt-8 text-ink-soft">Vous pourrez ajouter des ressources (fichier de votre appareil ou lien) juste après la création du cours.</p>
      ) : (
        course && (
          <>
          <section className="mt-10" aria-labelledby="ressources">
            <h2 id="ressources" className="text-2xl font-extrabold tracking-tight">Ressources</h2>

            {course.ressources.length === 0 ? (
              <p className="mt-3 text-ink-soft">Aucune ressource pour le moment.</p>
            ) : (
              <ul className="mt-4 grid gap-2">
                {course.ressources.map((r) => (
                  <ResourceItem key={r.id} courseId={course.id} resource={r} onRemove={onDeleteResource} />
                ))}
              </ul>
            )}

            <form onSubmit={onAddResource} className="mt-6 grid gap-4 rounded border-2 border-line bg-sheet p-4" noValidate>
              <h3 className="font-bold">Ajouter une ressource</h3>

              <fieldset className="grid gap-2">
                <legend className="sr-only">Source de la ressource</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Choice type="radio" name="mode" value="fichier" checked={mode === 'fichier'} onChange={() => { setMode('fichier'); setResourceError(''); }}>Fichier de mon appareil</Choice>
                  <Choice type="radio" name="mode" value="lien" checked={mode === 'lien'} onChange={() => { setMode('lien'); setResourceError(''); }}>Lien web</Choice>
                </div>
              </fieldset>

              {mode === 'fichier' ? (
                <>
                  <div className="grid gap-1.5">
                    <label htmlFor="r-fichier" className="font-semibold">Fichier</label>
                    <input key={fileKey} id="r-fichier" type="file" accept={FILE_ACCEPT} className="input" onChange={onPickFile} />
                    <p className="text-sm text-ink-soft">PDF, Word, PowerPoint, Excel, OpenDocument, texte, images, audio, vidéo, ZIP. 50 Mo maximum.</p>
                  </div>
                  <Field label="Titre (facultatif)" id="r-titre" value={resource.titre} onChange={(e) => setResource((r) => ({ ...r, titre: e.target.value }))} maxLength={150} hint="Sans titre, le nom du fichier est utilisé." />
                </>
              ) : (
                <>
                  <Field label="Titre" id="r-titre" value={resource.titre} onChange={(e) => setResource((r) => ({ ...r, titre: e.target.value }))} maxLength={150} />
                  <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
                    <div className="grid gap-1.5">
                      <label htmlFor="r-type" className="font-semibold">Type</label>
                      <select id="r-type" className="input" value={resource.type} onChange={(e) => setResource((r) => ({ ...r, type: e.target.value }))}>
                        {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </div>
                    <Field label="Adresse" id="r-url" type="url" value={resource.url} onChange={(e) => setResource((r) => ({ ...r, url: e.target.value }))} placeholder="https://…" hint="Collez le lien du PDF, de la vidéo ou de la page." />
                  </div>
                </>
              )}

              {resourceError && <p role="alert" className={alertClass}>{resourceError}</p>}
              <div>
                <button type="submit" className="btn btn-primary" disabled={uploading || !resourceValid}>
                  {uploading ? 'Envoi en cours…' : mode === 'fichier' ? 'Envoyer le fichier' : 'Ajouter le lien'}
                </button>
              </div>
            </form>
          </section>

          <QuizSection courseId={course.id} />
          </>
        )
      )}
    </main>
  );
}
