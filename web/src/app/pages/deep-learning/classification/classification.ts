import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { ProgressBar } from 'primeng/progressbar';
import { Skeleton } from 'primeng/skeleton';
import { Dialog } from 'primeng/dialog';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { AppConstantRoute } from '@/app/constants';
import { NavigationPages, PageModule } from '../navigation-pages/navigation-pages';

import { ExempleImage, GraphiqueNotebook, InfoClassification, LigneComparaison, ResultatClassification } from '@/app/models/deep-learning-model';
import { DeepLearningService } from '@/app/pages/service/service/deep-learning-service';

// Module 1 du projet Deep Learning : prédire la maladie de peau présente sur une image.
@Component({
    selector: 'app-classification',
    standalone: true,
    imports: [NavigationPages, DecimalPipe, PercentPipe, DatePipe, FormsModule, ButtonDirective, Message, ProgressBar, Skeleton, Dialog],
    templateUrl: './classification.html'
})
export class ClassificationComponent implements OnInit, OnDestroy {
    private service = inject(DeepLearningService);
    private route = inject(ActivatedRoute);

    readonly routes = AppConstantRoute;

    resultat = signal<ResultatClassification | null>(null);   // dernière prédiction

    // Les pages du module 1 (une adresse par page : /classification-images/<id>)
    readonly pages: PageModule[] = [
        { id: 'prediction', label: 'Prédiction', icon: 'pi pi-image' },
        { id: 'historique', label: 'Historique', icon: 'pi pi-history' },
        { id: 'performance', label: 'Performance', icon: 'pi pi-chart-bar' },
        { id: 'comparaison', label: 'Comparaison des CNN', icon: 'pi pi-table' },
        { id: 'graphiques', label: 'Graphiques', icon: 'pi pi-images' }
    ];

    // Page affichée, lue dans l'adresse
    section = toSignal(this.route.paramMap.pipe(map((p) => p.get('section') ?? 'prediction')), { initialValue: 'prediction' });

    info = signal<InfoClassification | null>(null);           // modèle utilisé
    erreurInfo = signal<string | null>(null);

    // Critères du notebook : la règle de choix d'abord (accuracy équilibrée, précision macro, AUC), les autres pour information
    readonly criteres = [
        { cle: 'Accuracy équilibrée', titre: 'Accuracy équilibrée (ISIC)', aide: '1er critère : moyenne des rappels, peu de malades ratés' },
        { cle: 'Précision macro', titre: 'Précision macro', aide: '2e critère : peu de fausses alertes' },
        { cle: 'AUROC macro', titre: 'AUC', aide: '3e critère : qualité des probabilités (0,5 = hasard, 1 = parfait)' },
        { cle: 'Accuracy', titre: 'Accuracy', aide: 'Part des images bien classées' },
        { cle: 'Spécificité macro', titre: 'Spécificité', aide: 'Évite les fausses alertes' },
        { cle: 'Sensib. pire classe', titre: 'Pire classe', aide: 'Rappel de la maladie la moins bien reconnue' },
        { cle: 'F1 macro', titre: 'F1 macro', aide: 'Équilibre précision / rappel, chaque maladie compte autant' },
        { cle: 'MCC', titre: 'MCC', aide: 'Corrélation de Matthews, robuste au déséquilibre (de -1 à 1)' }
    ];

    // Critères disponibles sur le test (rien si classes.json est une ancienne version)
    metriquesTest = computed(() => {
        const m = this.info()?.metriques_test ?? {};
        return this.criteres.filter((c) => m[c.cle] !== undefined && m[c.cle] !== null).map((c) => ({ ...c, valeur: m[c.cle] as number }));
    });

    // Sensibilité de chaque maladie sur le test
    rappels = computed(() => Object.entries(this.info()?.rappel_par_classe_test ?? {}).map(([classe, valeur]) => ({ classe, valeur })));

    // Tableau de comparaison des CNN, classé avec la règle du notebook (11.3) :
    // accuracy équilibrée, puis précision macro, puis AUC ; deux scores à moins de 0,01 sont à égalité
    comparaison = computed<LigneComparaison[]>(() => {
        const ecart = (x?: number | null, y?: number | null) => {
            const d = (x ?? 0) - (y ?? 0);
            return Math.abs(d) > 0.01 ? d : 0;
        };
        return [...(this.info()?.comparaison ?? [])].sort(
            (a, b) => ecart(b.score, a.score) || ecart(b.precision, a.precision) || ecart(b.auroc, a.auroc)
        );
    });

    // Nombre de maladies reconnues, et nombre de propositions à regarder (top-2 avec 3 maladies)
    nbMaladies = computed(() => this.info()?.classes.length ?? 3);
    topK = computed(() => this.resultat()?.top_k ?? this.info()?.top_k ?? Math.min(3, this.nbMaladies() - 1));
    seuil = computed(() => this.resultat()?.seuil ?? this.info()?.seuil_a_verifier ?? null);

    // Nom complet d'une maladie à partir de son nom court
    nomComplet(court: string): string {
        const i = this.info();
        const k = i?.noms_courts.indexOf(court) ?? -1;
        return i && k >= 0 ? i.classes[k] : court;
    }

    // Jauge circulaire de confiance (SVG) : longueur du trait pour une probabilité donnée
    readonly rayonJauge = 52;
    readonly perimetreJauge = 2 * Math.PI * 52;
    traitJauge(p: number): string {
        return `${(p * this.perimetreJauge).toFixed(1)} ${this.perimetreJauge.toFixed(1)}`;
    }
    // Position du repère du seuil sur la jauge (angle en degrés, 0 = en haut)
    angleSeuil(s: number): number {
        return s * 360;
    }

    fichier = signal<File | null>(null);                       // image choisie
    apercu = signal<string | null>(null);                      // adresse locale de l'image, pour l'afficher
    glisser = signal(false);                                   // une image est glissée au-dessus de la zone

    exemples = signal<ExempleImage[]>([]);                     // images de test du notebook
    graphiques = signal<GraphiqueNotebook[]>([]);              // graphiques du notebook
    graphiqueOuvert = signal<GraphiqueNotebook | null>(null);  // graphique affiché en grand
    historique = this.service.historique;                      // prédictions de la visite

    chargement = signal(false);                                // prédiction en cours
    chargementLong = signal(false);                            // plus de 8 s : le serveur gratuit se réveille
    private minuterie?: ReturnType<typeof setTimeout>;
    erreur = signal<string | null>(null);

    ngOnInit(): void {
        this.chargerInfo();
        this.service.getExemples().subscribe({ next: (liste) => this.exemples.set(liste), error: () => this.exemples.set([]) });
        this.service.getGraphiques().subscribe({ next: (liste) => this.graphiques.set(liste), error: () => this.graphiques.set([]) });
    }

    // Informations sur le modèle (architecture, scores) ; l'alerte disparaît dès que le serveur répond
    chargerInfo(): void {
        this.service.getInfoClassification().subscribe({
            next: (info) => {
                this.info.set(info);
                this.erreurInfo.set(null);
                if (!this.exemples().length) this.service.getExemples().subscribe({ next: (l) => this.exemples.set(l), error: () => {} });
                if (!this.graphiques().length) this.service.getGraphiques().subscribe({ next: (l) => this.graphiques.set(l), error: () => {} });
            },
            error: (e: HttpErrorResponse) => this.erreurInfo.set(this.messageErreur(e))
        });
    }

    // Adresse complète d'un fichier de l'API (exemple, graphique)
    url(chemin: string): string {
        return this.service.urlFichier(chemin);
    }

    // Essaie une image d'exemple en un clic
    essayerExemple(exemple: ExempleImage): void {
        this.erreur.set(null);
        this.service.telechargerImage(exemple.url).subscribe({
            next: (blob) => this.prendreFichier(new File([blob], exemple.fichier, { type: blob.type || 'image/jpeg' })),
            error: (e: HttpErrorResponse) => this.erreur.set(this.messageErreur(e))
        });
    }

    ngOnDestroy(): void {
        clearTimeout(this.minuterie);
        this.libererApercu();
    }

    // ---------- Choix de l'image ----------

    choisirFichier(evenement: Event): void {
        const champ = evenement.target as HTMLInputElement;
        const fichier = champ.files?.[0];
        if (fichier) this.prendreFichier(fichier);
        champ.value = '';                                       // permet de reprendre la même image
    }

    deposer(evenement: DragEvent): void {
        evenement.preventDefault();
        this.glisser.set(false);
        const fichier = evenement.dataTransfer?.files?.[0];
        if (fichier) this.prendreFichier(fichier);
    }

    survoler(evenement: DragEvent, actif: boolean): void {
        evenement.preventDefault();
        this.glisser.set(actif);
    }

    private prendreFichier(fichier: File): void {
        if (!fichier.type.startsWith('image/')) {
            this.erreur.set('Choisissez un fichier image (JPG, PNG…).');
            return;
        }
        this.libererApercu();
        this.fichier.set(fichier);
        this.apercu.set(URL.createObjectURL(fichier));
        this.resultat.set(null);
        this.erreur.set(null);
        this.predire();                                         // la prédiction part tout de suite
    }

    // ---------- Prédiction ----------

    predire(): void {
        const fichier = this.fichier();
        if (!fichier) return;
        this.chargement.set(true);
        this.chargementLong.set(false);
        clearTimeout(this.minuterie);
        this.minuterie = setTimeout(() => this.chargementLong.set(true), 8000);
        this.erreur.set(null);
        this.service.predireImage(fichier).subscribe({
            next: (resultat) => {
                this.resultat.set(resultat);
                this.finChargement();
                this.ajouterHistorique(fichier, resultat);
                if (!this.info()) this.chargerInfo();              // le serveur est réveillé : on récupère aussi les infos
            },
            error: (e: HttpErrorResponse) => {
                this.erreur.set(this.messageErreur(e));
                this.finChargement();
            }
        });
    }

    private finChargement(): void {
        clearTimeout(this.minuterie);
        this.chargement.set(false);
        this.chargementLong.set(false);
    }

    reinitialiser(): void {
        this.libererApercu();
        this.fichier.set(null);
        this.resultat.set(null);
        this.erreur.set(null);
    }

    // Couleur de l'étiquette de confiance
    severite(probabilite: number): 'success' | 'warn' | 'danger' {
        if (probabilite >= 0.7) return 'success';
        if (probabilite >= 0.4) return 'warn';
        return 'danger';
    }

    // Message selon la confiance du modèle
    messageAvis(r: ResultatClassification): { severite: 'success' | 'warn' | 'error'; texte: string } {
        const n = r.probabilites.length;
        if (r.avis === 'tres_incertain') {
            return { severite: 'error', texte: `Le modèle répond presque au hasard. L'image ne ressemble peut-être à aucune des ${n} maladies apprises, ou elle n'est pas assez nette : ne vous fiez pas à ce résultat.` };
        }
        if (r.a_verifier && r.seuil !== undefined) {
            return { severite: 'warn', texte: `Confiance sous le seuil de ${Math.round(r.seuil * 100)} % choisi sur la validation : image à faire vérifier par un médecin. Les ${r.top_k ?? 2} premières propositions restent utiles pour orienter.` };
        }
        if (r.avis === 'hesitant') {
            return { severite: 'warn', texte: `Le modèle hésite entre ${r.probabilites[0].nom_court} et ${r.probabilites[1].nom_court}. Regardez les deux premières propositions.` };
        }
        return { severite: 'success', texte: 'Confiance suffisante : la réponse dépasse le seuil choisi dans le notebook.' };
    }

    // Garde une miniature de l'image et le résultat dans l'historique de la visite
    private ajouterHistorique(fichier: File, r: ResultatClassification): void {
        const lecteur = new FileReader();
        lecteur.onload = () => {
            const image = new Image();
            image.onload = () => {
                const toile = document.createElement('canvas');
                const cote = 96;                                          // miniature 96 × 96
                toile.width = cote;
                toile.height = cote;
                const ctx = toile.getContext('2d');
                if (!ctx) return;
                const echelle = Math.max(cote / image.width, cote / image.height);
                const l = image.width * echelle;
                const h = image.height * echelle;
                ctx.drawImage(image, (cote - l) / 2, (cote - h) / 2, l, h);
                const entree = { miniature: toile.toDataURL('image/jpeg', 0.8), nom: fichier.name, classe: r.prediction.nom_court, probabilite: r.prediction.probabilite, heure: new Date() };
                this.historique.update((liste) => [entree, ...liste].slice(0, 12));   // 12 dernières prédictions
            };
            image.src = lecteur.result as string;
        };
        lecteur.readAsDataURL(fichier);
    }

    viderHistorique(): void {
        this.historique.set([]);
    }

    // Couleur d'une valeur de critère (entre 0 et 1)
    couleurCritere(valeur: number | null | undefined): string {
        if (valeur === null || valeur === undefined) return 'text-muted-color';
        if (valeur >= 0.75) return 'text-green-600 dark:text-green-400';
        if (valeur >= 0.5) return 'text-orange-500';
        return 'text-red-500';
    }

    // Nom lisible d'une architecture (ex. densenet121 -> DenseNet-121)
    nomModele(nom: string): string {
        const noms: Record<string, string> = {
            simple_cnn: 'CNN fait maison',
            mobilenet_v3_small: 'MobileNet-V3 Small',
            mobilenet_v3_large: 'MobileNet-V3 Large',
            shufflenet_v2: 'ShuffleNet-V2',
            regnet_y_400mf: 'RegNet-Y 400MF',
            efficientnet_b0: 'EfficientNet-B0',
            resnet18: 'ResNet-18',
            resnet50: 'ResNet-50',
            densenet121: 'DenseNet-121'
        };
        return noms[nom] ?? nom;
    }

    private libererApercu(): void {
        const apercu = this.apercu();
        if (apercu) URL.revokeObjectURL(apercu);
        this.apercu.set(null);
    }

    private messageErreur(e: HttpErrorResponse): string {
        if (e.status === 0 || e.status >= 500) return 'Le serveur ne répond pas encore (il se réveille parfois en 1 à 2 minutes). Cliquez sur « Relancer la prédiction » dans un instant.';
        return e.error?.detail ?? `Erreur ${e.status}`;
    }
}
