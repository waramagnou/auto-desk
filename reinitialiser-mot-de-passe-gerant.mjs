
import { createClient } from '@supabase/supabase-js';
import nextEnv from '@next/env';
import { stdin, stdout } from 'node:process';

const { loadEnvConfig } = nextEnv;

// Charge les variables de .env.local à la racine du projet Next.js.
loadEnvConfig(process.cwd());

const USER_ID = '8cef443b-aff4-4b4e-b6b4-a8225de47972';
const EXPECTED_EMAIL = 'gerant@gmail.com';

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;

const secretKey =
  process.env.SUPABASE_SECRET_KEY ??
  process.env.SUPABASE_SERVICE_ROLE_KEY;

// Vérification des variables d'environnement.
if (!supabaseUrl || !secretKey) {
  console.error(
    'Configuration manquante : vérifie NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SECRET_KEY dans .env.local.'
  );
  process.exit(1);
}

let parsedUrl;

try {
  parsedUrl = new URL(supabaseUrl);
} catch {
  console.error(
    'NEXT_PUBLIC_SUPABASE_URL / SUPABASE_URL n’est pas une URL valide.'
  );
  process.exit(1);
}

// Connexion administrative à Supabase.
// La clé secrète ne sera jamais affichée.
const supabaseAdmin = createClient(supabaseUrl, secretKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

// Fonction permettant de saisir un mot de passe
// sans afficher les caractères dans le terminal.
function askHidden(question) {
  return new Promise((resolve, reject) => {
    // Repli pour les terminaux sans prise en charge
    // de la saisie masquée.
    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      let value = '';
      stdout.write(`${question} (saisie visible dans ce terminal) `);
      stdin.setEncoding('utf8');

      const onData = (chunk) => {
        value += chunk;

        if (value.includes('\n')) {
          stdin.off('data', onData);
          resolve(value.replace(/[\r\n]+$/, ''));
        }
      };

      stdin.on('data', onData);
      return;
    }

    stdout.write(question);
    let value = '';

    const cleanup = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
    };

    const onData = (buffer) => {
      for (const character of buffer.toString('utf8')) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Opération annulée.'));
          return;
        }

        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(value);
          return;
        }

        if (character === '\u007f' || character === '\b') {
          if (value.length > 0) {
            value = value.slice(0, -1);
            stdout.write('\b \b');
          }
          continue;
        }

        if (character >= ' ' && character !== '\u007f') {
          value += character;
          stdout.write('*');
        }
      }
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

// Fonction principale.
async function main() {
  console.log(
    'Réinitialisation du mot de passe du compte Gérant AutoDesk'
  );

  console.log(`Projet Supabase ciblé : ${parsedUrl.host}`);
  console.log(`Compte ciblé : ${EXPECTED_EMAIL}`);
  console.log('Vérification de l’identifiant du compte…');

  // Vérifie l'existence du compte avant toute modification.
  const { data: lookup, error: lookupError } =
    await supabaseAdmin.auth.admin.getUserById(USER_ID);

  if (lookupError) {
    throw new Error(
      `Impossible de retrouver le compte : ${lookupError.message}`
    );
  }

  // Vérification de sécurité : l'ID doit correspondre au bon e-mail.
  const actualEmail = lookup.user?.email?.toLowerCase();

  if (actualEmail !== EXPECTED_EMAIL.toLowerCase()) {
    throw new Error(
      `Sécurité : l’identifiant indiqué correspond à « ${
        actualEmail ?? 'aucun e-mail'
      } », pas à « ${EXPECTED_EMAIL} ». Aucun changement effectué.`
    );
  }

  // Saisie du nouveau mot de passe.
  const password = await askHidden(
    'Nouveau mot de passe (8 caractères minimum) : '
  );

  if (password.length < 8) {
    throw new Error(
      'Le mot de passe doit contenir au moins 8 caractères. Aucun changement effectué.'
    );
  }

  // Confirmation du nouveau mot de passe.
  const confirmation = await askHidden(
    'Confirme le nouveau mot de passe : '
  );

  if (password !== confirmation) {
    throw new Error(
      'Les deux saisies ne correspondent pas. Aucun changement effectué.'
    );
  }

  // Mise à jour du mot de passe dans Supabase Auth.
  const { error: updateError } =
    await supabaseAdmin.auth.admin.updateUserById(
      USER_ID,
      { password }
    );

  if (updateError) {
    throw new Error(
      `Supabase n’a pas pu modifier le mot de passe : ${updateError.message}`
    );
  }

  console.log(
    `Mot de passe mis à jour avec succès pour ${EXPECTED_EMAIL}.`
  );

  console.log(
    'Tu peux maintenant te connecter à AutoDesk avec ce nouveau mot de passe.'
  );
}

// Gestion des erreurs.
main().catch((error) => {
  console.error(`\nÉchec : ${error.message}`);
  process.exitCode = 1;
});
