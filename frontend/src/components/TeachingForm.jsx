import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import Choice from './Choice';
import { Check } from './Marks';

const toggle = (list, setList, value) =>
  setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

// L'enseignant garde une seule matière et peut modifier ses niveaux.
export default function TeachingForm({ user, setUser }) {
  const [reference, setReference] = useState({ niveaux: [], matieres: [] });
  const [referenceError, setReferenceError] = useState('');
  const [matiere, setMatiere] = useState(user.matiere_ids?.[0] ?? null);
  const [niveaux, setNiveaux] = useState((user.niveaux || []).map((n) => n.code));
  const [status, setStatus] = useState({ type: '', message: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.reference().then(setReference).catch((err) => setReferenceError(err.message));
  }, []);

  // Seuls les niveaux encore proposés peuvent être cochés.
  useEffect(() => {
    if (reference.niveaux.length === 0) return;
    setNiveaux((current) => current.filter((code) => reference.niveaux.some((n) => n.code === code)));
  }, [reference]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      setUser(await api.updateTeaching({ matiere_id: matiere, niveaux }));
      setStatus({ type: 'ok', message: 'Enseignement mis à jour.' });
    } catch (err) {
      setStatus({ type: 'error', message: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="mt-10 grid gap-5 border-t-2 border-line pt-8" noValidate>
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight">Mon enseignement</h2>
        <p className="mt-1 text-ink-soft">Une seule matière, dans un ou plusieurs niveaux. Vous ne créez des cours que dans cette matière.</p>
      </div>

      {referenceError && <p role="alert" className="border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{referenceError}</p>}

      <fieldset className="grid gap-2">
        <legend className="font-semibold">Ma matière</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {reference.matieres.map((m) => (
            <Choice key={m.id} type="radio" name="matiere" value={m.id} checked={matiere === m.id} onChange={() => { setStatus({ type: '', message: '' }); setMatiere(m.id); }}>{m.nom}</Choice>
          ))}
        </div>
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="font-semibold">Niveaux enseignés</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {reference.niveaux.map((n) => (
            <Choice key={n.code} name="niveaux" value={n.code} checked={niveaux.includes(n.code)} onChange={() => { setStatus({ type: '', message: '' }); toggle(niveaux, setNiveaux, n.code); }}>{n.libelle}</Choice>
          ))}
        </div>
      </fieldset>

      <div aria-live="polite">
        {status.type === 'ok' && <p className="flex items-center gap-2 font-semibold text-ok"><Check className="h-5 w-5" />{status.message}</p>}
        {status.type === 'error' && <p role="alert" className="border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{status.message}</p>}
        {matiere === null && <p className="text-sm text-ink-soft">Choisissez votre matière.</p>}
        {niveaux.length === 0 && <p className="text-sm text-ink-soft">Choisissez au moins un niveau.</p>}
      </div>

      <div>
        <button type="submit" className="btn btn-primary" disabled={busy || matiere === null || niveaux.length === 0}>
          Enregistrer mon enseignement
        </button>
      </div>
    </form>
  );
}
