// Adresse de l'API utilisée par « ng serve » (développement).
// Par défaut, l'interface consomme le backend Django déjà en ligne : rien à lancer en local.
// Le Machine Learning passe aussi par Django : routes /api/ml/... (aucune autre adresse à régler).
export const environment = {
    // API Django en ligne (dépôt rest-sn-deep-learning, déployée sur Render)
    apiUrl: 'https://rest-sn-deep-learning-api.onrender.com/api',
    // API du modèle (FastAPI, service Render dermapharm-ml-api) : utilisée en secours si Django ne la joint pas
    mlApiUrl: 'https://dermapharm-ml-api.onrender.com'
    // Pour travailler avec un Django lancé sur votre machine, remplacez par :
    // apiUrl: 'http://localhost:8000/api'
};
