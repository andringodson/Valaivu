"""Road grade from the Copernicus GLO-30 surface model.

GLO-30 is a surface model: trees, buildings and cuttings add metres of error,
and on hairpins neighbouring legs fall in one 30 m cell. So the grade is a
straight-line fit over PROFILE_M of road around the apex, not a local slope,
and it is null when the fit is loose or the result is not a plausible road grade.
"""
import numpy as np
import rasterio

BUCKET = "https://copernicus-dem-30m.s3.amazonaws.com"
SAMPLE_M = 10
MAX_STDERR_PCT = 1.5
MAX_GRADE_PCT = 15  # steeper than any trunk/primary/secondary road; the surface model is wrong there
MIN_SAMPLES = 10


def tile_url(lat, lon):
    name = f"Copernicus_DSM_COG_10_N{lat:02d}_00_E{lon:03d}_00_DEM"
    return f"{BUCKET}/{name}/{name}.tif"


def fit_grade(dist, elev):
    ok = np.isfinite(elev)
    if ok.sum() < MIN_SAMPLES:
        return None
    d, e = dist[ok], elev[ok]
    slope, intercept = np.polyfit(d, e, 1)
    resid = e - (slope * d + intercept)
    stderr = np.sqrt(resid @ resid / (len(d) - 2) / ((d - d.mean()) ** 2).sum())
    grade = abs(slope) * 100
    if stderr * 100 > MAX_STDERR_PCT or grade > MAX_GRADE_PCT:
        return None
    return round(float(grade), 1)


def _heights(lonlat):
    """Bilinear surface height at each point; NaN where there is no tile (sea)."""
    out = np.full(len(lonlat), np.nan)
    tiles = np.floor(lonlat).astype(int)
    for lon, lat in np.unique(tiles, axis=0):
        here = np.flatnonzero((tiles[:, 0] == lon) & (tiles[:, 1] == lat))
        try:
            with rasterio.open(tile_url(lat, lon)) as src:
                z = src.read(1).astype(float)
                col, row = ~src.transform * lonlat[here].T
        except rasterio.errors.RasterioIOError:
            continue
        col, row = np.clip(col - 0.5, 0, z.shape[1] - 1.001), np.clip(row - 0.5, 0, z.shape[0] - 1.001)
        c, r = col.astype(int), row.astype(int)
        fc, fr = col - c, row - r
        out[here] = ((z[r, c] * (1 - fc) + z[r, c + 1] * fc) * (1 - fr)
                     + (z[r + 1, c] * (1 - fc) + z[r + 1, c + 1] * fc) * fr)
    return out


def grades(profiles):
    """Grade in percent for each profile, given as (lon/lat points, metres along the road)."""
    if not profiles:
        return []
    z = _heights(np.concatenate([p for p, _ in profiles]))
    ends = np.cumsum([len(d) for _, d in profiles])[:-1]
    return [fit_grade(d, h) for (_, d), h in zip(profiles, np.split(z, ends))]
