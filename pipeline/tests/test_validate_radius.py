import json

import validate_radius


def test_merge_keeps_other_tests_results(tmp_path):
    path = tmp_path / "validation.json"
    path.write_text(json.dumps({"crash_test": {"p": 0.01}}))
    validate_radius.merge({"results": []}, path)
    assert json.loads(path.read_text()) == {"crash_test": {"p": 0.01}, "radius_synthetic": {"results": []}}
