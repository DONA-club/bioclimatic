import json
import tempfile
import unittest
from pathlib import Path

from dona_bioclimatic.config_schema import SiteConfig
from dona_bioclimatic.server import CockpitService, build_sources_from_spec
from dona_bioclimatic.sources import FileLiveSource, MemoryHistoryProvider


def make_site() -> SiteConfig:
    return SiteConfig.from_dict(
        {
            "site_key": "t", "label": "T", "kind": "home",
            "groups": {"rdc": "RDC"},
            "influx": {"url": "http://x:8086", "org": "o", "bucket": "b", "token_env": "T_TOK"},
            "spaces": {
                "living": {"label": "Living", "kind": "interior", "group": "rdc",
                           "sensors": {"temperature": {"measurement": "t"}, "humidity": {"measurement": "h"}}},
            },
        }
    )


def write_values(values: dict) -> Path:
    handle = tempfile.NamedTemporaryFile("w", suffix=".json", delete=False, encoding="utf-8")
    json.dump(values, handle)
    handle.close()
    return Path(handle.name)


class BuildSourcesFromSpecTests(unittest.TestCase):
    def test_file_memory(self):
        site = make_site()
        path = write_values({"living.temperature": 21.0, "living.humidity": 60.0})
        live, history, pressure = build_sources_from_spec(site, {"mode": "file_memory", "values_path": str(path), "pressure_hpa": 1008})
        self.assertIsInstance(live, FileLiveSource)
        self.assertIsInstance(history, MemoryHistoryProvider)
        self.assertEqual(pressure, 1008.0)
        self.assertEqual(live.read()["living.temperature"], 21.0)

    def test_file_mode_requires_path(self):
        with self.assertRaises(ValueError):
            build_sources_from_spec(make_site(), {"mode": "file_memory"})

    def test_mqtt_memory_carries_password(self):
        from dona_bioclimatic.mqtt import MqttLiveSource

        site = make_site()
        live, history, _ = build_sources_from_spec(
            site,
            {"mode": "mqtt_memory", "mqtt": {"host": "broker", "base_topic": "dona", "username": "u", "password": "secret"}},
        )
        self.assertIsInstance(live, MqttLiveSource)
        self.assertIsInstance(history, MemoryHistoryProvider)
        self.assertEqual(live.config.host, "broker")
        self.assertEqual(live.config.password, "secret")

    def test_influx_uses_request_connection(self):
        from dona_bioclimatic.influx import InfluxHistoryProvider, InfluxLiveSource

        site = make_site()
        live, history, _ = build_sources_from_spec(
            site,
            {"mode": "influx", "influx": {"url": "http://db:8086", "bucket": "mybucket", "token": "tok"}},
        )
        self.assertIsInstance(live, InfluxLiveSource)
        self.assertIsInstance(history, InfluxHistoryProvider)
        self.assertEqual(live.client.config.bucket, "mybucket")
        self.assertEqual(live.client.token, "tok")
        # live and history share the same client (built from the request).
        self.assertIs(live.client, history.client)


class ReconfigureTests(unittest.TestCase):
    def test_reconfigure_swaps_source_and_refreshes(self):
        site = make_site()
        path_a = write_values({"living.temperature": 21.0, "living.humidity": 60.0})
        service = CockpitService(site, FileLiveSource(path_a), MemoryHistoryProvider())
        service.refresh()
        self.assertEqual(service.connectivity()["mode"], "file_memory")
        first = {p["key"]: p for p in service.cockpit_view()["points"]}
        self.assertEqual(first["living"]["temp_c"], 21.0)

        path_b = write_values({"living.temperature": 25.5, "living.humidity": 50.0})
        live, history, pressure = build_sources_from_spec(site, {"mode": "file_memory", "values_path": str(path_b)})
        service.reconfigure(live, history, pressure)

        after = {p["key"]: p for p in service.cockpit_view()["points"]}
        self.assertEqual(after["living"]["temp_c"], 25.5)


if __name__ == "__main__":
    unittest.main()
