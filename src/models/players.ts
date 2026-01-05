import Model from ".";
import { Column } from "./utils/decorators/column";

export class PlayersModel extends Model {
  static tableName = "players";

  @Column({ type: "string", required: true })
  playerName: string;

  @Column({ type: "number", required: false, default: 0 })
  pokemons: number = 0;
}