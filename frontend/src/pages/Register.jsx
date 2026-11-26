import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import AuthCard from '../components/AuthCard';
import Field from '../components/Field';
import Choice from '../components/Choice';
import PasswordRules from '../components/PasswordRules';
import { checkPassword } from '../lib/password';

const ROLES = [
  ['etudiant', 'Étudiant'],
  ['enseignant', 'Enseignant'],
];

const YEARS = [
  ['lycee_1', '1ère année'],
  ['lycee_2', '2ème année'],
  ['lycee_3', '3ème année'],
  ['lycee_bac', 'Bac'],
];

const toggle = (list, setList, value) =>
  setList(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);

export default function Register() {
  const { user, register } = useAuth();
  const [form, setForm] = useState({ nom: '', email: '', mot_de_passe: '', role: 'etudiant' });
  const [annee, setAnnee] = useState(''); // lycee_1, lycee_2, lycee_3 ou lycee_bac
  const [matiere, setMatiere] = useState(null); // identifiant de la matière (une seule)
  const [niveaux, setNiveaux] = useState([]); // codes
  const [attestation, setAttestation] = useState(null); // fichier PDF, JPG ou PNG
  const [attestationKey, setAttestationKey] = useState(0);
  const [reference, setReference] = useState({ niveaux: [], matieres: [] });
  const [referenceError, setReferenceError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    api.reference().then(setReference).catch((err) => setReferenceError(err.message));
  }, []);

  if (user) return <Navigate to="/profile" replace />;

  const isTeacher = form.role === 'enseignant';
  const onPickAttestation = (e) => {
    const picked = e.target.files?.[0] || null;
    setError('');
    if (picked && picked.size > 10 * 1024 * 1024) {
      setAttestation(null);
      setAttestationKey((k) => k + 1);
      setError('Attestation trop volumineuse (10 Mo maximum).');
      return;
    }
    setAttestation(picked);
  };

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const niveauEtudiant = annee;

  const passwordValid = Object.values(checkPassword(form.mot_de_passe, form.nom)).every(Boolean);
  const baseValid = form.nom.trim() && form.email.trim() && passwordValid;
  const profileValid = isTeacher ? matiere !== null && niveaux.length > 0 && Boolean(attestation) : Boolean(niveauEtudiant);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      let payload;
      if (isTeacher) {
        // Un enseignant envoie son attestation de CAPES : formulaire multipart
        payload = new FormData();
        Object.entries(form).forEach(([key, value]) => payload.append(key, value));
        payload.append('matiere_id', String(matiere));
        payload.append('niveaux', JSON.stringify(niveaux));
        payload.append('attestation', attestation);
      } else {
        payload = { ...form, niveau: niveauEtudiant };
      }
      await register(payload);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthCard title="Demande envoyée" subtitle="Votre inscription est enregistrée.">
        <p>
          Un administrateur doit valider votre compte avant votre première connexion. Revenez vous connecter
          un peu plus tard : si votre demande est acceptée, vous accéderez à votre espace.
        </p>
        <Link to="/login" className="btn btn-primary mt-6">Aller à la connexion</Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      wide
      title="Créer un compte"
      subtitle="Choisissez votre rôle, puis indiquez votre année ou vos classes. Un administrateur valide chaque inscription."
      footer={<>Déjà inscrit ? <Link to="/login" className="font-semibold underline decoration-pen decoration-2 underline-offset-4">Se connecter</Link></>}
    >
      <form onSubmit={onSubmit} className="grid gap-5" noValidate>
        <fieldset className="grid gap-2">
          <legend className="font-semibold">Je suis</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLES.map(([value, label]) => (
              <Choice key={value} type="radio" name="role" value={value} checked={form.role === value} onChange={onChange}>
                {label}
              </Choice>
            ))}
          </div>
        </fieldset>

        {!isTeacher && (
          <fieldset className="grid gap-2">
            <legend className="font-semibold">Mon année au lycée</legend>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {YEARS.map(([code, label]) => (
                <Choice key={code} type="radio" name="annee" value={code} checked={annee === code} onChange={() => setAnnee(code)}>
                  {label}
                </Choice>
              ))}
            </div>
          </fieldset>
        )}

        {isTeacher && (
          <>
            {referenceError && (
              <p role="alert" className="border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">
                Impossible de charger les matières et les niveaux : {referenceError}
              </p>
            )}
            <fieldset className="grid gap-2">
              <legend className="font-semibold">Ma matière</legend>
              <p className="text-sm text-ink-soft">Un enseignant n’enseigne qu’une seule matière, dans un ou plusieurs niveaux.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {reference.matieres.map((m) => (
                  <Choice key={m.id} type="radio" name="matiere" value={m.id} checked={matiere === m.id} onChange={() => setMatiere(m.id)}>
                    {m.nom}
                  </Choice>
                ))}
              </div>
            </fieldset>

            <fieldset className="grid gap-2">
              <legend className="font-semibold">Niveaux enseignés</legend>
              <p className="text-sm text-ink-soft">Choisissez au moins un niveau.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {reference.niveaux.map((n) => (
                  <Choice key={n.code} name="niveaux" value={n.code} checked={niveaux.includes(n.code)} onChange={() => toggle(niveaux, setNiveaux, n.code)}>
                    {n.libelle}
                  </Choice>
                ))}
              </div>
            </fieldset>

            <div className="grid gap-1.5">
              <label htmlFor="attestation" className="font-semibold">Attestation de CAPES</label>
              <input key={attestationKey} id="attestation" type="file" accept=".pdf,.jpg,.jpeg,.png" className="input" onChange={onPickAttestation} required />
              <p className="text-sm text-ink-soft">PDF, JPG ou PNG, 10 Mo maximum. Un administrateur la vérifie avant de valider votre compte.</p>
            </div>
          </>
        )}

        <Field label="Nom complet" id="nom" name="nom" autoComplete="name" value={form.nom} onChange={onChange} required />
        <Field label="Adresse e-mail" id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} required />
        <Field label="Mot de passe" id="mot_de_passe" name="mot_de_passe" type="password" autoComplete="new-password" value={form.mot_de_passe} onChange={onChange} required />
        <PasswordRules password={form.mot_de_passe} fullName={form.nom} />

        {error && <p role="alert" className="border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{error}</p>}
        <button type="submit" className="btn btn-primary" disabled={busy || !baseValid || !profileValid}>
          {busy ? 'Envoi…' : 'Envoyer ma demande'}
        </button>
      </form>
    </AuthCard>
  );
}
