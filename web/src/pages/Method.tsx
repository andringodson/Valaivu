import model from '../../../config/model.json'

export default function Method() {
  const { a, b, radius_min_m, radius_max_m } = model.v85_curve
  return (
    <div className="page">
      <h1>How Valaivu ranks a bend</h1>
      <section className="prose">
        <h2>Safe speed</h2>
        <p>
          Radius comes from the OpenStreetMap road line. The safe speed follows IRC:73: V² = 127 (e + f) R, with e = {model.superelevation_pct}%
          superelevation and f = {model.side_friction_pct}% side friction. The advisory speed is that value rounded down to a multiple of {model.advisory_step_kmh} km/h.
        </p>
        <h2>Typical speed</h2>
        <p>
          The typical (85th percentile) speed on the bend is {a} − {b} ÷ √R, a model fitted on Indian two-lane roads with radii of {radius_min_m} to {radius_max_m} m.
        </p>
      </section>
    </div>
  )
}
