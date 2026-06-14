# DONA Bioclimatic

Cockpit psychrométrique et moteur bioclimatique pour suivre le confort d'une habitation, recommander des actions (ventilation, purge, chauffage) et tracer les commandes d'actionneurs (ventilateurs plafond, VMC...).

Le projet est pensé pour fonctionner dans deux contextes :

- **Intégré à Home Assistant** : panel `panel_custom` + package YAML, branché sur vos capteurs et helpers existants.
- **Portable** : noyau Python autonome (Raspberry Pi, mini-PC, serveur local), sans dépendance Home Assistant, prêt pour MQTT/API/InfluxDB.

## Structure du dépôt

```
src/dona_bioclimatic/   noyau Python portable (psychrométrie, Givoni, stratégie, runtime, CLI)
homeassistant/          adapter Home Assistant : panel JS, package YAML, installateur
config/                 contrats YAML (maison, système technique, ventilateurs, géométrie, mapping Influx)
docs/                   documentation scientifique et opérationnelle
dev/                    harnais de prévisualisation du panel sans Home Assistant
examples/               exemples de snapshot / valeurs
tests/                  tests unitaires (Python) + validation du panel JS
```

## 1. Installation dans Home Assistant

Le panel est un Web Component natif (`panel_custom`), sans framework. Il lit vos entités via `hass.states` et l'historique via le WebSocket `history/history_during_period`.

```bash
python3 homeassistant/install_to_config.py /chemin/vers/config_ha
# ou
./homeassistant/deploy_to_ha.sh /chemin/vers/config_ha
```

Ce script :

- copie `homeassistant/www/dona-psychro/` (panel JS + Plotly) dans `<config>/www/dona-psychro/` ;
- copie `homeassistant/packages/dona_house_model.yaml` dans `<config>/packages/` ;
- ajoute (ou fusionne, sans écraser) les sections `panel_custom` et `packages` de `configuration.yaml`, avec une sauvegarde horodatée (`configuration.yaml.dona-backup-<date>`).

Après installation : `ha core check`, puis recharger les helpers/templates ou redémarrer Home Assistant.

### Adapter le mapping à votre maison

Le panel attend des entity_id précis, déclarés dans la constante `CONFIG` en tête de [dona-psychro-panel.js](homeassistant/www/dona-psychro/dona-psychro-panel.js) (capteurs `sensor.climat_<piece>_temperature`/`_humidite_relative`, ventilateurs `input_number.consigne_vitesse_ventilateur_<piece>_signee`, etc.). Adaptez cette liste à vos `entity_id` réels — la fenêtre **Source live / Système live** du panel permet aussi un mapping partiel à la volée.

`config/site_house.yaml` est l'équivalent déclaratif côté Python : il ne couvre aujourd'hui que 3 pièces d'exemple (Patio, Living, Chambre). Pour que le noyau Python (scores, CLI, futur connecteur) reflète toute la maison, complétez ce fichier avec vos pièces réelles, capteurs et actionneurs, en suivant le même `entity_id` que dans `CONFIG`.

## 2. Prévisualiser le panel sans Home Assistant (`dev/`)

Pour itérer sur le design/responsive sans redéployer dans Home Assistant à chaque modification, un harnais autonome simule l'objet `hass` (capteurs, historique 7 jours synthétique, services) :

```bash
python3 -m http.server 4173 --directory dev
# puis ouvrir http://localhost:4173/
```

`dev/index.html` charge `dona-psychro-panel.js` via le lien symbolique `dev/local -> ../homeassistant/www` et injecte un `hass` factice couvrant toutes les entités déclarées dans `CONFIG` (température/humidité par pièce, modèle de ventilateur, qualité de l'air, pression). Utile pour :

- tester le rendu desktop/tablette/mobile (le panel a des points de rupture à 1040px et 720px) ;
- vérifier une modification de CSS/JS avant de la pousser sur Home Assistant ;
- préparer le portage vers une interface web portable (le même `dona-psychro-panel.js` pourra être servi par un backend Python).

Après toute modification du JS, incrémenter le suffixe `?v=` du `<script src>` dans `dev/index.html` pour éviter le cache navigateur pendant les itérations.

## 3. Noyau Python portable

```bash
python3 -m venv .venv
. .venv/bin/activate
pip install -e ".[standalone]"

PYTHONPATH=src python3 -m dona_bioclimatic.cli --help
```

Modules de `src/dona_bioclimatic/` :

| Module | Rôle |
| --- | --- |
| `psychrometrics.py` | humidité absolue, ratio d'humidité, enthalpie, point de rosée, bulbe humide |
| `givoni.py` | bandes de confort adaptatives ASHRAE/Givoni |
| `models.py` | contrats (`RoomSample`, `HouseSnapshot`, `CommandProposal`, `StrategyResult`) |
| `strategy.py` | évaluation des pièces, score opérationnel (100 - pénalités), propositions d'action |
| `runtime.py` | assemble config YAML + mesures en `CockpitView` JSON |
| `influx.py` | client InfluxDB v2 côté serveur (lecture seule), aide au mapping |
| `config_schema.py` | schéma des fichiers YAML maison/système/actionneurs |
| `cli.py` | sous-commandes : `assess`, `build-cockpit`, `init-config`, `inspect-influx` |

Le Python ne dépend ni de Home Assistant ni du navigateur : aucun token n'y transite, tout reste côté serveur (voir `config/site_house.yaml`, champ `influx.token_env`).

## 4. Configuration (`config/`)

| Fichier | Contenu |
| --- | --- |
| `site_house.yaml` | habitation : groupes/étages, pièces, capteurs, actionneurs |
| `site_system.yaml` | système technique : modules, échangeur, condenseur, extracteur |
| `fan_airflow.yaml` | tables ventilateurs (débit, RPM, convention de vitesse signée) |
| `house_geometry.yaml` | géométrie des pièces, volumes, zones d'occupation |
| `influx_mapping.yaml` | convention de tags pour le mapping InfluxDB |
| `actuators.yaml` | vocabulaire des actionneurs (ventilateur, VMC, chauffage, humidificateur) |

## 5. Score des pièces — deux indicateurs, un seul à terme

- **Score visuel (JS)** : distance psychrométrique au centre de la zone de confort adaptative — `score = 100 - sqrt(dT² + (3·dW)²) / 8 * 100`, plafonné si hors polygone. Sert d'indicateur graphique immédiat.
- **Score opérationnel (Python)** : part de 100 et applique des pénalités (température hors cible, humidité relative hors bande, CO2/COV au-delà des seuils doux/durs).

Objectif (voir [docs/scoring-and-givoni.md](docs/scoring-and-givoni.md)) : exposer le score Python dans `CockpitView` et l'afficher dans le panel, le score géométrique restant un indicateur secondaire.

## 6. Méthode Givoni et référence extérieure 7 jours (Tpma)

La zone de confort adaptative utilise une température extérieure prévalente (Tpma) : moyenne de 7 tranches glissantes de 24h, pondérées exponentiellement (`alpha = 0.8`, la plus récente pèse le plus). Si le panel affiche un repli instantané :

- vérifier que `recorder.purge_keep_days >= 7` ;
- vérifier que les capteurs extérieurs ne sont pas exclus du Recorder ;
- surveiller la console navigateur (timeout/échec du WebSocket `history/history_during_period`).

En mode portable, ce calcul migrera côté serveur (API historique/InfluxDB), supprimant cette dépendance au Recorder HA.

## 7. Mode portable (Raspberry Pi) — état et roadmap

| Brique | État |
| --- | --- |
| Noyau Python (psychrométrie, stratégie, scores, CLI) | ✅ fonctionnel, testé |
| Lecture InfluxDB v2 côté serveur | ✅ fonctionnel (`influx.py`) |
| Connecteur MQTT (valeurs live) | ⏳ à implémenter |
| API historique (séries longues) | ⏳ à implémenter |
| Panel JS servi hors Home Assistant | ⏳ à adapter (le harnais `dev/` est la première étape) |

## Tests

```bash
PYTHONPATH=src python3 -m unittest discover -s tests
node --check homeassistant/www/dona-psychro/dona-psychro-panel.js
```

## Suivi des évolutions de cette session

- **Corrigé** : débordement horizontal des boutons "Cadrage" (Auto/Pièce/Confort/Complet/Manuel) entre 720px et 1040px de largeur — le groupe ne passait pas à la ligne et le dernier bouton ("Manuel") était coupé. Le cluster passe désormais sur deux lignes dans cette plage.
- **Corrigé** : la référence extérieure Tpma (7 jours pondérés) retombait systématiquement sur le repli instantané. `weightedOutdoorComfortBasis` appliquait `Number(point.ts)` à un timestamp ISO (chaîne), ce qui renvoyait `NaN` et vidait tous les buckets journaliers. Remplacé par `new Date(point.ts).getTime()`. Déployé sur le Home Assistant live (`dona-psychro-panel-v202606130006`).
- **Corrigé** : deux pièces de l'étage 2 étaient invisibles dans le panel car `CONFIG` référençait des entités qui n'existent plus côté Home Assistant (`sensor.climat_bureau_*`, `sensor.climat_chambre_2_*`). Les capteurs réels avaient été renommés en `sensor.climat_bureau_sacha_*` et `sensor.climat_chambre_juliana_*` (y compris tout le modèle ventilateur/commande de "Bureau"). `CONFIG` mis à jour (id/areaId/entités) pour "Bureau (Sacha)" et "Chambre Juliana". Déployé sur le Home Assistant live (`dona-psychro-panel-v202606130007`).
- **Ajouté** : harnais de développement (`dev/`) pour prévisualiser et tester le panel sans Home Assistant — base réutilisable pour le mode portable.
- **Vérifié + fiabilisé (commande ventilateurs)** : audit complet de la chaîne de commande sur le Home Assistant live (entités `input_number.consigne_*`, scripts `regler_ventilateur_*` / `dona_register_fan_command_intent`, automations d'application et helpers de suivi) — tout est présent, activé et sans erreur côté serveur (les deux ventilateurs répondent). Le risque réel était côté panel : `flushFanCommand` enchaînait `input_number.set_value` **après** le script de journalisation d'intention ; si cet appel de script était rejeté (ce que le frontend HA fait quand le script échoue en interne), la vraie commande n'était jamais envoyée. Découplé : la commande `set_value` part désormais systématiquement, la journalisation d'intention devient best-effort et ne peut plus bloquer la commande.
- **Ajouté** : unité explicite `kJ/kg` sur la valeur d'enthalpie de l'air humide.
- **Modifié (traînées)** : suppression des gros marqueurs translucides de survol de zone (les « pastilles » floues multicolores posées sur les bordures/angles des zones de Givoni — peu lisibles) ; les info-bulles de zone restent disponibles via l'overlay de survol. Restauration de la **trajectoire du centre de la zone de confort** (dérive de la zone de Givoni), désormais bornée à la **période de traces historiques sélectionnée** (ex. 12 h) au lieu des 7 jours pleins.
- **Ajouté (survol)** : un réticule en pointillés fins suit le curseur et pointe les deux axes ; partout sur le diagramme (hors zone/point), une info-bulle minimale affiche la température sèche, l'humidité absolue et l'humidité relative correspondant au point visé.
- **Corrigé (français)** : passe d'accentuation et de ponctuation sur l'ensemble des libellés, info-bulles, noms de zones, étiquettes de score et messages (tooltips Plotly, cartes de pièces, états ventilateur, base de confort Tpma…). _(Ensemble déployé sur le Home Assistant live, `dona-psychro-panel-v202606130010`.)_
- **Ajouté (cible de confort)** : pastille discrète « ◎ Cible T · HA · HR » dans la box du graphique, donnant le centre de gravité de la zone de confort de Givoni à la pression mesurée (température sèche, humidité absolue, humidité relative). Au survol (et sur le badge « Score » du bandeau), une info-bulle explique le calcul du score : une pièce exactement sur ce point vaut 100/100 ; le score baisse de 12,5 points par unité de distance pondérée √(ΔT² + (3·ΔHA)²), l'humidité absolue pesant 3× la température, avec plafonnement hors zone de confort. Déployé sur le Home Assistant live (`dona-psychro-panel-v202606130011`).
- **Ajouté** : la zone de confort Givoni est désormais subdivisée en 4 anneaux ISO emboîtés (4/4 au centre, le plus confortable, jusqu'à 1/4 sur la bordure du polygone, à risque de sortie de zone). Chaque pièce en confort affiche son anneau (ex. "confort 3/4") dans son sous-titre et sa carte. Un disque "résilience" (zone proche du centre, anneau 4/4) est tracé sous forme de halo flou translucide à la place de l'ancienne traînée "dérive zone confort" (peu lisible et retirée). Au survol du score d'une pièce ou de son point sur le graphique, une infobulle détaille le calcul pondéré du score (écarts température/humidité, poids x1/x3, anneau ISO, résilience). Déployé sur le Home Assistant live (`dona-psychro-panel-v202606130008`).
- **Corrigé/Ajouté** : le disque de résilience est désormais un unique halo translucide (au lieu de 3 calques superposés). Les marqueurs invisibles de survol de zone (`Zone de confort adaptatif` / `Ventilation naturelle` / `Ventilation nocturne`, ~500 cercles de taille 18px à opacité 0.01) créaient des "traînées" floues colorées visibles sur les bordures de zone (visibles dans l'inspecteur HTML comme de nombreux `path.point`) : opacité passée à 0, le survol/tooltip de zone reste fonctionnel. À la sélection d'une pièce, deux lignes de repère fines et pointillées (verticale + horizontale) traversent tout le graphique au niveau du point sélectionné pour faciliter la comparaison visuelle avec les autres pièces. Corrigé un bug qui rendait le graphique systématiquement en mode "compact" (sélecteur `chart-wrap` invalide) : sur desktop, les marges/polices passent désormais en mode complet, ce qui place correctement les valeurs de l'axe d'humidité absolue à l'extérieur de la zone graphique, à quelques pixels de l'axe (comme pour l'axe de température). Déployé sur le Home Assistant live (`dona-psychro-panel-v202606130009`).
- **Prochaines étapes recommandées** :
  1. Compléter `config/site_house.yaml` avec les pièces réelles (le panel JS référence déjà 9 pièces : Salon, Cuisine, Réserve, Salle de bain, Chambre 1/2, Bureau, Living, Patio).
  2. Unifier le score Python/JS via `CockpitView`.
  3. Implémenter le connecteur MQTT et l'API historique pour le mode Raspberry Pi.

## Publication GitHub

Monorepo, branche `main` comme source de vérité ; tags de release `ha-vX.Y` / `python-vX.Y` pour les paquets publiés séparément si besoin.
