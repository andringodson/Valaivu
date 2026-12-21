import extract

OSM = """<osm version="0.6">
<node id="1" lat="11.0" lon="77.0"/><node id="2" lat="11.0" lon="77.1"/>
<node id="3" lat="11.1" lon="77.1"/><node id="4" lat="11.1" lon="77.0"/>
<node id="5" lat="11.05" lon="77.05"/><node id="6" lat="11.05" lon="77.06"/>
<node id="7" lat="11.05" lon="77.07"/>
<way id="10"><nd ref="1"/><nd ref="2"/><nd ref="3"/><nd ref="4"/><nd ref="1"/></way>
<way id="11"><nd ref="5"/><nd ref="6"/><nd ref="7"/><tag k="highway" v="primary"/>
  <tag k="ref" v="SH37"/><tag k="maxspeed" v="60"/><tag k="oneway" v="-1"/></way>
<way id="12"><nd ref="6"/><nd ref="3"/><tag k="highway" v="residential"/></way>
<way id="13"><nd ref="5"/><nd ref="6"/><tag k="highway" v="secondary"/>
  <tag k="junction" v="roundabout"/></way>
<relation id="20"><member type="way" ref="10" role="outer"/><tag k="type" v="boundary"/>
  <tag k="boundary" v="administrative"/><tag k="admin_level" v="4"/>
  <tag k="name:en" v="Tamil Nadu"/></relation>
<relation id="21"><member type="way" ref="10" role="outer"/><tag k="type" v="boundary"/>
  <tag k="boundary" v="administrative"/><tag k="admin_level" v="5"/>
  <tag k="name" v="Nilgiris District"/></relation>
</osm>"""


def test_reads_roads_junctions_and_boundaries(tmp_path):
    path = tmp_path / "small.osm"
    path.write_text(OSM)
    data = extract.read(str(path))
    [way] = data.ways
    assert (way.id, way.cls, way.road, way.posted, way.oneway) == (11, "primary", "SH37", 60, True)
    assert way.nodes == [7, 6, 5]
    assert way.lonlat[0] == (77.07, 11.05)
    assert data.arms[6] == 5  # two of the primary, one residential, two of the roundabout arc
    assert data.roundabouts == {5, 6}
    assert data.state.contains(data.state.centroid)
    assert list(data.districts) == ["Nilgiris"]


def test_speed_limits_that_are_not_plain_numbers_are_ignored():
    assert [extract.posted(v) for v in ("60", "60 km/h", "IN:rural", None)] == [60, None, None, None]
