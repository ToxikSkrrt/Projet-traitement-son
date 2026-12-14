# Projet-traitement-son

## Description

COMPLETE HERE

## Usage

Pour lancer le logiciel, il suffit simplement d'ouvrir le fichier `index.html` avec votre navigateur.
Vous verrez ainsi une interface présentant une partition de batterie sous forme de _piano roll_ modifiable note par note par de simples clics.
Plusieurs fonctionnalités sont disponibles :
- Ajouter / Supprimer une mesure
- Dupliquer la dernière mesure
- Effacer toutes les notes placées
- Importer / Exporter au format MIDI

Ensuite, des paramètres sont modifiables tels que les battements par minute (BPM), le volume sonore, le type de mesure, etc...
Une fois les notes placées, vous aurez éventuellement un ou plusieurs marqueur(s) rouge(s) sur toute la colonne de certaines notes. Cela signifie que la partition n'est physiquement pas jouable (par exemple, demander de jouer 3 instrument à la main en même temps). Il y a donc une contrainte de ne pas avoir simultanément plus de 2 instruments "à main" ou/et "à pied". Celà n'empeche cependant pas de jouer la partition sur le logiciel si vous le souhaitez, ce ne sont que des marqueurs visuels.

Ainsi dynamiquement en configurant la partition, vous aurez une mise à jour des scores de difficulté en dessous de cette partition.

## Configurations

Testé sur des OS Linux et Firefox.