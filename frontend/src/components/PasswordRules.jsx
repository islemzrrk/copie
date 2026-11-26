import { PASSWORD_RULES, checkPassword } from '../lib/password';
import { Check } from './Marks';

// Liste des règles du mot de passe, cochées en direct pendant la saisie.
export default function PasswordRules({ password, fullName }) {
  const checks = checkPassword(password, fullName);
  return (
    <ul className="grid gap-1 text-sm" aria-label="Règles du mot de passe">
      {PASSWORD_RULES.map(([key, label]) => (
        <li key={key} className={`flex items-center gap-2 ${checks[key] ? 'font-semibold text-ok' : 'text-ink-soft'}`}>
          {checks[key] ? <Check className="h-4 w-4 shrink-0" /> : <span className="grid h-4 w-4 shrink-0 place-items-center" aria-hidden="true">·</span>}
          <span>{label}<span className="sr-only">{checks[key] ? ' : respecté' : ' : à respecter'}</span></span>
        </li>
      ))}
    </ul>
  );
}
