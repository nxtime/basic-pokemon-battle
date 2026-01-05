import { Column, ColumnDefinition } from "./utils/decorators/column";
import { generateUUID } from "./utils/generators";

export type ModelDefault = "create" | "edit" | "getAll" | "select" | "errors" | "tableName" | "columns";

type JoinWithSpace<T extends string, U extends string> = `${T} ${U}`;

type OmitModelDefault<T> = Omit<T, ModelDefault>;

type PossibleKeys<T> = T extends keyof OmitModelDefault<T>
  ? T
  : T extends `${infer U} ${infer V}`
  ? JoinWithSpace<U, PossibleKeys<V>>
  : never;

class Model {
  static tableName: string;
  static columns: ColumnDefinition[];

  errors: string = "";
  constructor() { }

  @Column({ type: "string", required: true })
  id: string;

  get getAll(): Record<string, any> {
    // Dynamic implementation using metadata
    const constructor = this.constructor as typeof Model;
    const columns = constructor.columns || [];

    // If no columns defined (e.g. base model not extended properly?), fallback to id
    if (columns.length === 0) {
         return { id: this.id };
    }

    const result: Record<string, any> = {};
    columns.forEach(col => {
        // Access property to ensure getters are invoked (if any)
        result[col.name] = (this as any)[col.name];
    });

    return result;
  }

  select(item: { [Key in keyof Partial<OmitModelDefault<typeof this>>]: boolean } | PossibleKeys<typeof this>) {
    if (!item) return this.getAll;

    if (typeof item === "string") {
      const items = item.split(" ");

      if (items.length === 1) return {
        [item]: (this as any)[item]
      };

      return items.map((key) => (this as any)[key]);
    }

    return Object.keys(item).reduce((acc, key) => {
      // @ts-ignore
      acc[key] = (this as any)[key];
      return acc;
    }, {} as Record<string, any>);
  }

  set create(item: Partial<this>) {
    this.id = generateUUID();

    Object.keys(item).forEach((key) => {
       if (key === "id") return;

       if (key in this) {
          (this as any)[key] = (item as any)[key];
       }
    });
  }

  edit(item: Partial<this>) {
    Object.entries(item).forEach(([key, value]) => {
      if (key in this) {
          (this as any)[key] = value;
      }
    });

    return this.errors ? this.errors : `${Object.keys(item).join(", ") ?? "item"} was successfully updated`;
  }
}

export default Model;
