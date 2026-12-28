#!/usr/bin/env bash
# Vérification locale de sécurité d'un dépôt (ajoutée le 28/12/2026, veille « dépôts divers »).
#
# Ce que fait ce script, sur la machine de travail uniquement :
#   1. gitleaks : cherche des secrets (clés, jetons, mots de passe) dans les changements
#      non commités et dans les derniers commits (tout l'historique avec --historique) ;
#   2. OSV-Scanner : cherche des dépendances vulnérables dans les fichiers de verrouillage
#      (package-lock.json, pnpm-lock.yaml, requirements.txt...), d'après la base publique osv.dev.
#
# Gratuit, sans compte, sans IA, sans minute GitHub Actions. Ne modifie rien dans le dépôt.
# Attention : OSV-Scanner envoie à osv.dev la liste des paquets et de leurs versions (pas le code ni les secrets) ;
# gitleaks travaille hors ligne.
# Les secrets trouvés sont masqués dans la sortie (--redact) : ne jamais les recopier ailleurs.
#
# Installation des outils (une fois, à vérifier avec la somme de contrôle publiée) :
#   gitleaks     : https://github.com/gitleaks/gitleaks/releases   (licence MIT)
#   osv-scanner  : https://github.com/google/osv-scanner/releases  (licence Apache-2.0)
#   ou, avec Go : go install github.com/google/osv-scanner/v2/cmd/osv-scanner@latest
#
# Usage : bash <dossier>/securite-depot.sh [--historique] [--commits N]
# Code de sortie : 0 rien trouvé ; 1 secret ou faille trouvé ; 2 outil absent ou erreur (non vérifié).
#
# Faux positifs revus à la main : leur empreinte va dans .gitleaksignore à la racine du dépôt
# (empreinte = commit:fichier:règle:ligne, jamais la valeur du secret). Une règle d'exclusion plus large
# (données générées chaque jour) va dans .gitleaks.toml, lu automatiquement par gitleaks.

set -u
RACINE="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
cd "$RACINE" || exit 2

HISTORIQUE=0
COMMITS=200
while [ $# -gt 0 ]; do
  case "$1" in
    --historique) HISTORIQUE=1 ;;
    --commits) shift; COMMITS="${1:-200}" ;;
    -h|--help) sed -n '2,/^set -u/p' "$0" | sed '$d'; exit 0 ;;
    *) echo "Option inconnue : $1"; exit 2 ;;
  esac
  shift
done

ETAT=0
signaler() { # $1 = 1 (trouvé) ou 2 (non vérifié) ; « trouvé » l'emporte
  if [ "$1" -eq 1 ]; then ETAT=1; elif [ "$ETAT" -eq 0 ]; then ETAT=2; fi
}
lire_gitleaks() { # gitleaks rend 3 s'il trouve un secret (--exit-code 3), autre chose en cas d'erreur
  case $1 in
    0) echo "  aucun secret" ;;
    3) signaler 1 ;;
    *) echo "  erreur de gitleaks (code $1) : NON VÉRIFIÉ"; signaler 2 ;;
  esac
}

echo "Dépôt : $RACINE"
echo

# 1. Secrets
if command -v gitleaks >/dev/null 2>&1; then
  echo "[gitleaks $(gitleaks version)] changements non commités"
  gitleaks git --pre-commit --redact --exit-code 3 --no-banner --log-level warn -v .
  lire_gitleaks $?

  if [ "$HISTORIQUE" -eq 1 ]; then
    echo "[gitleaks] tout l'historique"
    gitleaks git --redact --exit-code 3 --no-banner --log-level warn -v .
  else
    echo "[gitleaks] $COMMITS derniers commits"
    gitleaks git --redact --exit-code 3 --no-banner --log-level warn -v --log-opts="-n $COMMITS" .
  fi
  lire_gitleaks $?
else
  echo "gitleaks absent : secrets NON VÉRIFIÉS (voir l'installation en tête du script)"
  signaler 2
fi
echo

# 2. Dépendances vulnérables
if command -v osv-scanner >/dev/null 2>&1; then
  echo "[$(osv-scanner --version | head -1)] fichiers de verrouillage"
  osv-scanner scan source -r --format table .
  c=$?
  case $c in
    0) echo "  aucune faille connue" ;;
    1) signaler 1 ;;
    128) echo "  aucun fichier de dépendances trouvé" ;;
    *) echo "  erreur d'OSV-Scanner (code $c, réseau vers api.osv.dev ?) : dépendances NON VÉRIFIÉES"; signaler 2 ;;
  esac
else
  echo "osv-scanner absent : dépendances NON VÉRIFIÉES (voir l'installation en tête du script)"
  signaler 2
fi
echo

case $ETAT in
  0) echo "Résultat : rien trouvé." ;;
  1) echo "Résultat : au moins un secret ou une faille trouvé (détail ci-dessus)." ;;
  *) echo "Résultat : vérification incomplète (outil absent ou erreur)." ;;
esac
exit $ETAT
