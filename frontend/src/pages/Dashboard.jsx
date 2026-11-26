import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { BarList, Columns, LineChart, Stat } from '../components/Charts';

const Panel = ({ title, children }) => (
  <section className="rounded border-2 border-line bg-sheet p-4" aria-label={title}>
    <h2 className="mb-4 text-lg font-extrabold tracking-tight">{title}</h2>
    {children}
  </section>
);
const Empty = ({ children }) => <p className="text-ink-soft">{children}</p>;
const fmt = (value) => (value === null || value === undefined ? '—' : `${value} %`);

function StudentDashboard({ d }) {
  const r = d.resume;
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Cours suivis" value={r.cours_suivis} />
        <Stat label="Quiz passés" value={r.tentatives} />
        <Stat label="Moyenne" value={fmt(r.moyenne_pct)} />
        <Stat label="Meilleure note" value={fmt(r.meilleur_pct)} />
        <Stat label="Quiz à passer" value={r.quiz_a_passer} note="publiés, jamais tentés" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Moyenne par matière">
          {d.par_matiere.length ? <BarList items={d.par_matiere.map((m) => ({ label: m.matiere, value: m.moyenne_pct, detail: `${m.tentatives} quiz` }))} /> : <Empty>Passez un quiz pour voir vos moyennes.</Empty>}
        </Panel>
        <Panel title="Évolution de vos notes">
          {d.evolution.length ? <LineChart points={d.evolution} title="Évolution de vos notes (en %)" /> : <Empty>Votre courbe apparaîtra après votre premier quiz.</Empty>}
        </Panel>
      </div>
      <div className="mt-4">
        <Panel title="Dernières tentatives">
          {d.dernieres.length ? (
            <ul className="grid gap-2">
              {d.dernieres.map((t, i) => (
                <li key={i} className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-2 last:border-0">
                  <span><span className="font-semibold">{t.quiz}</span><span className="text-sm text-ink-soft"> · {t.cours} · {new Date(t.date).toLocaleDateString('fr-FR')}</span></span>
                  <span className="font-hand text-3xl font-bold text-pen">{t.score}/{t.total}</span>
                </li>
              ))}
            </ul>
          ) : <Empty>Aucune tentative pour le moment.</Empty>}
        </Panel>
      </div>
      <Link to="/courses" className="btn btn-primary mt-6">Voir mes recommandations</Link>
    </>
  );
}

function TeacherDashboard({ d }) {
  const r = d.resume;
  const maxInscrits = Math.max(1, ...d.par_cours.map((c) => c.inscrits));
  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Stat label="Cours" value={r.cours} note={`${r.cours_publies} publiés`} />
        <Stat label="Élèves inscrits" value={r.eleves} />
        <Stat label="Quiz" value={r.quiz} />
        <Stat label="Tentatives" value={r.tentatives} />
        <Stat label="Moyenne" value={fmt(r.moyenne_pct)} />
        <Stat label="Réussite" value={fmt(r.taux_reussite_pct)} note="notes de 50 % et plus" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Répartition des notes">
          {r.tentatives ? <Columns items={d.distribution} title="Nombre de tentatives par tranche de note" /> : <Empty>Les notes apparaîtront dès que vos élèves passeront un quiz.</Empty>}
        </Panel>
        <Panel title="Activité des 14 derniers jours">
          <Columns items={d.activite} title="Nombre de tentatives par jour" />
        </Panel>
        <Panel title="Résultats par quiz">
          {d.par_quiz.length ? (
            <BarList items={d.par_quiz.map((q) => ({ label: q.titre, value: q.moyenne_pct, detail: `${q.tentatives} tentative${q.tentatives > 1 ? 's' : ''} · réussite ${fmt(q.taux_reussite_pct)}` }))} />
          ) : <Empty>Aucun quiz pour le moment.</Empty>}
        </Panel>
        <Panel title="Élèves inscrits par cours">
          {d.par_cours.length ? <BarList items={d.par_cours.map((c) => ({ label: c.titre, value: c.inscrits }))} suffix="" max={maxInscrits} /> : <Empty>Aucun cours pour le moment.</Empty>}
        </Panel>
      </div>
      <div className="mt-4">
        <Panel title="Questions les plus difficiles">
          {d.questions_difficiles.length ? (
            <ul className="grid gap-3">
              {d.questions_difficiles.map((q) => (
                <li key={q.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{q.enonce}</p>
                    <p className="text-sm text-ink-soft">{q.quiz} · {q.reponses} réponse{q.reponses > 1 ? 's' : ''}</p>
                  </div>
                  <span className="font-hand text-3xl font-bold text-pen">{q.taux_reussite_pct} %</span>
                </li>
              ))}
            </ul>
          ) : <Empty>Pas encore assez de réponses pour classer les questions.</Empty>}
        </Panel>
      </div>
    </>
  );
}

function AdminDashboard({ d }) {
  const { etudiants, enseignants } = d.utilisateurs;
  const pending = etudiants.en_attente + enseignants.en_attente;
  const maxTop = Math.max(1, ...d.top_cours.map((c) => c.inscrits));
  const maxMatiere = Math.max(1, ...d.cours_par_matiere.map((c) => c.n));
  return (
    <>
      {(pending > 0 || d.enseignants_sans_attestation > 0) && (
        <div className="mb-6 rounded border-2 border-pen bg-sheet p-4" role="status">
          {pending > 0 && <p className="font-semibold">{pending} inscription{pending > 1 ? 's' : ''} en attente de validation. <Link to="/admin" className="underline decoration-pen decoration-2 underline-offset-4">Traiter les demandes</Link></p>}
          {d.enseignants_sans_attestation > 0 && <p className="text-pen font-semibold">{d.enseignants_sans_attestation} enseignant{d.enseignants_sans_attestation > 1 ? 's' : ''} sans attestation de CAPES.</p>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Stat label="Élèves" value={etudiants.valide} note={`${etudiants.total} inscrits`} />
        <Stat label="Enseignants" value={enseignants.valide} note={`${enseignants.total} inscrits`} />
        <Stat label="Cours publiés" value={d.cours.publies} note={`${d.cours.total} au total`} />
        <Stat label="Quiz publiés" value={d.quiz.publies} note={`${d.quiz.total} au total`} />
        <Stat label="Inscriptions aux cours" value={d.inscriptions} />
        <Stat label="Tentatives" value={d.tentatives.total} note={`moyenne ${fmt(d.tentatives.moyenne_pct)}`} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Tentatives de quiz (14 jours)"><Columns items={d.activite_tentatives} title="Tentatives par jour" /></Panel>
        <Panel title="Inscriptions aux cours (14 jours)"><Columns items={d.activite_inscriptions} title="Inscriptions par jour" /></Panel>
        <Panel title="Cours les plus suivis">
          {d.top_cours.length ? <BarList items={d.top_cours.map((c) => ({ label: c.titre, value: c.inscrits, detail: c.matiere }))} suffix="" max={maxTop} /> : <Empty>Aucun cours publié.</Empty>}
        </Panel>
        <Panel title="Cours publiés par matière">
          {d.cours_par_matiere.length ? <BarList items={d.cours_par_matiere.map((c) => ({ label: c.matiere, value: c.n }))} suffix="" max={maxMatiere} /> : <Empty>Aucun cours publié.</Empty>}
        </Panel>
      </div>
    </>
  );
}

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.stats().then(setData).catch((err) => setError(err.message));
  }, []);

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <h1 className="text-3xl font-extrabold tracking-tight">Tableau de bord</h1>
      <p className="mt-2 mb-6 text-ink-soft">
        {data?.role === 'etudiant' && 'Votre progression, matière par matière.'}
        {data?.role === 'enseignant' && 'Les résultats de vos élèves et l’activité de vos cours.'}
        {data?.role === 'admin' && 'Vue d’ensemble de la plateforme.'}
      </p>
      {error && <p role="alert" className="border-l-4 border-pen bg-sheet px-3 py-2 font-semibold text-pen">{error}</p>}
      {!data && !error && <p className="text-ink-soft">Chargement…</p>}
      {data?.role === 'etudiant' && <StudentDashboard d={data} />}
      {data?.role === 'enseignant' && <TeacherDashboard d={data} />}
      {data?.role === 'admin' && <AdminDashboard d={data} />}
    </main>
  );
}
