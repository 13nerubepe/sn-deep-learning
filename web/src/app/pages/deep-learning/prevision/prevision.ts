import { Component, ElementRef, OnDestroy, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { AppConstantRoute } from '@/app/constants';
import { NavigationPages, PageModule } from '../navigation-pages/navigation-pages';
import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ButtonDirective } from 'primeng/button';
import { Message } from 'primeng/message';
import { Skeleton } from 'primeng/skeleton';
import { TableModule } from 'primeng/table';
import { Tag } from 'primeng/tag';
import { Tooltip } from 'primeng/tooltip';
import { AreaSeries, ColorType, CrosshairMode, LineSeries, LineStyle, createChart, createSeriesMarkers } from 'lightweight-charts';
import type { IChartApi, ISeriesApi, MouseEventParams, Time } from 'lightweight-charts';

import { PointPrix, PrevisionAction } from '@/app/models/deep-learning-model';
import { DeepLearningService } from '@/app/pages/service/service/deep-learning-service';

type Periode = '1M' | '3M' | '6M' | '1A';
type Severite = 'success' | 'info' | 'warn' | 'danger' | 'secondary';

// Couleurs des graphiques (les mêmes dans la légende HTML)
const COULEUR_HISTORIQUE = '#2962ff';
const COULEUR_PREVISION = '#ef6c00';
const COULEUR_INTERVALLE = 'rgba(239, 108, 0, 0.45)';
const COULEUR_BANDE = 'rgba(239, 108, 0, 0.16)';             // zone de l'intervalle à 90 %

// Module 2 du projet Deep Learning : prévision du cours de Merck sur 20 séances avec NeuralProphet.
// Les données arrivent du backend Django (/api/ml/prevision/merck/), qui interroge l'API de Machine Learning.
@Component({
    selector: 'app-prevision',
    standalone: true,
    imports: [NavigationPages, DatePipe, DecimalPipe, ButtonDirective, Message, Skeleton, TableModule, Tag, Tooltip],
    templateUrl: './prevision.html'
})
export class PrevisionComponent implements OnDestroy {
    private service = inject(DeepLearningService);
    private route = inject(ActivatedRoute);

    readonly routes = AppConstantRoute;

    // Les pages du module 2 (une adresse par page : /prevision-merck/<id>)
    readonly pages: PageModule[] = [
        { id: 'prevision', label: 'Prévision', icon: 'pi pi-chart-line' },
        { id: 'fiabilite', label: 'Fiabilité (backtest)', icon: 'pi pi-check-square' },
        { id: 'tableau', label: 'Tableau des 20 séances', icon: 'pi pi-table' },
        { id: 'modele', label: 'Le modèle', icon: 'pi pi-sitemap' }
    ];

    // Périodes d'historique proposées au-dessus du graphique (en séances de bourse)
    readonly periodes: { id: Periode; label: string; seances: number }[] = [
        { id: '1M', label: '1 mois', seances: 21 },                // 1 mois d'historique : la prévision de 20 séances se lit bien
        { id: '3M', label: '3 mois', seances: 63 },
        { id: '6M', label: '6 mois', seances: 126 },
        { id: '1A', label: '1 an', seances: 250 }
    ];
    periode = signal<Periode>('1M');

    // Affichage par année : tous les cours utilisés pour l'apprentissage (depuis 2015), chargés à la demande
    annee = signal<number | null>(null);                       // null = vue récente (boutons 1 mois… 1 an)
    historiqueComplet = signal<PointPrix[] | null>(null);
    chargementAnnees = signal(false);
    erreurAnnees = signal<string | null>(null);
    annees = computed(() => {
        const m = this.prevision()?.modele;
        const fin = Number((m?.fin_apprentissage ?? this.prevision()?.derniere_date ?? '').slice(0, 4));
        const debut = Number((m?.debut_apprentissage ?? '2015').slice(0, 4));
        if (!fin || !debut) return [];
        return Array.from({ length: fin - debut + 1 }, (_, i) => fin - i);   // de la plus récente à la plus ancienne
    });

    readonly couleurs = { historique: COULEUR_HISTORIQUE, prevision: COULEUR_PREVISION };

    // Page affichée, lue dans l'adresse
    section = toSignal(this.route.paramMap.pipe(map((p) => p.get('section') ?? 'prevision')), { initialValue: 'prevision' });

    constructor() {
        this.charger();                                           // la prévision est calculée une seule fois pour toutes les pages
        // À chaque changement de page, de période ou de données, on redessine le graphique de la page affichée
        effect(() => {
            const page = this.section();
            const p = this.prevision();
            this.periode();
            this.annee();
            this.historiqueComplet();
            if (!p || this.chargement()) return;
            setTimeout(() => {                                    // le conteneur du graphique est alors affiché
                if (page === 'prevision') this.dessiner(p);
                if (page === 'fiabilite') this.dessinerBacktest(p);
            });
        });
    }

    @ViewChild('graphique') graphique?: ElementRef<HTMLDivElement>;
    @ViewChild('graphiqueBacktest') graphiqueBacktest?: ElementRef<HTMLDivElement>;
    private chart?: IChartApi;
    private chartBacktest?: IChartApi;
    private fondsBandes: ISeriesApi<'Area'>[] = [];               // bas de chaque bande, peint de la couleur de la carte

    // Lecture du jour survolé ou touché sur le graphique de prévision
    survol = signal<{ date: string; texte: string; prevision: boolean } | null>(null);
    private observateurTheme?: MutationObserver;

    chargement = signal(true);                                    // vrai tant qu'aucune prévision n'est affichée
    actualisation = signal(false);                                // calcul en direct en cours (icône du bouton seulement)
    erreur = signal<string | null>(null);
    private essais = 0;
    private readonly ESSAIS_MAX = 12;                             // 12 essais × 20 s : le temps que le serveur gratuit démarre
    private minuterie?: ReturnType<typeof setTimeout>;
    prevision = signal<PrevisionAction | null>(null);

    // ---------- Indicateurs de la page « Prévision » ----------

    niveau = computed(() => this.prevision()?.niveau_intervalle ?? 90);
    dernierPoint = computed(() => this.prevision()?.previsions.at(-1) ?? null);
    prixFinal = computed(() => this.dernierPoint()?.prix ?? null);
    variation = computed(() => {
        const p = this.prevision();
        const fin = this.prixFinal();
        return p && fin !== null ? (fin / p.dernier_cours - 1) * 100 : null;
    });
    fourchette = computed(() => {
        const prix = this.prevision()?.previsions.map((x) => x.prix) ?? [];
        return prix.length ? { min: Math.min(...prix), max: Math.max(...prix) } : null;
    });

    // Intervalle de prévision au dernier jour (quantiles 5 % et 95 %)
    intervalleFinal = computed(() => {
        const d = this.dernierPoint();
        const p = this.prevision();
        if (!d || !p || d.borne_basse == null || d.borne_haute == null) return null;
        return {
            bas: d.borne_basse,
            haut: d.borne_haute,
            demiLargeurPct: ((d.borne_haute - d.borne_basse) / 2 / p.dernier_cours) * 100   // ± x % autour du cours
        };
    });
    avecIntervalle = computed(() => this.intervalleFinal() !== null);

    // Tendance : on ne parle de hausse ou de baisse que si le dernier cours sort de l'intervalle à J+20
    tendance = computed<{ label: string; severite: Severite; icone: string; detail: string } | null>(() => {
        const p = this.prevision();
        const v = this.variation();
        const i = this.intervalleFinal();
        if (!p || v === null) return null;
        if (i && p.dernier_cours >= i.bas && p.dernier_cours <= i.haut) {
            return {
                label: 'Pas de tendance nette',
                severite: 'secondary',
                icone: 'pi pi-arrows-h',
                detail: `Le cours actuel reste dans l'intervalle à ${this.niveau()} % : la variation prévue n'est pas significative.`
            };
        }
        return v >= 0
            ? { label: 'Tendance haussière', severite: 'success', icone: 'pi pi-arrow-up-right', detail: `Même la borne basse de l'intervalle dépasse le cours actuel.` }
            : { label: 'Tendance baissière', severite: 'danger', icone: 'pi pi-arrow-down-right', detail: `Même la borne haute de l'intervalle reste sous le cours actuel.` };
    });

    // ---------- Indicateurs de la page « Fiabilité » ----------

    // Le modèle fait-il mieux que la référence naïve (dernier prix répété) ? En % d'erreur en moins.
    gainSurNaif = computed(() => {
        const b = this.prevision()?.backtest;
        if (!b) return null;
        if (b.skill_score != null) return b.skill_score;
        return b.naif.mae > 0 ? (1 - b.neuralprophet.mae / b.naif.mae) * 100 : null;
    });

    // Erreur jour par jour du backtest
    lignesBacktest = computed(() => {
        const b = this.prevision()?.backtest;
        if (!b) return [];
        return b.points.map((x, i) => ({
            ...x,
            jour: i + 1,
            erreur: x.prevu - x.reel,
            dansIntervalle: x.borne_basse != null && x.borne_haute != null ? x.reel >= x.borne_basse && x.reel <= x.borne_haute : null
        }));
    });

    // Phrases de lecture, construites à partir des chiffres (page « Prévision »)
    lecture = computed(() => {
        const p = this.prevision();
        const v = this.variation();
        const i = this.intervalleFinal();
        const g = this.gainSurNaif();
        if (!p || v === null) return [];
        const phrases: string[] = [];
        phrases.push(
            `Le modèle prévoit ${this.format(this.prixFinal()!)} $ dans ${p.horizon} séances, soit ${v >= 0 ? '+' : ''}${this.format(v)} % par rapport au dernier cours (${this.format(p.dernier_cours)} $).`
        );
        if (i) {
            phrases.push(
                `Dans ${this.niveau()} % des cas, le prix devrait se situer entre ${this.format(i.bas)} $ et ${this.format(i.haut)} $ (± ${this.format(i.demiLargeurPct, 1)} %) : c'est cette fourchette qui traduit l'incertitude réelle.`
            );
        }
        if (g !== null) {
            phrases.push(
                g >= 0
                    ? `Sur les ${p.backtest!.points.length} dernières séances connues, son erreur était ${this.format(g, 0)} % plus faible que celle de la référence naïve.`
                    : `Sur les ${p.backtest!.points.length} dernières séances connues, son erreur était ${this.format(-g, 0)} % plus forte que celle de la référence naïve (« le prix ne bouge pas ») : à lire avec prudence.`
            );
        }
        return phrases;
    });

    ngOnDestroy(): void {
        clearTimeout(this.minuterie);
        this.observateurTheme?.disconnect();
        this.chart?.remove();
        this.chartBacktest?.remove();
    }

    choisirPeriode(id: Periode): void {
        this.annee.set(null);
        this.periode.set(id);
    }

    // Choix d'une année dans la liste (valeur vide = retour à la vue récente)
    choisirAnnee(valeur: string): void {
        if (!valeur) {
            this.annee.set(null);
            return;
        }
        this.annee.set(Number(valeur));
        if (this.historiqueComplet() || this.chargementAnnees()) return;
        this.chargementAnnees.set(true);
        this.erreurAnnees.set(null);
        this.service.getHistoriqueMerck().subscribe({
            next: (r) => {
                this.historiqueComplet.set(r.historique);
                this.chargementAnnees.set(false);
            },
            error: () => {
                this.erreurAnnees.set('Les cours des années précédentes ne sont pas disponibles pour le moment (serveur en train de démarrer). Réessayez dans une minute.');
                this.chargementAnnees.set(false);
                this.annee.set(null);
            }
        });
    }

    // Jour de la semaine en français (lun., mar.…)
    jourSemaine(date: string): string {
        return new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short' });
    }

    // Couleur d'un indicateur de qualité (vert = bon, orange = moyen, rouge = mauvais)
    severiteDirection(pct: number | undefined): Severite {
        if (pct == null) return 'secondary';
        return pct >= 60 ? 'success' : pct >= 50 ? 'warn' : 'danger';
    }
    severiteCouverture(pct: number | undefined): Severite {
        if (pct == null) return 'secondary';
        const cible = this.niveau();
        return Math.abs(pct - cible) <= 10 ? 'success' : Math.abs(pct - cible) <= 25 ? 'warn' : 'danger';
    }

    // Télécharge la prévision des 20 séances au format CSV (ouvrable dans Excel)
    exporterCsv(): void {
        const p = this.prevision();
        if (!p) return;
        const nombre = (x: number | undefined) => (x == null ? '' : x.toFixed(2).replace('.', ','));
        const lignes = [
            'jour;date;prix_prevu_usd;borne_basse_90_usd;borne_haute_90_usd;ecart_dernier_cours_pct',
            ...p.previsions.map((x) =>
                [`J+${x.jour}`, x.date, nombre(x.prix), nombre(x.borne_basse), nombre(x.borne_haute), nombre((x.prix / p.dernier_cours - 1) * 100)].join(';')
            )
        ];
        const blob = new Blob(['﻿' + lignes.join('\n')], { type: 'text/csv;charset=utf-8' });   // ﻿ : accents lisibles dans Excel
        const lien = document.createElement('a');
        lien.href = URL.createObjectURL(blob);
        lien.download = `prevision_${p.action}_${p.derniere_date}.csv`;
        lien.click();
        URL.revokeObjectURL(lien.href);
    }

    // 1) La prévision publiée avec le site s'affiche tout de suite.
    // 2) Le calcul en direct (Django -> API ML) la remplace dès qu'il est prêt, sans message d'attente.
    charger(manuel = true): void {
        if (manuel) this.essais = 0;
        clearTimeout(this.minuterie);
        this.erreur.set(null);
        this.chargement.set(this.prevision() === null);
        if (manuel && this.prevision() === null) {
            this.service.getPrevisionPubliee().subscribe({
                next: (publiee) => this.afficher(publiee),
                error: () => {}                                   // pas de fichier publié : on attend le calcul en direct
            });
        }
        this.actualiser();
    }

    private actualiser(): void {
        this.actualisation.set(true);
        this.service.getPrevisionMerck().subscribe({
            next: (directe) => {
                this.actualisation.set(false);
                this.afficher(directe);
            },
            error: (e: HttpErrorResponse) => {
                // 503 : calcul en cours ; 0, 502, 504 : serveur gratuit en train de démarrer -> nouvel essai discret
                if ([0, 502, 503, 504].includes(e.status) && this.essais < this.ESSAIS_MAX) {
                    this.essais++;
                    this.minuterie = setTimeout(() => this.actualiser(), 20000);
                    return;
                }
                this.actualisation.set(false);
                if (this.prevision() === null) {                  // rien à montrer : seulement dans ce cas, on le dit
                    this.erreur.set('La prévision est momentanément indisponible. Cliquez sur « Réessayer » dans quelques instants.');
                    this.chargement.set(false);
                }
            }
        });
    }

    // Garde la prévision la plus récente (clôture la plus récente, puis calcul le plus récent)
    private afficher(nouvelle: PrevisionAction): void {
        const actuelle = this.prevision();
        const cle = (p: PrevisionAction) => `${p.derniere_date}|${p.calcule_le ?? ''}`;
        if (!actuelle || cle(nouvelle) >= cle(actuelle)) this.prevision.set(nouvelle);
        this.erreur.set(null);
        this.chargement.set(false);                               // l'effet du constructeur dessine le graphique
    }

    // ---------- Graphique : historique (bleu), prévision (orange) et intervalle (pointillés) ----------

    private dessiner(p: PrevisionAction): void {
        const conteneur = this.graphique?.nativeElement;
        if (!conteneur) return;
        this.chart?.remove();
        this.chart = createChart(conteneur, this.optionsGraphique(3));
        this.fondsBandes = [];
        this.survol.set(null);
        this.appliquerTheme();

        const seances = this.periodes.find((x) => x.id === this.periode())?.seances ?? 126;
        const annee = this.annee();
        const complet = this.historiqueComplet();
        if (annee !== null && !complet) return;                   // cours de l'année en cours de chargement
        const points = annee !== null && complet
            ? complet.filter((x) => x.date.startsWith(String(annee)))
            : p.historique.slice(-seances);
        const avecPrevision = annee === null || annee === Number(p.derniere_date.slice(0, 4));
        const dernierConnu = p.historique.at(-1);
        if (avecPrevision && this.avecIntervalle() && dernierConnu) {
            this.dessinerBande(this.chart, conteneur, [
                { time: dernierConnu.date, bas: dernierConnu.prix, haut: dernierConnu.prix },
                ...p.previsions.map((x) => ({ time: x.date, bas: x.borne_basse ?? x.prix, haut: x.borne_haute ?? x.prix }))
            ]);
        }
        const etroit = conteneur.clientWidth < 640;                // téléphone : pas d'étiquettes qui cachent les courbes
        const historique = this.chart.addSeries(LineSeries, { color: COULEUR_HISTORIQUE, lineWidth: 2, title: etroit ? '' : 'Historique', priceLineVisible: false });
        historique.setData(points.map((x) => ({ time: x.date, value: x.prix })));

        // Année passée : seulement ses cours ; la prévision n'apparaît qu'avec l'année du dernier cours
        if (!avecPrevision) {
            this.suivreSurvol(this.chart, p);
            this.chart.timeScale().fitContent();
            this.suivreTheme();
            return;
        }

        const dernier = p.historique.at(-1);
        const depart = dernier ? [{ time: dernier.date, value: dernier.prix }] : [];   // relie la prévision au dernier prix connu
        const prevision = this.chart.addSeries(LineSeries, {
            color: COULEUR_PREVISION,
            lineWidth: 2,
            lineStyle: LineStyle.Dashed,
            title: etroit ? '' : `Prévision J+${p.horizon}`,
            priceLineVisible: false
        });
        prevision.setData([...depart, ...p.previsions.map((x) => ({ time: x.date, value: x.prix }))]);

        if (dernier) {
            createSeriesMarkers(historique, [{ time: dernier.date, position: 'aboveBar', color: COULEUR_HISTORIQUE, shape: 'circle', text: etroit ? '' : 'Dernier cours' }]);
        }
        this.suivreSurvol(this.chart, p);
        this.chart.timeScale().fitContent();
        this.suivreTheme();
    }

    // Intervalle à 90 % dessiné comme une zone colorée (et non deux lignes qui se croisent).
    // Astuce : une aire orange jusqu'à la borne haute, recouverte d'une aire de la couleur de la carte jusqu'à la borne basse.
    // À appeler AVANT d'ajouter les courbes, pour qu'elles restent dessus.
    private dessinerBande(graphique: IChartApi, conteneur: HTMLElement, points: { time: string; bas: number; haut: number }[]): void {
        const commun = { lineVisible: false, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false } as const;
        const haut = graphique.addSeries(AreaSeries, { ...commun, topColor: COULEUR_BANDE, bottomColor: COULEUR_BANDE, lineColor: 'transparent' });
        haut.setData(points.map((x) => ({ time: x.time, value: x.haut })));
        const fond = this.couleurCarte(conteneur);
        const bas = graphique.addSeries(AreaSeries, { ...commun, topColor: fond, bottomColor: fond, lineColor: 'transparent' });
        bas.setData(points.map((x) => ({ time: x.time, value: x.bas })));
        this.fondsBandes.push(bas);
    }

    private couleurCarte(conteneur: HTMLElement): string {
        const carte = conteneur.closest('.card') as HTMLElement | null;
        const couleur = carte ? getComputedStyle(carte).backgroundColor : '';
        return couleur && couleur !== 'rgba(0, 0, 0, 0)' ? couleur : '#ffffff';
    }

    // Au survol (ou au toucher sur téléphone), la date et les valeurs du jour s'affichent au-dessus du graphique
    private suivreSurvol(graphique: IChartApi, p: PrevisionAction): void {
        const previsions = new Map(p.previsions.map((x) => [x.date, x]));
        const cours = new Map([...(this.historiqueComplet() ?? []), ...p.historique].map((x) => [x.date, x.prix]));
        graphique.subscribeCrosshairMove((param: MouseEventParams<Time>) => {
            const date = this.dateTexte(param.time);
            if (!date) {
                this.survol.set(null);
                return;
            }
            const jour = new Date(`${date}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
            const pr = previsions.get(date);
            if (pr) {
                const intervalle = pr.borne_basse != null && pr.borne_haute != null
                    ? ` · entre ${this.format(pr.borne_basse)} et ${this.format(pr.borne_haute)} $ (${this.niveau()} %)` : '';
                this.survol.set({ date, prevision: true, texte: `${jour} · prévu ${this.format(pr.prix)} $${intervalle}` });
            } else if (cours.has(date)) {
                this.survol.set({ date, prevision: false, texte: `${jour} · clôture ${this.format(cours.get(date)!)} $` });
            } else {
                this.survol.set(null);
            }
        });
    }

    private dateTexte(t: Time | undefined): string | null {
        if (t === undefined) return null;
        if (typeof t === 'string') return t;
        if (typeof t === 'number') return new Date(t * 1000).toISOString().slice(0, 10);
        return `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`;
    }

    // ---------- Graphique du backtest : vrais prix (bleu), prévus (orange) et intervalle ----------

    private dessinerBacktest(p: PrevisionAction): void {
        const conteneur = this.graphiqueBacktest?.nativeElement;
        if (!conteneur || !p.backtest) return;
        this.chartBacktest?.remove();
        this.chartBacktest = createChart(conteneur, this.optionsGraphique(1));
        this.appliquerTheme();
        const points = p.backtest.points;
        if (points.some((x) => x.borne_basse != null)) {
            this.dessinerBande(this.chartBacktest, conteneur, points.map((x) => ({ time: x.date, bas: x.borne_basse ?? x.prevu, haut: x.borne_haute ?? x.prevu })));
        }
        const etroit = conteneur.clientWidth < 640;
        const reel = this.chartBacktest.addSeries(LineSeries, { color: COULEUR_HISTORIQUE, lineWidth: 2, title: etroit ? '' : 'Prix réel', priceLineVisible: false });
        reel.setData(points.map((x) => ({ time: x.date, value: x.reel })));
        const prevu = this.chartBacktest.addSeries(LineSeries, { color: COULEUR_PREVISION, lineWidth: 2, lineStyle: LineStyle.Dashed, title: etroit ? '' : 'Prévu', priceLineVisible: false });
        prevu.setData(points.map((x) => ({ time: x.date, value: x.prevu })));
        this.chartBacktest.timeScale().fitContent();
        this.suivreTheme();
    }

    private optionsGraphique(marge: number) {
        return {
            autoSize: true,
            crosshair: { mode: CrosshairMode.Normal },
            rightPriceScale: { borderVisible: false },
            timeScale: { borderVisible: false, rightOffset: marge },
            localization: { locale: 'fr-FR', priceFormatter: (prix: number) => `${prix.toFixed(2)} $` }
        };
    }

    // Suit le passage clair / sombre de l'application
    private suivreTheme(): void {
        this.observateurTheme?.disconnect();
        this.observateurTheme = new MutationObserver(() => this.appliquerTheme());
        this.observateurTheme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }

    private appliquerTheme(): void {
        const racine = document.documentElement.classList;
        const sombre = racine.contains('app-dark') || racine.contains('dark');
        const grille = sombre ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.06)';
        for (const graphique of [this.chart, this.chartBacktest]) {
            graphique?.applyOptions({
                layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: sombre ? '#b2b5be' : '#5d606b' },
                grid: { vertLines: { color: grille }, horzLines: { color: grille } }
            });
        }
        // Le bas des bandes reprend la couleur de la carte (claire ou sombre)
        const conteneur = this.graphique?.nativeElement ?? this.graphiqueBacktest?.nativeElement;
        if (conteneur) {
            const fond = this.couleurCarte(conteneur);
            for (const bas of this.fondsBandes) bas.applyOptions({ topColor: fond, bottomColor: fond });
        }
    }

    private format(x: number, decimales = 2): string {
        return x.toFixed(decimales);                              // même format que les nombres affichés (144.56)
    }
}
