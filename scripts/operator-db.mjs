import { Client } from "pg";
import { DatabaseSync } from "node:sqlite";
export async function operatorDb(url) {
  if (!/^postgres(?:ql)?:\/\//.test(url))
    return new DatabaseSync(url.replace(/^file:/, ""), { timeout: 10000 });
  const client = new Client({ connectionString: url });
  await client.connect();
  return {
    prepare(sql) {
      let i = 0;
      const text = sql.replace(/\?/g, () => "$" + ++i);
      return {
        run: (...args) => client.query(text, args),
        get: async (...args) => (await client.query(text, args)).rows[0],
      };
    },
    exec: (s) => client.query(s === "BEGIN IMMEDIATE" ? "BEGIN" : s),
    close: () => client.end(),
  };
}
