# DONA Bioclimatic

Cockpit psychrometrique et moteur bioclimatique portable pour suivre le confort d'une habitation ou d'un systeme technique, recommander des actions et tracer les commandes d'actionneurs.

## Recommandation Git

Je recommande un seul depot monorepo, maintenu sur `main`, avec trois dossiers clairement separes :

- `src/dona_bioclimatic/` : noyau Python portable, testable, sans dependance Home Assistant ;
- `homeassistant/` : adapter Home Assistant, vrai `panel_custom`, packages et installateur ;
- `config/` et `docs/` : contrats YAML, exemples de maison/systeme, documentation scientifique et operationnelle.

Deux applications separees seraient prematurees, parce que le visuel, les scores, les points psychrometriques et les actionneurs partagent le meme modele. Des branches longues `ha` et `python-runtime` ne sont utiles que si tu veux publier des releases separees. Le plus sain maintenant :

- `main` : source commune et stable ;
- tags de release : `ha-v0.x`, `python-v0.x` ;
- branches courtes de travail : `feature/ha-panel`, `feature/python-runtime`, puis merge dans `main`.

## Fonctionnement JavaScript

Le fichier principal est `homeassistant/www/dona-psychro/dona-psychro-panel.js`.

Il fournit un vrai Web Component `panel_custom` :

- lecture live via `hass.states` quand le panel tourne dans Home Assistant ;
- historique court via WebSocket HA `history/history_during_period` ;
- pression atmospherique mesuree ;
- diagramme psychrometrique Givoni-Milne ;
- trajectoires de pieces et capteurs exterieurs ;
- zones de confort, ventilation, chauffage, humidification/deshumidification ;
- score visuel par piece ;
- commandes de ventilateurs signees de `-6` a `+6` via helpers `input_number`;
- synchronisation commande demandee / etat observe / divergence.

La fenetre `Systeme live` est preparee pour le mode portable :

- MQTT pour les valeurs instantanees ;
- API historique pour les series longues ;
- backend Python ou proxy pour garder les secrets cote serveur ;
- aucun token InfluxDB, MQTT ou box domotique dans le navigateur.

## Fonctionnement Python

Le noyau Python est dans `src/dona_bioclimatic/`.

- `psychrometrics.py` : humidite absolue, ratio d'humidite, enthalpie, rosee, bulbe humide ;
- `givoni.py` : bandes de confort et aides Givoni/ASHRAE ;
- `strategy.py` : evaluation de la maison, priorites et propositions d'actions ;
- `runtime.py` : transforme YAML + mesures en `CockpitView` JSON ;
- `influx.py` : lecture InfluxDB v2 cote serveur et aide au mapping ;
- `config_schema.py` : schema des fichiers YAML maison/systeme/actionneurs.

Le Python est concu pour tourner sur Raspberry Pi, mini-PC ou serveur local. Il ne depend pas de Home Assistant : Home Assistant devient un adapter parmi d'autres.

## Configurations

- `config/site_house.yaml` : habitation, pieces, etages, capteurs, volumes, actionneurs ;
- `config/site_system.yaml` : systeme technique, modules, entree/sortie, extracteur, echangeur, condenseur ;
- `config/fan_airflow.yaml` : tables ventilateurs, debit, RPM, convention de vitesse signee ;
- `config/house_geometry.yaml` : geometrie statique et coefficients de transfert ;
- `config/influx_mapping.yaml` : strategie de mapping InfluxDB ;
- `homeassistant/packages/dona_house_model.yaml` : helpers et capteurs calcules HA.

Les noms publics sont generiques (`Bureau`, `Chambre 1`, `Chambre 2`). Dans une installation reelle, les entity_id peuvent etre adaptes dans un fichier local prive.

## Score des pieces

Deux scores existent aujourd'hui, avec deux usages differents.

Le score JavaScript est le score visuel du diagramme. Il part du centre de la zone de confort adaptative et mesure la distance psychrometrique :

```text
dT = temperature_piece - temperature_centre
dW = humidite_absolue_piece - humidite_absolue_centre
score = 100 - sqrt(dT^2 + (3*dW)^2) / 8 * 100
```

Le score est borne entre 0 et 100. Si le point est hors du polygone de confort, il est plafonne pour eviter qu'une piece tres proche du centre mais deja hors limite soit presentee comme excellente.

Le score Python est operationnel. Il part de 100 et applique des penalites pour :

- temperature sous ou au-dessus de la cible ;
- humidite relative hors bande ;
- CO2 au-dessus des seuils doux/durs ;
- COV au-dessus des seuils doux/durs.

La prochaine unification consistera a exposer le score Python dans l'API et a laisser le panel l'afficher, tout en gardant le score geometrique comme indicateur graphique secondaire.

## Methode Givoni et 7 jours glissants

La zone adaptative utilise une reference exterieure unique appelee ici Tpma : temperature exterieure prevalente.

Implementation actuelle du panel :

1. charger 7 jours d'historique exterieur temperature + humidite ;
2. couper la periode en 7 tranches glissantes de 24 h ;
3. calculer la moyenne de chaque tranche ;
4. appliquer une ponderation exponentielle `alpha = 0.8`, la tranche la plus recente pesant plus que la plus ancienne ;
5. utiliser cette reference unique pour zones, scores et actions.

Si le panel affiche un repli instantane, c'est que l'historique 7 jours n'a pas ete obtenu. Causes typiques :

- Recorder Home Assistant conserve moins de 7 jours ;
- les capteurs exterieurs sont exclus du Recorder ;
- l'historique HA est vide ou purge ;
- l'appel WebSocket `history/history_during_period` est trop lourd ou echoue ;
- la session frontend ne recoit pas encore la reponse au moment du rendu.

Pour verifier :

- ouvrir l'historique Home Assistant du capteur exterieur sur 7 jours ;
- verifier `recorder.purge_keep_days >= 7` ;
- verifier que les entites exterieures temperature/humidite ne sont pas exclues ;
- surveiller la console navigateur du panel ;
- en mode portable, preferer l'API historique Python/InfluxDB pour calculer la Tpma cote serveur.

## Tests

```bash
PYTHONPATH=src python3 -m unittest discover -s tests
node --check homeassistant/www/dona-psychro/dona-psychro-panel.js
```

Installer les dependances optionnelles :

```bash
python3 -m venv .venv
. .venv/bin/activate
pip install -e ".[standalone]"
```

## Publication GitHub

Depuis ce repertoire :

```bash
git status
git add .gitignore README.md config docs examples homeassistant pyproject.toml src tests
git commit -m "Prepare Dona Bioclimatic monorepo"
git branch -M main
git remote add origin git@github.com:<user>/dona-bioclimatic.git
git push -u origin main
```

Branches optionnelles si tu veux des canaux de release separes :

```bash
git switch -c release/homeassistant
git push -u origin release/homeassistant
git switch main
git switch -c release/python-runtime
git push -u origin release/python-runtime
git switch main
```

Ma recommandation reste : garder `main` comme source de verite, publier des tags/releases, et ne creer des branches longues que pour packaging ou experimentation lourde.
