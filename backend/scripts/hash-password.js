// Makes the ADMIN_PASSWORD_HASH line for .env:   npm run hash-password
// Type the admin password when asked (it is not shown), then copy the printed line into .env.
import { createInterface } from 'node:readline';
import { hashPassword } from '../src/auth/password.js';

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.startsWith(question)) rl.output.write(s);
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

const password = await askHidden('Admin password: ');
if (password.length < 8) {
  console.error('Use at least 8 characters (a long random password is best).');
  process.exit(1);
}
console.log(`\nADMIN_PASSWORD_HASH=${await hashPassword(password)}`);
