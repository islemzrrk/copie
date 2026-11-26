import { useState } from 'react';
import { api } from '../lib/api';
import { openInTab } from '../lib/files';
import { Check } from './Marks';

const MAX = 10 * 1024 * 1024; // 10 Mo

// Attestation de CAPES de l'enseignant : consultation et remplacement.
export default function AttestationCard({ user, setUser }) {
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const attestation = user.attestation;

  const view = async () => {
    setError('');
    try {
      await openInTab(() => api.downloadAttestation(true), 'attestation');
    } catch (err) {
      setError(err.message);
    }
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setOk(false);
    if (!file) return;
    if (file.size > MAX) return setError('Attestation trop volumineuse (10 Mo maximum).');
    setError('');
    setBusy(true);
    try {
      const data = new FormData();
      data.append('attestation', file);
      setUser(await api.uploadAttestation(data));
      setOk(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-10 grid gap-3 border-t-2 border-line pt-8" aria-labelledby="attestation-titre">
      <h2 id="attestation-titre" className="text-2xl font-extrabold tracking-tight">Attestation de CAPES</h2>
      {attestation ? (
        <p>
          Déposée : <span className="font-semibold">{attestation.nom}</span>
          {attestation.date && <span className="text-ink-soft"> · le {new Date(attestation.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>}
        </p>
      ) : (
        <p className="font-semibold text-pen">Aucune attestation déposée. Déposez-la pour que votre compte puisse être vérifié.</p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {attestation && <button type="button" className="btn btn-ghost btn-sm" onClick={view}>Voir mon attestation</button>}
        <label className={`btn btn-primary btn-sm cursor-pointer ${busy ? 'opacity-50' : ''}`}>
          {attestation ? 'Remplacer le fichier' : 'Déposer mon attestation'}
          <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={upload} disabled={busy} />
        </label>
      </div>
      <p className="text-sm text-ink-soft">PDF, JPG ou PNG, 10 Mo maximum. Seuls vous et les administrateurs pouvez la consulter.</p>

      <div aria-live="polite">
        {ok && <p className="flex items-center gap-2 font-semibold text-ok"><Check className="h-5 w-5" /> Attestation enregistrée.</p>}
        {error && <p role="alert" className="border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{error}</p>}
      </div>
    </section>
  );
}
