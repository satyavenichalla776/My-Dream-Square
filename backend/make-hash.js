const bcrypt = require("bcryptjs");
const readline = require("readline");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

rl.question("Type the admin password: ", (password) => {
  if (password.length < 12) {
    console.log("Too short. Use at least 12 characters.");
  } else {
    const hash = bcrypt.hashSync(password, 12);
    console.log("\nYour hash (copy this line):\n" + hash);
  }
  rl.close();
});