// Modèles de données du Machine Learning (renvoyées par Django, routes /api/ml/...)

// ---------- Module 1 : classification d'images ----------

export interface InfoClassification {
    architecture: string;
    classes: string[];
    noms_courts: string[];
    taille_image: number;
    f1_validation: number | null;
    accuracy_test: number | null;
    f1_test: number | null;
    // Champs ajoutés par la section 12 du notebook 1 (absents avec un ancien classes.json)
    critere_choix?: string | null;
    score_validation?: number | null;
    score_test?: number | null;
    metriques_test?: Record<string, number | null>;              // critères du test (accuracy équilibrée ISIC, AUC, ...)
    ic_test?: { accuracy_equilibree?: (number | null)[]; auroc?: (number | null)[] };
    rappel_par_classe_test?: Record<string, number | null>;      // sensibilité de chaque maladie
    nb_images_test?: number | null;
    comparaison?: LigneComparaison[];                             // les 9 CNN comparés
    // Champs du notebook final (3 maladies)
    precision_macro_test?: number | null;                         // fausses alertes (2e critère de choix)
    seuil_a_verifier?: number | null;                             // sous ce seuil : « à vérifier par un médecin »
    top_k?: number | null;                                        // nombre de propositions regardées (top-2)
    rappel_topk_test?: number | null;                             // vraie maladie parmi les top_k propositions
    configuration?: Record<string, string | number>;              // réglages retenus par les phases 2 à 4
    maladies_exclues?: string[];                                  // maladies écartées (trop peu d'images)
}

// Une ligne du tableau de comparaison des CNN (section 10-b du notebook)
export interface LigneComparaison {
    modele: string;
    score: number | null;
    precision?: number | null;                                    // précision macro (fausses alertes)
    accuracy: number | null;
    sensibilite: number | null;
    specificite: number | null;
    sensib_pire: number | null;
    f1: number | null;
    mcc: number | null;
    auroc: number | null;
    ecart: number | null;
    epoques: number | null;
    params_m: number | null;
    duree_min: number | null;
}

export interface ProbabiliteClasse {
    classe: string;
    nom_court: string;
    probabilite: number;
}

export interface ResultatClassification {
    prediction: ProbabiliteClasse;
    probabilites: ProbabiliteClasse[];
    architecture: string;
    incertitude?: number;                                         // entropie normalisée : 0 = sûr, 1 = hasard
    avis?: 'confiant' | 'hesitant' | 'tres_incertain';
    gradcam?: string | null;                                      // image PNG (base64) avec la carte de chaleur
    seuil?: number;                                               // seuil de confiance choisi sur la validation
    a_verifier?: boolean;                                         // confiance sous le seuil : à vérifier par un médecin
    top_k?: number;                                               // nombre de propositions à regarder
}

// Image de test exportée par le notebook
export interface ExempleImage {
    classe: string;
    fichier: string;
    url: string;                                                  // chemin relatif à l'API ML
}

// Graphique exporté par le notebook
export interface GraphiqueNotebook {
    fichier: string;
    url: string;
    titre: string;
    description: string;
}

// Une prédiction gardée dans l'historique de la visite
export interface EntreeHistorique {
    miniature: string;                                            // petite image (data URL)
    nom: string;
    classe: string;
    probabilite: number;
    heure: Date;
}

// ---------- Module 2 : prévision du cours de Merck ----------

export interface PointPrix {
    date: string;
    prix: number;
}

export interface PointPrevision extends PointPrix {
    jour: number;
    borne_basse?: number;                                         // intervalle de prévision à 90 % (quantile 5 %)
    borne_haute?: number;                                         // intervalle de prévision à 90 % (quantile 95 %)
}

// Backtest : prévision des 20 derniers jours connus comparée aux vrais prix
export interface ErreursPrevision {
    mae: number;
    rmse: number;
    mape: number;
}

export interface Backtest {
    debut: string;
    fin: string;
    points: { date: string; reel: number; prevu: number; borne_basse?: number; borne_haute?: number }[];
    neuralprophet: ErreursPrevision;
    naif: ErreursPrevision;                                       // référence : le dernier prix répété
    dernier_prix_connu?: number;                                  // prix au moment où la prévision a été faite
    skill_score?: number | null;                                  // % : > 0 = mieux que la référence naïve
    bonne_direction?: number;                                     // % de hausses / baisses bien prévues
    couverture_intervalle?: number;                               // % de vrais prix tombés dans l'intervalle à 90 %
}

// Réglages du modèle NeuralProphet utilisé par l'API
export interface ModelePrevision {
    nom: string;
    n_lags: number;                                               // jours observés en entrée
    horizon: number;                                              // séances prévues
    epochs: number;
    learning_rate: number;
    batch_size: number;
    quantiles: number[];
    saisonnalite: string;
    debut_apprentissage: string;
    fin_apprentissage: string;
    nb_seances: number;
}

export interface PrevisionAction {
    action: string;
    source: string;
    horizon: number;
    niveau_intervalle?: number;                                   // 90 : niveau de l'intervalle de prévision (%)
    dernier_cours: number;
    derniere_date: string;
    historique: PointPrix[];
    previsions: PointPrevision[];
    backtest?: Backtest | null;
    modele?: ModelePrevision;
    calcule_le?: string;                                          // date et heure du calcul (UTC, ISO)
    duree_calcul_s?: number;
}
