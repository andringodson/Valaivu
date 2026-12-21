"""Read roads, junctions and boundaries from an OpenStreetMap file."""
from collections import Counter
from dataclasses import dataclass, field

import osmium
from shapely import from_wkb

from network import Way

CLASSES = {"trunk", "primary", "secondary"}


@dataclass
class Extract:
    ways: list = field(default_factory=list)
    arms: Counter = field(default_factory=Counter)  # node id: road arms of any class meeting there
    roundabouts: set = field(default_factory=set)
    state: object = None
    districts: dict = field(default_factory=dict)


def posted(maxspeed):
    return int(maxspeed) if maxspeed and maxspeed.isdigit() else None


def _add_way(data, way):
    tags = way.tags
    nodes = [n.ref for n in way.nodes]
    data.arms.update(nodes[:-1])
    data.arms.update(nodes[1:])
    if tags.get("junction") in ("roundabout", "circular"):
        data.roundabouts.update(nodes)
    elif tags["highway"] in CLASSES:
        lonlat = [(n.lon, n.lat) for n in way.nodes]
        oneway = tags.get("oneway")
        if oneway == "-1":
            nodes.reverse()
            lonlat.reverse()
        data.ways.append(Way(way.id, nodes, lonlat, tags["highway"], tags.get("ref") or tags.get("name"),
                             posted(tags.get("maxspeed")), oneway in ("yes", "1", "-1")))


def read(path):
    data = Extract()
    wkb = osmium.geom.WKBFactory()
    boundary = osmium.filter.TagFilter(("boundary", "administrative"))
    tagged = osmium.filter.KeyFilter("highway", "boundary")
    for obj in osmium.FileProcessor(path).with_areas(boundary).with_filter(tagged):
        if obj.is_way() and "highway" in obj.tags:
            _add_way(data, obj)
        elif obj.is_area() and obj.tags.get("boundary") == "administrative":
            level, name = obj.tags.get("admin_level"), obj.tags.get("name:en") or obj.tags.get("name")
            if level == "4" and name == "Tamil Nadu":
                data.state = from_wkb(wkb.create_multipolygon(obj), on_invalid="fix")
            elif level == "5" and name:
                data.districts[name.removesuffix(" District").removesuffix(" district")] = from_wkb(
                    wkb.create_multipolygon(obj), on_invalid="fix")
    return data
