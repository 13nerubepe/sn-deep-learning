import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { EntreeHistorique, ExempleImage, GraphiqueNotebook, InfoClassification, PrevisionAction, ResultatClassification } from '@/app/models/deep-learning-model';
import { environment } from '@/environments/environment';

// Appels au Machine Learning via le backend Django (dépôt rest-sn-deep-learning, routes /api/ml/...).
// Chemin d'un appel : Angular -> Django (/api/ml/...) -> API FastAPI (dossier ml-api/ du dépôt rest-sn-deep-learning).
// Angular n'a donc qu'une seule adresse d'API : environment.apiUrl.
@Injectable({
    providedIn: 'root'
})
export class DeepLearningService {
    private http = inject(HttpClient);

    // Routes Machine Learning du backend Django, sans slash à la fin
    private mlUrl = `${environment.apiUrl.replace(/\/+$/, '')}/ml`;
    // Origine du backend Django (les URL d'images renvoyées commencent par /api/ml/fichiers/...)
    private origineApi = new URL(environment.apiUrl).origin;

    // Historique des prédictions de la visite (gardé en mémoire tant que l'onglet est ouvert)
    readonly historique = signal<EntreeHistorique[]>([]);

    // Adresse complète d'un fichier servi par l'API (image d'exemple, graphique)
    urlFichier(chemin: string): string {
        if (/^https?:\/\//.test(chemin)) return chemin;
        if (chemin.startsWith('/api/')) return `${this.origineApi}${chemin}`;      // URL déjà réécrite par Django
        return `${this.mlUrl}${chemin}`;                                         // ex. /fichiers/exemples/x.jpg
    }

    // ---------- Module 1 : classification d'images ----------

    // Informations sur le modèle retenu (architecture, classes, scores)
    getInfoClassification(): Observable<InfoClassification> {
        return this.http.get<InfoClassification>(`${this.mlUrl}/classification/info/`);
    }

    // Envoie une image et récupère la maladie prédite avec ses probabilités
    predireImage(fichier: File): Observable<ResultatClassification> {
        const donnees = new FormData();
        donnees.append('fichier', fichier, fichier.name);
        return this.http.post<ResultatClassification>(`${this.mlUrl}/classification/predire/`, donnees);
    }

    // Images de test exportées par le notebook
    getExemples(): Observable<ExempleImage[]> {
        return this.http.get<ExempleImage[]>(`${this.mlUrl}/classification/exemples/`);
    }

    // Graphiques exportés par le notebook (comparaison, courbes, matrice de confusion)
    getGraphiques(): Observable<GraphiqueNotebook[]> {
        return this.http.get<GraphiqueNotebook[]>(`${this.mlUrl}/classification/graphiques/`);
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

    // Historique de la dernière année, prévision des 20 prochaines séances et backtest (calcul en direct)
    getPrevisionMerck(): Observable<PrevisionAction> {
        return this.http.get<PrevisionAction>(`${this.mlUrl}/prevision/merck/`);
    }
}
