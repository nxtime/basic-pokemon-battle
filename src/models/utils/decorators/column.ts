export interface ColumnDefinition {
  name: string;
  type: string; // "string" | "number" | "boolean" | "json"
  required?: boolean;
  default?: any;
  isId?: boolean;
}

function Column(options: {
  type: "number" | "string" | "boolean" | Array<any>;
  required?: boolean,
  default?: any,
  condition?: (_val: number, _conditionalVal: number) => boolean
}) {
  return function (target: any, propertyKey: any) {
    const instanceKey = `_${propertyKey}`;
    let value: any;

    // --- Metadata Collection ---
    const constructor = target.constructor;
    if (!constructor.columns) {
      constructor.columns = [];
    }

    // Check if duplicate (can happen if file reloaded or inherited?)
    // Actually, decorators run once per class definition.
    // Inheritance: if Child extends Parent, Child inherits Parent.columns.
    // But modifying Child.columns (via push) modifies Parent.columns if they reference same array!
    // We must ensure 'columns' is own property of constructor.
    if (!Object.hasOwnProperty.call(constructor, "columns")) {
        // Clone from parent or start fresh
        constructor.columns = [...(constructor.columns || [])];
    }

    // Map TS types to SQL friendly types (simplified)
    let sqlType = "string";
    if (options.type === "number") sqlType = "number";
    else if (options.type === "boolean") sqlType = "boolean";
    else if (Array.isArray(options.type)) sqlType = "string"; // Enum as string

    constructor.columns.push({
      name: propertyKey,
      type: sqlType,
      required: options.required,
      default: options.default,
      isId: false
    });
    // ---------------------------

    if (options?.default !== undefined) {
      value = options?.default;
    }

    function setter(this: any, newVal: unknown) {
      let errorMessages = "";

      if (!options.required && (newVal === undefined || newVal === null)) {
         this[instanceKey] = newVal;
         return;
      }

      if (options?.required && (newVal === undefined || newVal === null || newVal === "")) {
        errorMessages += `${propertyKey}(${options.type}) is required,\n`;

      } else if (typeof newVal !== typeof options.type && !Array.isArray(options.type) && typeof options.type !== "object") {
         if (options.type === "number" && typeof newVal !== "number") {
             errorMessages += `${propertyKey} must be a number,\n`;
         } else if (options.type === "string" && typeof newVal !== "string") {
             errorMessages += `${propertyKey} must be a string,\n`;
         } else if (options.type === "boolean" && typeof newVal !== "boolean") {
             errorMessages += `${propertyKey} must be a boolean,\n`;
         }
      } else if (Array.isArray(options.type)) {
          if (!options.type.includes(newVal))
            errorMessages += `${propertyKey} must be one of the following: ${options.type.join(", ")},\n`;
      }


      if (errorMessages !== "") {
        this["errors"] += errorMessages;
        return;
      }

      this[instanceKey] = newVal;
    };

    const getter = function (this: any) {
      return this[instanceKey] ?? value
    }

    Object.defineProperty(target, propertyKey, {
      get: getter,
      set: setter,
      configurable: true
    });
  };
}

function Id() {
  return function (target: any, propertyKey: any, descriptor?: TypedPropertyDescriptor<number>) {
    let value: any;

    // --- Metadata Collection ---
    const constructor = target.constructor;
    if (!constructor.columns) {
      constructor.columns = [];
    }
     if (!Object.hasOwnProperty.call(constructor, "columns")) {
        constructor.columns = [...(constructor.columns || [])];
    }

    const existing = constructor.columns.find((c: any) => c.name === propertyKey);
    if (!existing) {
        constructor.columns.push({
            name: propertyKey,
            type: "string",
            required: true,
            isId: true
        });
    } else {
        existing.isId = true;
    }
    // ---------------------------

    const setter = () => {
      value = Math.ceil(Math.random() * 999999999);
    };

    Object.defineProperty(target, propertyKey, {
      get: () => value,
      set: setter
    });
  };
}

export {
  Column,
  Id
}
