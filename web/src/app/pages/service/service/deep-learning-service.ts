import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, retry, throwError, timer } from 'rxjs';

import { EntreeHistorique, ExempleImage, GraphiqueNotebook, InfoClassification, PointPrix, PrevisionAction, ResultatClassification } from '@/app/models/deep-learning-model';
import { environment } from '@/environments/environment';

// Appels au Machine Learning via le backend Django (dépôt rest-sn-deep-learning, routes /api/ml/...).
// Chemin d'un appel : Angular -> Django (/api/ml/...) -> API FastAPI (dossier ml-api/ du dépôt rest-sn-deep-learning).
// Si Django ne joint pas le modèle, Angular appelle directement l'API du modèle (environment.mlApiUrl).
@Injectable({
    providedIn: 'root'
})
export class DeepLearningService {
    private http = inject(HttpClient);

    // Routes Machine Learning du backend Django, sans slash à la fin
    private mlUrl = `${environment.apiUrl.replace(/\/+$/, '')}/ml`;
    // Origine du backend Django (les URL d'images renvoyées commencent par /api/ml/fichiers/...)
    private origineApi = new URL(environment.apiUrl).origin;
    // Secours : l'API du modèle appelée directement (FastAPI, service Render « dermapharm-ml-api »)
    private mlDirectUrl = environment.mlApiUrl.replace(/\/+$/, '');
    // true dès que Django n'a pas pu joindre le modèle : les appels suivants vont directement à l'API du modèle
    readonly modeDirect = signal(false);

    // Historique des prédictions de la visite (gardé en mémoire tant que l'onglet est ouvert)
    readonly historique = signal<EntreeHistorique[]>([]);

    // Adresse complète d'un fichier servi par l'API (image d'exemple, graphique)
    urlFichier(chemin: string): string {
        if (/^https?:\/\//.test(chemin)) return chemin;
        if (chemin.startsWith('/api/')) return `${this.origineApi}${chemin}`;      // URL déjà réécrite par Django
        if (this.modeDirect()) return `${this.mlDirectUrl}${chemin}`;           // fichier servi par l'API du modèle
        return `${this.mlUrl}${chemin}`;                                         // ex. /fichiers/exemples/x.jpg
    }

    // Passe par Django ; si Django ne répond pas ou ne joint pas le modèle, appelle directement l'API du modèle.
    // Sur Render (offre gratuite), les serveurs s'endorment : l'appel direct est relancé 2 fois, à 10 s d'intervalle,
    // le temps que le serveur se réveille.
    private viaDjangoOuDirect<T>(django: () => Observable<T>, direct: () => Observable<T>): Observable<T> {
        const appelDirect = () => direct().pipe(retry({ count: 2, delay: (e: HttpErrorResponse) => this.erreurServeur(e) ? timer(10_000) : throwError(() => e) }));
        if (this.modeDirect()) return appelDirect();
        return django().pipe(
            catchError((e: HttpErrorResponse) => {
                if (!this.erreurServeur(e)) return throwError(() => e);         // ex. image invalide : vraie erreur
                this.modeDirect.set(true);
                return appelDirect();
            })
        );
    }

    // Erreur due au serveur (endormi, injoignable, passerelle) et non à la requête elle-même
    private erreurServeur(e: HttpErrorResponse): boolean {
        return e.status === 0 || e.status === 404 || e.status >= 500;
    }

    // ---------- Module 1 : classification d'images ----------

    // Informations sur le modèle retenu (architecture, classes, scores)
    getInfoClassification(): Observable<InfoClassification> {
        return this.viaDjangoOuDirect(
            () => this.http.get<InfoClassification>(`${this.mlUrl}/classification/info/`),
            () => this.http.get<InfoClassification>(`${this.mlDirectUrl}/classification/info`));
    }

    // Envoie une image et récupère la maladie prédite avec ses probabilités
    predireImage(fichier: File): Observable<ResultatClassification> {
        const donnees = new FormData();
        donnees.append('fichier', fichier, fichier.name);
        return this.viaDjangoOuDirect(
            () => this.http.post<ResultatClassification>(`${this.mlUrl}/classification/predire/`, donnees),
            () => this.http.post<ResultatClassification>(`${this.mlDirectUrl}/classification/predire`, donnees));
    }

    // Images de test exportées par le notebook
    getExemples(): Observable<ExempleImage[]> {
        return this.viaDjangoOuDirect(
            () => this.http.get<ExempleImage[]>(`${this.mlUrl}/classification/exemples/`),
            () => this.http.get<ExempleImage[]>(`${this.mlDirectUrl}/classification/exemples`));
    }

    // Graphiques exportés par le notebook (comparaison, courbes, matrice de confusion)
    getGraphiques(): Observable<GraphiqueNotebook[]> {
        return this.viaDjangoOuDirect(
            () => this.http.get<GraphiqueNotebook[]>(`${this.mlUrl}/classification/graphiques/`),
            () => this.http.get<GraphiqueNotebook[]>(`${this.mlDirectUrl}/classification/graphiques`));
    }

    // Télécharge une image d'exemple pour l'envoyer ensuite à la prédiction
    telechargerImage(chemin: string): Observable<Blob> {
        return this.http.get(this.urlFichier(chemin), { responseType: 'blob' });
    }

    // ---------- Module 2 : prévision du cours de Merck ----------

    // Prévision publiée avec l'interface (fichier statique, affiché instantanément)
    // Générée chaque soir par la tâche GitHub « Prévision Merck quotidienne » dans web/public/donnees/.
    getPrevisionPubliee(): Observable<PrevisionAction> {
        return this.http.get<PrevisionAction>('donnees/prevision-merck.json');
    }

    // Tous les cours de Merck depuis 2015 (données d'apprentissage), pour l'affichage par année
    getHistoriqueMerck(): Observable<{ source: string; historique: PointPrix[] }> {
        return this.viaDjangoOuDirect(
            () => this.http.get<{ source: string; historique: PointPrix[] }>(`${this.mlUrl}/prevision/merck/historique/`),
            () => this.http.get<{ source: string; historique: PointPrix[] }>(`${this.mlDirectUrl}/prevision/merck/historique`));
    }

    // Historique de la dernière année, prévision des 20 prochaines séances et backtest (calcul en direct)
    getPrevisionMerck(): Observable<PrevisionAction> {
        return this.viaDjangoOuDirect(
            () => this.http.get<PrevisionAction>(`${this.mlUrl}/prevision/merck/`),
            () => this.http.get<PrevisionAction>(`${this.mlDirectUrl}/prevision/merck`));
    }
}
