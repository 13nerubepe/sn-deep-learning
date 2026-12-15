// Adresses des API en ligne (utilisées par « npm run build », donc par Netlify)
export const environment = {
    // API Django (dépôt rest-sn-deep-learning, déployée sur Render)
    apiUrl: 'https://rest-sn-deep-learning-api.onrender.com/api',
    // API du modèle (FastAPI, service Render dermapharm-ml-api) : utilisée en secours si Django ne la joint pas
    mlApiUrl: 'https://dermapharm-ml-api.onrender.com'
    // Le Machine Learning passe par Django : routes /api/ml/... (aucune autre adresse à régler)
};
