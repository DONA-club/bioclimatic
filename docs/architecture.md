# Architecture Dona Bioclimatic

## Objectif

Dona doit garder le meme langage visuel et scientifique dans deux environnements :

- mode integre : Home Assistant fournit le live, l'historique court et les commandes ;
- mode portable : un serveur Python lit MQTT/API/InfluxDB et expose une vue normalisee.

## Vue d'ensemble

```mermaid
flowchart LR
  Sensors["Capteurs"] --> HA["Home Assistant adapter"]
  Sensors --> MQTT["MQTT live"]
  HA --> Panel["Custom panel JS"]
  HA --> Recorder["Historique HA"]
  MQTT --> Python["Dona Python runtime"]
  Influx["InfluxDB"] --> Python
  API["API historique"] --> Python
  Python --> View["CockpitView JSON"]
  View --> Web["Interface web portable"]
  Panel --> Commands["Helpers/actionneurs"]
  Python --> Commands
```

## JavaScript

Le panel JS est une application frontend autonome dans Home Assistant. Ses responsabilites :

1. lire les etats live ;
2. demander les historiques HA utiles ;
3. dessiner le diagramme psychrometrique ;
4. afficher points, traces, zones et scores ;
5. envoyer des intentions de commande ;
6. suivre la synchronisation entre consigne demandee et retour reel.

Il ne doit pas devenir le moteur scientifique principal a long terme. Les calculs critiques doivent progressivement migrer vers Python/API pour eviter deux sources de verite.

## Python

Le runtime Python est la source portable :

1. lire une configuration YAML ;
2. normaliser les mesures en `<space>.<metric>` ;
3. calculer les grandeurs psychrometriques ;
4. evaluer les strategies ;
5. produire `CockpitView`, un objet JSON-friendly ;
6. fournir plus tard une API HTTP et un connecteur MQTT.

## Contrat commun

Les deux mondes doivent converger vers la meme structure :

```json
{
  "timestamp": "2026-06-13T10:00:00Z",
  "pressure_hpa": 1013.2,
  "points": [
    {
      "key": "living",
      "label": "Living",
      "kind": "interior",
      "group": "rdc",
      "temp_c": 23.1,
      "rh_pct": 52,
      "humidity_ratio_g_kg": 9.1,
      "score": 82
    }
  ],
  "actuators": [
    {
      "key": "living_ceiling_fan",
      "kind": "ceiling_fan",
      "space": "living",
      "command": 3,
      "actual": 3,
      "synchronized": true
    }
  ]
}
```

## Regle de separation

- Les secrets restent cote serveur.
- Les entity_id Home Assistant restent dans l'adapter HA.
- Les pieces, etages/modules, volumes et actionneurs sont decrits en YAML.
- L'interface affiche des labels generiques et portables.
