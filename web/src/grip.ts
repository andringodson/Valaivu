import model from '../../config/model.json'

/** Sideways grip a speed needs on a bend, as a multiple of what IRC:73 design allows. 1 is the design limit. */
export const gripUsed = (kmh: number, radius: number) =>
  Math.max(0, (kmh ** 2 / (127 * radius) - model.superelevation_pct / 100) / (model.side_friction_pct / 100))
