import { repositories } from "../../../repositories/main";
import { TModels } from "../../instance";

function OneOf(model: TModels) {
  return function (target: any, propertyKey: any) {
    const instanceKey = `_${propertyKey}`;

    const getter = function (this: any) {
      // Return the Model object fetched via repository
      // `this[instanceKey]` holds the ID string.
      const id = this[instanceKey];
      if (!id) return undefined;
      return repositories[model].findById(id, true);
    };

    const setter = function (this: any, value: any) {
      // `value` is expected to be an ID string.
      // Verify if it exists.
      if (repositories[model].findById(value) === undefined) {
        this["errors"] += `${propertyKey} must be a valid ${model},\n`;
        return;
      }

      // Store the ID in the backing field.
      // Note: `Object.defineProperty` on `this` (instance) might shadow the prototype getter/setter
      // if we are not careful.
      // But here we are assigning to `instanceKey` which is `_propertyKey`.
      // The getter/setter wraps `propertyKey`.
      // We should just set the backing field.

      this[instanceKey] = value;
    };

    Object.defineProperty(target, propertyKey, {
      get: getter,
      set: setter,
      enumerable: true,
      configurable: true
    });
  };
}

function ManyOf(model: TModels) {
  return function (target: any, propertyKey: any, descriptor?: PropertyDescriptor) {
    const instanceKey = `_${propertyKey}`;

    const getter = function (this: any) {
      return repositories[model].findAll({
        where: {
          includes: descriptor?.value
        }
      }, true);
    };

    const setter = function (this: any, value: any) {
      if (repositories[model].findById(value) === undefined) {
        this["errors"] += `${propertyKey} must be a valid ${model},\n`;
        return;
      }

      this[instanceKey] = value;
    };

    Object.defineProperty(target, propertyKey, {
      get: getter,
      set: setter,
      enumerable: true,
      configurable: true
    });
  };
}


export {
  OneOf,
  ManyOf
}
