import { Database as BunDatabase } from "bun:sqlite";
import Model from "../models";
import { ColumnDefinition } from "../models/utils/decorators/column";

class Database {
  private static instance: Database;
  private db: BunDatabase;

  private constructor() {
    this.db = new BunDatabase("db.sqlite", { create: true });
  }

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  public getDb(): BunDatabase {
    return this.db;
  }

  // Use Model type for input
  public init(models: (typeof Model)[]) {
    models.forEach((model) => {
      const tableName = model.tableName;
      const columns = model.columns;

      if (!tableName || !columns) {
        console.warn(`Model ${model.name} missing tableName or columns definition.`);
        return;
      }

      const columnDefs = columns.map((col: ColumnDefinition) => {
        let def = `${col.name} `;

        switch (col.type) {
            case "number": def += "REAL"; break;
            case "boolean": def += "INTEGER"; break;
            case "string": def += "TEXT"; break;
            case "json": def += "TEXT"; break;
            default: def += "TEXT";
        }

        if (col.isId) {
            def += " PRIMARY KEY";
        }

        return def;
      });

      const createTableSQL = `CREATE TABLE IF NOT EXISTS ${tableName} (${columnDefs.join(", ")});`;
      console.log(`Initializing table: ${tableName}`);
      this.db.run(createTableSQL);
    });
  }
}

export default Database;
