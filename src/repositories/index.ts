import ModelInstance, { models } from "../models/instance";
import Model from "../models";
import Database from "../database";

type ModelNames = keyof typeof models;

class Repository<T extends Model> {
  db: Database;
  model: ModelNames;
  tableName: string;

  constructor(model: ModelNames) {
    this.model = model;
    this.db = Database.getInstance();

    const ModelClass = models[model];
    // @ts-ignore
    this.tableName = ModelClass.tableName;
    if (!this.tableName) {
        throw new Error(`Model ${String(model)} does not have a tableName defined.`);
    }
  }

  findById(id: string, getModel = false): T | ReturnType<T["getAll"]> | undefined {
    const query = this.db.getDb().query(`SELECT * FROM ${this.tableName} WHERE id = $id`);
    const result = query.get({ $id: id }) as any;

    if (!result) return undefined;

    // Always hydrate to ensure we have a valid Model instance to call getters/getAll on
    const instance = this.hydrate(result);

    if (getModel) {
        return instance;
    }

    // Return the DTO
    return instance.getAll;
  }

  findAll({
    where,
    limit,
    offset,
    order,
  }: {
    where?: { [key: string]: any } | { includes: { [key: string]: any[] } };
    limit?: number;
    offset?: number;
    order?: { [key: string]: "ASC" | "DESC" };
  },
    getModel = false): (T | ReturnType<T["getAll"]>)[] {

    let sql = `SELECT * FROM ${this.tableName}`;
    const params: any = {};
    const conditions: string[] = [];

    if (where) {
        Object.keys(where).forEach((key) => {
          if (key === "includes") {
            const ids = (where as any)["includes"];
            if (Array.isArray(ids) && ids.length > 0) {
                 const placeholders = ids.map((_, i) => `$inc${i}`).join(", ");
                 conditions.push(`id IN (${placeholders})`);
                 ids.forEach((val, i) => {
                     params[`$inc${i}`] = val;
                 });
            } else {
                conditions.push("1 = 0");
            }

          } else {
              conditions.push(`${key} = $${key}`);
              params[`$${key}`] = (where as any)[key];
          }
        });
    }

    if (conditions.length > 0) {
        sql += " WHERE " + conditions.join(" AND ");
    }

    if (order) {
        const orderClauses = Object.keys(order).map(key => {
            return `${key} ${(order as any)[key]}`;
        });
        sql += " ORDER BY " + orderClauses.join(", ");
    }

    if (limit) {
        sql += ` LIMIT $limit`;
        params[`$limit`] = limit;
    }

    if (offset) {
        sql += ` OFFSET $offset`;
        params[`$offset`] = offset;
    }

    const query = this.db.getDb().query(sql);
    const results = query.all(params) as any[];

    // Hydrate all
    const instances = results.map(r => this.hydrate(r));

    if (getModel) {
        return instances;
    }

    return instances.map(i => i.getAll);
  }

  create(item: Partial<T>): void {
    const instance = new ModelInstance();
    const modelInstance = instance.getInstance<T>(models[this.model] as any);

    modelInstance.create = item as any;

    if (modelInstance.errors !== "") throw new Error(modelInstance.errors);

    const ModelClass = models[this.model];
    // @ts-ignore
    const columns = ModelClass.columns;

    const insertData: any = {};
    columns.forEach((col: any) => {
        let val = (modelInstance as any)[col.name];

        if (typeof val === 'object' && val !== null && 'id' in val) {
             val = val.id;
        } else if (val === undefined || val === null) {
             const backingField = `_${col.name}`;
             if ((modelInstance as any)[backingField] !== undefined) {
                 val = (modelInstance as any)[backingField];
             }
        }

        insertData[`$${col.name}`] = val;
    });

    const colNames = columns.map((c: any) => c.name).join(", ");
    const placeholders = columns.map((c: any) => `$${c.name}`).join(", ");

    const sql = `INSERT INTO ${this.tableName} (${colNames}) VALUES (${placeholders})`;
    this.db.getDb().run(sql, insertData);
  }

  update(id: string, item: Partial<T>): void {
    // We need the model instance to call edit()
    // findById with getModel=true
    const current = this.findById(id, true) as T | undefined;
    if (!current) return;

    const error = current.edit(item as any);

    if (current.errors) {
        return;
    }

    const ModelClass = models[this.model];
    // @ts-ignore
    const columns = ModelClass.columns;

    const setClauses: string[] = [];
    const params: any = { $id: id };

    columns.forEach((col: any) => {
        if (col.name === 'id') return;

        let val = (current as any)[col.name];

        if (typeof val === 'object' && val !== null && 'id' in val) {
             val = val.id;
        } else if (val === undefined || val === null) {
             const backingField = `_${col.name}`;
             if ((current as any)[backingField] !== undefined) {
                 val = (current as any)[backingField];
             }
        }

        setClauses.push(`${col.name} = $${col.name}`);
        params[`$${col.name}`] = val;
    });

    const sql = `UPDATE ${this.tableName} SET ${setClauses.join(", ")} WHERE id = $id`;
    this.db.getDb().run(sql, params);
  }

  delete(id: string): void {
    const sql = `DELETE FROM ${this.tableName} WHERE id = $id`;
    this.db.getDb().run(sql, { $id: id });
  }

  private hydrate(data: any): T {
    const instance = new ModelInstance();
    const modelInstance = instance.getInstance<T>(models[this.model] as any);

    Object.keys(data).forEach(key => {
        try {
            (modelInstance as any)[key] = data[key];
        } catch (e) {
            console.error(`Error hydrating key ${key} for model ${String(this.model)}`, e);
        }
    });

    return modelInstance;
  }
}

export default Repository;
