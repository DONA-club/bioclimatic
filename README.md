# DONA Bioclimatic

Dona Bioclimatic rassemble le noyau de calcul psychrometrique/Givoni et deux surfaces d'usage :

- branche `ha` : vrai `panel_custom` Home Assistant, connecte a `hass`;
- branche `standalone-web` : page HTML externe alimentee par `snapshot.json`.

La branche `main` contient uniquement la base partagee : modeles, calculs, strategie et tests Python.

## Branches prevues

```bash
git switch ha
git switch standalone-web
```

La branche `ha` sert a deployer Dona Psychro dans `/config/www/dona-psychro/` avec un snippet `panel_custom`.
La branche `standalone-web` sert a exposer une page HTML statique derriere Home Assistant ou Nginx Proxy Manager, sans token HA cote navigateur.

## Ventilateurs

La geometrie de depart de la maison est dans `config/house_geometry.yaml`.
La configuration de depart des ventilateurs Create Wind Stylance est dans `config/fan_airflow.yaml`.
La table calculee par piece et par sens de rotation est documentee dans `docs/fan_airflow_mapping.md`.
L'architecture de controle adaptatif et de recalage par ressenti est documentee dans `docs/adaptive_control_architecture.md`.
Le tutoriel pour adapter la trace a d'autres actionneurs est dans `docs/actuator_trace_tutorial.md`.

## Tests

```bash
PYTHONPATH=src python3 -m unittest discover -s tests
```
