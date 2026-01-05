import Repository from ".";
import { models } from "../models/instance";
import Database from "../database";
import { PokemonsModel } from "../models/pokemons";
import { PlayersModel } from "../models/players";
import { BattlesModel } from "../models/battles";

// Define interface for repositories
interface Repositories {
  pokemon: Repository<PokemonsModel>;
  player: Repository<PlayersModel>;
  battle: Repository<BattlesModel>;
  [key: string]: Repository<any>; // Fallback
}

const repositories: Repositories = {} as any;

const initializeRepositories = () => {
  // Initialize Database Tables
  const db = Database.getInstance();
  // @ts-ignore
  db.init(Object.values(models));

  (Object.keys(models) as (keyof typeof models)[]).map((model) => {
    // We cast to any here because we are assigning dynamically,
    // but the consumers will see the typed `repositories` object.
    repositories[model] = new Repository(model) as any;
  })
  return repositories;
}


export {
  repositories,
  initializeRepositories
}
